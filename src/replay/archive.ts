import type { Database } from '../storage/database'
import { highlight, type Clip } from './timeline'
import { reels } from './reels'
import { chapterKey, pack, summaries, unpack, type PackedHole } from './packed'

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
  private chapters = new Map<string, PackedHole>()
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
    return (this.loading ??= this.db.all<Clip | PackedHole>('replays').then((items) => {
      for (const clip of items) {
        if ('kind' in clip) continue
        if (
          (clip.favorite === true || this.history()) &&
          !this.records.has(clip.id) &&
          clip.data instanceof Float32Array &&
          clip.data.length === (clip.length + 1) * clip.stride
        ) {
          this.records.set(clip.id, clip)
          this.sizes.set(clip.id, clipSize(clip))
        }
      }
      if (this.history())
        for (const item of items) {
          if (
            !('kind' in item) ||
            item.kind !== 'replay-hole-v1' ||
            this.chapters.has(item.id) ||
            !item.hole ||
            !Array.isArray(item.shots)
          )
            continue
          this.chapters.set(item.id, item)
          this.sizes.set(item.id, 2 * JSON.stringify(item).length)
          for (const clip of summaries(item))
            if (!this.records.has(clip.id)) this.records.set(clip.id, clip)
        }
      this.trim()
    }))
  }
  get recent() {
    const all = [...this.records.values()].sort(descending)
    return all.filter((c) => c.roundId === all[0]?.roundId)
  }
  get matches() {
    return reels(this.records.values())
  }
  match(id: string) {
    return reels([...this.records.values()].filter((c) => c.roundId === id))[0]
  }
  playable(clip: Clip) {
    const stored = this.records.get(clip.id)
    if (stored?.data.length) return stored
    if (clip.data.length) return clip
    const book = this.chapters.get(chapterKey(clip))
    return book && unpack(book, clip)
  }
  get favorites() {
    return [...this.records.values()].filter((c) => c.favorite).sort(descending)
  }
  get bytes() {
    return [...this.sizes.values()].reduce((s, n) => s + n, 0)
  }
  best(id: string) {
    let best: Clip | undefined
    let score = -Infinity
    for (const clip of this.records.values()) {
      if (clip.roundId !== id) continue
      const { rating } = highlight(clip)
      if (!best || rating > score || (rating === score && descending(clip, best) < 0)) {
        best = clip
        score = rating
      }
    }
    return best
  }
  add(clip: Clip) {
    void this.open()
    const book = this.chapters.get(chapterKey(clip))
    if (book?.shots.some((s) => s.id === clip.id)) {
      book.shots = book.shots.filter((s) => s.id !== clip.id)
      this.saveChapter(book)
    }
    this.records.set(clip.id, clip)
    this.sizes.set(clip.id, clipSize(clip))
    if (this.history() || clip.favorite) void this.db.put('replays', clip)
    this.trim()
  }
  favorite(clip: Clip) {
    const full = this.playable(clip)
    if (!full) return false
    const bytes = this.favorites.reduce((n, c) => n + (this.sizes.get(c.id) ?? 0), 0)
    if (!full.favorite && bytes + clipSize(full) > FAVORITE_BYTES) return false
    clip.favorite = full.favorite = !full.favorite
    if (!this.history() && !clip.favorite) void this.db.delete('replays', clip.id)
    this.add(full)
    return true
  }
  private saveChapter(book: PackedHole, replaces?: string[]) {
    if (book.shots.length) {
      this.chapters.set(book.id, book)
      this.sizes.set(book.id, 2 * JSON.stringify(book).length)
      if (this.history()) void this.db.put('replays', book, replaces)
    } else {
      this.chapters.delete(book.id)
      this.sizes.delete(book.id)
      void this.db.delete('replays', book.id)
    }
  }
  private get fits() {
    return this.bytes <= MAX_ARCHIVE_BYTES && this.sizes.size <= 160
  }
  private trim() {
    if (this.fits) return
    const sorted = [...this.records.values()].sort(descending)
    // Preserve complete matches before evicting any strokes. A compact
    // chapter shares the hole and stores only verified shot inputs.
    // Stars, legacy recordings and the latest stroke keep their frames.
    const groups = new Map<string, Clip[]>()
    for (const c of sorted.slice(1).reverse()) {
      if (
        c.favorite ||
        c.holeIndex === undefined ||
        c.completed === undefined ||
        !c.data.length ||
        c.data.length !== (c.length + 1) * c.stride
      )
        continue
      const key = chapterKey(c)
      const group = groups.get(key)
      if (group) group.push(c)
      else groups.set(key, [c])
    }
    for (const [id, clips] of groups) {
      if (this.fits) return
      let book = this.chapters.get(id)
      if (!book && clips.length === 1 && this.bytes <= MAX_ARCHIVE_BYTES) continue
      book ??= { id, kind: 'replay-hole-v1', hole: clips[0].hole, shots: [] }
      const moved = clips.filter((clip) => pack(book, clip))
      if (!moved.length) continue
      this.saveChapter(
        book,
        moved.map((clip) => clip.id),
      )
      for (const clip of moved) {
        this.records.set(clip.id, { ...clip, hole: book.hole, data: new Float32Array() })
        this.sizes.delete(clip.id)
      }
    }
    // At the hard limit keep the latest action, stars and highlights.
    const recent = sorted[0]?.roundId
    const score = (c: Clip) => Number(c.roundId === recent) * 1000 + highlight(c).rating
    const keep = sorted
      .slice(1)
      .filter((c) => !c.favorite)
      .sort((a, b) => score(a) - score(b) || -descending(a, b))
    for (const c of keep) {
      if (this.fits) break
      if (!this.records.get(c.id)?.data.length) {
        const book = this.chapters.get(chapterKey(c))
        if (book) {
          for (const shot of book.shots)
            if (!this.records.get(shot.id)?.favorite) this.records.delete(shot.id)
          book.shots = []
          this.saveChapter(book)
        }
        continue
      }
      this.records.delete(c.id)
      this.sizes.delete(c.id)
      void this.db.delete('replays', c.id)
    }
  }
}
