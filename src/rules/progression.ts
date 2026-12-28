import { tourPlaces, type Hole, type TourPlace } from '../course/model'
import type { Round } from './match'

export type Destination =
  | { kind: 'sequence'; hole: Hole; automatic: true }
  | { kind: 'original'; at: number; place: TourPlace; automatic: boolean }

/** Only a completed hole can advance. A finite playlist, playoff, playtest
 * or challenge has its own end screen. A one-hole match may start another
 * match on request, preserving its players and their choices. */
export function destination(r: Round): Destination | undefined {
  if (r.mode !== 'tour' && r.mode !== 'quick' && r.mode !== 'local') return
  if (r.stage === 'score') {
    const hole = r.holes[r.index + 1]
    if (hole) return { kind: 'sequence', hole, automatic: true }
    return
  }
  if (r.stage !== 'final' || r.holes.length !== 1 || r.mode === 'tour') return
  const i = tourPlaces.findIndex((id) => id === r.holes[0].id)
  if (i < 0 && r.mode !== 'quick') return
  const at = (i + 1) % tourPlaces.length
  return { kind: 'original', at, place: tourPlaces[at], automatic: r.mode === 'quick' && i >= 0 }
}
