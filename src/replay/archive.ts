import type { Database } from '../storage/database'
import { highlight, type Clip } from './timeline'

export const MAX_ARCHIVE_BYTES = 12 * 1024 * 1024
export const FAVORITE_BYTES = 6 * 1024 * 1024
export function clipSize(clip: Clip) {
  const { data, ...metadata } = clip
  return data.byteLength + 2 * JSON.stringify(metadata).length
}
const descending = (a: Clip, b: Clip) => b.recorded - a.recorded || b.serial - a.serial
export class Archive {
  private loading?: Promise<void>
  private records = new Map<string, Clip>()
  private sizes = new Map<string, number>()
  constructor(
    private db: Database,
    private history: () => boolean = () => true,
  ) {}
  restore() {
    this.loading = undefined
    return this.open()
  }
  open() {
    return (this.loading ??= this.db.all<Clip>('replays').then((items) => {
      for (const clip of items)
        if (
          (clip.favorite === true || this.history()) &&
          !this.records.has(clip.id) &&
          clip.data instanceof Float32Array &&
          clip.data.length === (clip.length + 1) * clip.stride
        ) {
          this.records.set(clip.id, clip)
          this.sizes.set(clip.id, clipSize(clip))
        }
      this.trim()
    }))
  }
  get recent() {
    const all = [...this.records.values()].sort(descending)
    return all.filter((c) => c.roundId === all[0]?.roundId)
  }
  get favorites() {
    return [...this.records.values()].filter((c) => c.favorite).sort(descending)
  }
  get bytes() {
    return [...this.sizes.values()].reduce((s, n) => s + n, 0)
  }
  best(id: string) {
    return [...this.records.values()]
      .filter((c) => c.roundId === id)
      .sort((a, b) => highlight(b).rating - highlight(a).rating || descending(a, b))[0] as
      Clip | undefined
  }
  add(clip: Clip) {
    void this.open()
    this.records.set(clip.id, clip)
    this.sizes.set(clip.id, clipSize(clip))
    if (this.history() || clip.favorite) void this.db.put('replays', clip)
    this.trim()
  }
  favorite(clip: Clip) {
    const bytes = this.favorites.reduce((n, c) => n + (this.sizes.get(c.id) ?? 0), 0)
    if (!clip.favorite && bytes + clipSize(clip) > FAVORITE_BYTES) return false
    clip.favorite = !clip.favorite
    if (!this.history() && !clip.favorite) void this.db.delete('replays', clip.id)
    this.add(clip)
    return true
  }
  private trim() {
    if (this.bytes <= MAX_ARCHIVE_BYTES && this.records.size <= 160) return
    const sorted = [...this.records.values()].sort(descending)
    // Keep the latest action and best shots of the current round first.
    const recent = sorted[0]?.roundId
    const score = (c: Clip) => Number(c.roundId === recent) * 1000 + highlight(c).rating
    const keep = sorted
      .slice(1)
      .filter((c) => !c.favorite)
      .sort((a, b) => score(a) - score(b) || -descending(a, b))
    for (const c of keep) {
      if (this.bytes <= MAX_ARCHIVE_BYTES && this.records.size <= 160) break
      this.records.delete(c.id)
      this.sizes.delete(c.id)
      void this.db.delete('replays', c.id)
    }
  }
}
