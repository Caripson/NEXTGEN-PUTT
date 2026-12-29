import { readCourse } from './format'
import { playable } from './validate'

export const starterRounds = [
  { slug: 'kust-till-kust', name: 'Kust till kust', count: 4, par: 13 },
  { slug: 'world-tour', name: 'Mini Golf World Tour', count: 9, par: 27 },
  { slug: 'expedition', name: 'Expedition', count: 9, par: 45 },
  { slug: 'grand-tour', name: 'Grand Tour', count: 18, par: 72 },
] as const
export type StarterRound = (typeof starterRounds)[number]

/** Keep the shelf and its URLs small. Only read an export when selected. */
export function readRound(entry: StarterRound, text: string) {
  const file = readCourse(text)
  if (
    file.name !== entry.name ||
    file.holes.length !== entry.count ||
    file.holes.reduce((total, h) => total + h.par, 0) !== entry.par ||
    !file.holes.every(playable)
  )
    throw Error('Round does not match the selected edition')
  return file
}
