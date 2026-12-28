import { localTitle, MAX_BYTES, ImportError, readCourse, writeCourse } from '../course/format'
import { envelope, newId, type Hole, type Part } from '../course/model'
import { copyOf, type Snapshot } from '../editor/draft'
import { thumbnail } from '../editor/thumbnail'
import { Database } from './database'
import type { RoundFile } from '../editor/arranger'

export interface StoredHole extends Snapshot {
  id: string
  updated: number
  thumbnail: string
  history: Snapshot[]
}
export interface SavedSet {
  id: string
  updated: number
  thumbnail: string
  hole: Hole
}
export interface Playlist extends RoundFile {
  updated: number
}
export const newest = <T extends { updated: number }>(a: T, b: T) => b.updated - a.updated
export class Library {
  holes: StoredHole[] = []
  playlists: Playlist[] = []
  sets: SavedSet[] = []
  constructor(private db: Database) {}
  async open() {
    const [holes, playlists, sets] = await Promise.all([
      this.db.all<StoredHole>('holes'),
      this.db.all<Playlist>('playlists'),
      this.db.all<SavedSet>('sets'),
    ])
    this.holes = holes.sort(newest)
    this.playlists = playlists.sort(newest)
    this.sets = sets.sort(newest)
  }
  find(id: string) {
    return this.holes.find((h) => h.id === id)
  }
  async save(data: Snapshot) {
    const { id, revision } = data.hole
    const prev = this.find(id)
    if (prev && prev.hole.revision > revision) return false
    const history = prev ? [...prev.history] : []
    if (prev && prev.hole.revision !== revision)
      history.unshift({
        hole: prev.hole,
        proof: prev.proof,
        selected: prev.selected,
        selection: prev.selection,
      })
    const row: StoredHole = {
      ...structuredClone(data),
      id,
      updated: Date.now(),
      thumbnail: thumbnail(data.hole),
      history: history.slice(0, 18),
    }
    this.holes = [row, ...this.holes.filter((h) => h.id !== id)]
    return this.db.put('holes', row)
  }
  async remove(id: string) {
    this.holes = this.holes.filter((h) => h.id !== id)
    return this.db.delete('holes', id)
  }
  /** A set is an ordinary course fragment in its own local collection.
   * It can be exported as a draft without bringing over a verification. */
  async saveSet(name: string, source: Hole, parts: Part[]) {
    if (!parts.length) return
    const hole = copyOf({ ...source, parts }, localTitle(name, source.name))
    const row = { hole, id: hole.id, updated: Date.now(), thumbnail: thumbnail(hole) }
    this.sets = [row, ...this.sets]
    return this.db.put('sets', row)
  }
  async removeSet(id: string) {
    this.sets = this.sets.filter((s) => s.id !== id)
    return this.db.delete('sets', id)
  }
  async saveList(name: string, holes: Hole[]) {
    const list = {
      id: newId(),
      name: name.slice(0, 64),
      holes: structuredClone(holes),
      updated: Date.now(),
    }
    this.playlists = [list, ...this.playlists]
    await this.db.put('playlists', list)
    return list
  }
  /** Only the autosaved working copy can be updated. Finishing a round
   * seals it, and all later edits begin with another ID. */
  async writeArrangement(data: RoundFile) {
    const previous = this.playlists.find((x) => x.id === data.id)
    if (previous && !previous.draft) return false
    if (!data.holes.length) return previous ? this.removeList(previous.id) : true
    const list = { ...structuredClone(data), updated: Date.now() }
    this.playlists = [list, ...this.playlists.filter((x) => x.id !== data.id)]
    return this.db.put('playlists', list)
  }
  async removeList(id: string) {
    this.playlists = this.playlists.filter((h) => h.id !== id)
    return this.db.delete('playlists', id)
  }
  async importFile(file: Pick<File, 'text' | 'size'>) {
    if (file.size > MAX_BYTES) throw new ImportError('size')
    const data = readCourse(await file.text())
    // Never trust a file's IDs or verification status. Every import gets a fresh identity.
    const holes = data.holes.map((h) => copyOf(h, h.name))
    for (const hole of holes) await this.save({ hole })
    const list = holes.length > 1 ? await this.saveList(data.name, holes) : undefined
    return { holes, list }
  }
}
export function exportFile(holes: Hole[], name = holes[0].name) {
  const payload = writeCourse(envelope(holes, name))
  const file = (name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'course') + '.ngputt.json'
  downloadJSON(file, payload)
}
export function downloadJSON(filename: string, payload: string) {
  downloadFile(filename, new Blob([payload], { type: 'application/json' }))
}
export function downloadFile(filename: string, data: Blob) {
  const anchor = document.createElement('a')
  const url = URL.createObjectURL(data)
  anchor.download = filename
  anchor.href = url
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 20000)
}
