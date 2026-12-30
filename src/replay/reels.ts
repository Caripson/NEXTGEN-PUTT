import { HZ } from '../simulation/world'
import type { Clip } from './timeline'

export const linger = 0.8

export interface Chapter {
  start: number
  clips: Clip[]
}

export interface Reel {
  id: string
  recorded: number
  clips: Clip[]
  chapters: Chapter[]
  players: string[]
  complete: boolean
  seconds: number
}

export interface Shelf {
  tab: 'last' | 'matches' | 'saved'
  selected?: string
  scroll: number
  listScroll: number
  expanded: Map<string, boolean>
}

export const initialShelf = (): Shelf => ({
  tab: 'last',
  scroll: 0,
  listScroll: 0,
  expanded: new Map(),
})

/** Match order comes from committed strokes, never from who won a hole
 * or how many penalties were incurred. Older clips lack the end marker. */
export function reels(clips: Iterable<Clip>) {
  const grouped = new Map<string, Clip[]>()
  for (const clip of clips) {
    const list = grouped.get(clip.roundId)
    if (list) list.push(clip)
    else grouped.set(clip.roundId, [clip])
  }
  const matches: Reel[] = []
  for (const [id, list] of grouped) {
    const legacy = list.some((clip) => clip.holeIndex === undefined)
    list.sort((a, b) => (legacy && a.recorded - b.recorded) || a.serial - b.serial)
    const chapters: Chapter[] = []
    let seconds = linger * (list.length - 1)
    let recorded = 0
    for (const [index, clip] of list.entries()) {
      const last = chapters.at(-1)
      const before = last?.clips[0]
      if (
        last &&
        before &&
        before.holeIndex === clip.holeIndex &&
        before.flag === clip.flag &&
        before.hole.id === clip.hole.id
      )
        last.clips.push(clip)
      else chapters.push({ start: index, clips: [clip] })
      seconds += clip.length / HZ
      recorded = Math.max(recorded, clip.recorded)
    }
    matches.push({
      id,
      recorded,
      chapters,
      clips: list,
      seconds,
      players: [...new Set(list.map((clip) => clip.player.name))],
      complete: list.at(-1)?.completed === true && list.every((c, i) => c.serial === i + 1),
    })
  }
  return matches.sort((a, b) => b.recorded - a.recorded)
}
