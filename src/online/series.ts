import { originalIds, tourPlaces, type OriginalId } from '../course/model'
import type { Score } from '../rules/match'

export const lengths = [1, 9, 18] as const
export type MatchLength = (typeof lengths)[number]
export const validLength = (value: unknown): value is MatchLength =>
  lengths.some((length) => length === value)

export type Reaction = 'applause' | 'congrats'
export type ResultAction =
  | { type: 'next'; match: string }
  | { type: 'rematch'; match: string; length: MatchLength }
  | { type: 'react'; match: string; reaction: Reaction }

export interface Reply {
  next?: boolean
  length?: MatchLength
  reaction?: Reaction
}

/** One server match ID per tee, one series ID for the entire replay.
 * The card contains regulation holes only. Further tied playoff holes
 * advance the index and shot offset without growing the room indefinitely. */
export interface Series {
  id: string
  game: number
  holes: OriginalId[]
  index: number
  offset: number
  starter: number
  scores: (Score | null)[][]
  replies: Reply[]
  next?: OriginalId
  winner?: number
}

export function totals(series: Series) {
  return series.replies.map((_, seat) =>
    series.scores.reduce((sum, hole) => sum + (hole[seat]?.strokes ?? 0), 0),
  )
}

/** Pick the next original in tour order. A new match never starts on
 * the green just played, including when switching between tour lengths. */
export function itinerary(length: MatchLength, after?: OriginalId): OriginalId[] {
  const pool: readonly OriginalId[] = length === 18 ? originalIds : tourPlaces
  const start = after ? pool.indexOf(after) + 1 : 0
  return Array.from({ length }, (_, i) => pool[(start + i) % pool.length])
}
