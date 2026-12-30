/** IndexedDB keeps versioned, structured copies. Memory remains authoritative if a write fails. */
export type Collection = 'holes' | 'playlists' | 'replays' | 'matches' | 'sets'
const collections: Collection[] = ['holes', 'playlists', 'replays', 'matches', 'sets']
export class Database {
  private connection?: Promise<IDBDatabase | null>
  private cache = new Map<Collection, Map<string, unknown>>()
  private deleted = new Set<string>()
  private failed = false
  constructor(private onFailure: () => void) {
    for (const name of collections) this.cache.set(name, new Map())
  }
  private unavailable() {
    if (!this.failed) {
      this.failed = true
      this.onFailure()
    }
    return null
  }
  private db() {
    if (!this.connection)
      this.connection = new Promise<IDBDatabase | null>((resolve) => {
        try {
          // v2 adds reusable Studio sets, leaving existing saves and replays untouched.
          const request = indexedDB.open('nextgen-putt', 2)
          request.onupgradeneeded = () => {
            for (const name of collections) {
              if (!request.result.objectStoreNames.contains(name))
                request.result.createObjectStore(name, { keyPath: 'id' })
            }
          }
          request.onsuccess = () => {
            const db = request.result
            db.onversionchange = () => {
              db.close()
              this.connection = undefined
            }
            resolve(db)
          }
          request.onerror = request.onblocked = () => resolve(this.unavailable())
        } catch {
          resolve(this.unavailable())
        }
      })
    return this.connection
  }
  private async request<T>(
    name: Collection,
    mode: IDBTransactionMode,
    run: (s: IDBObjectStore) => IDBRequest<T>,
  ): Promise<T | null> {
    const db = await this.db()
    if (!db) return null
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(name, mode)
        const result = run(tx.objectStore(name))
        tx.oncomplete = () => resolve(result.result)
        tx.onerror = tx.onabort = () => resolve(this.unavailable())
        // All requests are queued synchronously. Start the commit before
        // navigation can interrupt delivery of the success event.
        if (mode === 'readwrite') tx.commit?.()
      } catch {
        resolve(this.unavailable())
      }
    })
  }
  async all<T extends { id: string }>(name: Collection) {
    const map = this.cache.get(name)!
    const data = await this.request<T[]>(name, 'readonly', (s) => s.getAll())
    for (const v of data ?? []) {
      if (!map.has(v.id) && !this.deleted.has(name + v.id)) map.set(v.id, v)
    }
    return structuredClone([...map.values()]) as T[]
  }
  async get<T>(name: Collection, id: string) {
    const map = this.cache.get(name)!
    if (this.deleted.has(name + id)) return undefined
    if (!map.has(id)) {
      const data = await this.request<T>(name, 'readonly', (s) => s.get(id))
      if (data && !map.has(id)) map.set(id, data)
    }
    return structuredClone(map.get(id)) as T | undefined
  }
  async put<T extends { id: string }>(name: Collection, data: T, replaces: string[] = []) {
    const snapshot = structuredClone(data)
    const cache = this.cache.get(name)!
    this.deleted.delete(name + snapshot.id)
    cache.set(snapshot.id, snapshot)
    for (const id of replaces)
      if (id !== snapshot.id) {
        this.deleted.add(name + id)
        cache.delete(id)
      }
    // Replace a group of recordings atomically. If the compact record
    // cannot be saved, the originals survive on disk.
    const result = await this.request(name, 'readwrite', (s) => {
      const saved = s.put(snapshot)
      for (const id of replaces) if (id !== snapshot.id) s.delete(id)
      return saved
    })
    return result !== null
  }
  async forgetAutomatic() {
    const db = await this.db()
    if (!db) return
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(['matches', 'replays'], 'readwrite')
        tx.objectStore('matches').delete('last')
        const read = tx.objectStore('replays').openCursor()
        read.onsuccess = () => {
          const cursor = read.result
          if (!cursor) return
          if (cursor.value?.favorite !== true) cursor.delete()
          cursor.continue()
        }
        tx.oncomplete = () => resolve()
        tx.onerror = tx.onabort = () => {
          this.unavailable()
          resolve()
        }
      } catch {
        this.unavailable()
        resolve()
      }
    })
  }
  async close() {
    const connection = this.connection
    this.connection = undefined
    ;(await connection)?.close()
  }
  async delete(name: Collection, id: string) {
    this.deleted.add(name + id)
    this.cache.get(name)!.delete(id)
    await this.request(name, 'readwrite', (s) => s.delete(id))
  }
}
