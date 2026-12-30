import { compile } from '../course/geometry'
import type { Hole } from '../course/model'
import { commit } from '../rules/match'
import { MAX_TICKS, step } from '../simulation/physics'
import { challengeRound, Recorder, type Clip } from './timeline'

/** One shared course snapshot per hole of a long match. The input, seed,
 * starting lie, time and contact events are specific to each stroke. */
type ShotRecord = Omit<Clip, 'hole' | 'data'> & { samples: number }
export interface PackedHole {
  id: string
  kind: 'replay-hole-v1'
  hole: Hole
  shots: ShotRecord[]
}
export const chapterKey = (clip: Clip) => 'replay-hole/' + clip.roundId + '/' + clip.holeIndex

// A checksum of the original Float32 channels, including movers, weather
// and spin. Never present a different trajectory after a physics update.
function checksum(data: Float32Array) {
  const values = new Uint32Array(data.buffer, data.byteOffset, data.length)
  let result = 0x811c9dc5
  for (const value of values) result = Math.imul(result ^ value, 0x01000193)
  return result >>> 0
}
export function pack(book: PackedHole, clip: Clip) {
  const { hole, data, ...rest } = clip
  if (JSON.stringify(hole) !== JSON.stringify(book.hole)) return false
  book.shots.push({ ...rest, samples: checksum(data) })
  return true
}
export function summaries(book: PackedHole): Clip[] {
  return book.shots.map(({ samples: _samples, ...metadata }) => ({
    ...metadata,
    hole: book.hole,
    data: new Float32Array(),
    favorite: false,
  }))
}

export function unpack(book: PackedHole, clip: Clip): Clip | undefined {
  const saved = book.shots.find((s) => s.id === clip.id)
  if (!saved || saved.length < 1 || saved.length > MAX_TICKS) return
  try {
    const course = compile(book.hole)
    const round = challengeRound(course, clip, clip.player.name)
    const sim = commit(round, course, clip.shot)
    if (!sim) return
    const tape = new Recorder(course, round, sim, clip.flag)
    while (sim.outcome === 'moving' && sim.age < saved.length) {
      step(course, sim)
      tape.append(sim)
    }
    if (sim.outcome !== saved.outcome || sim.age !== saved.length) return
    const { data, stride } = tape.finish(sim)
    if (stride === saved.stride && checksum(data) === saved.samples) return { ...clip, data }
  } catch {
    // A damaged or incompatible capture must not abort the current game.
    return
  }
}
