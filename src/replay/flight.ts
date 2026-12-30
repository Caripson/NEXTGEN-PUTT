/** The same short trace for an ordinary putt, Studio playtests and a replay.
 * Fixed-tick centre samples retain the actual bank and landing points even if
 * a display frame spans several simulation steps. Nothing here changes a shot.
 */
import type { Impact } from './immersion'
import type { Point } from '../course/model'
import { MAX_TICKS, type Simulation } from '../simulation/physics'
import { HZ } from '../simulation/world'

export const afterglow = 2.56
/** Elapsed seconds from a scored cup. Sound and light share this score. */
export const shells = [
  { launch: 0.072, burst: 0.54, x: -0.83, y: 1.02, z: 0.08, pan: -0.47 },
  { launch: 0.226, burst: 0.805, x: 0.84, y: 1.32, z: -0.12, pan: 0.47 },
  { launch: 0.38, burst: 1.095, x: 0.04, y: 1.88, z: -0.21, pan: 0 },
] as const
export const trailTicks = Math.round(HZ * 0.36)
export const trailMetres = 1.84
export interface Positions {
  impact?: Impact
  data: Float32Array
  stride: number
  length: number
}
export interface Motion {
  track: Positions
  cursor: number
  // The hit and any banks keep their original clock and gust seed in a replay.
  contacts?: Pick<Simulation, 'events' | 'seed'>
  // Only time since a scored cup can trigger a celebration.
  cup?: number
}

export class Flight implements Positions {
  readonly data = new Float32Array((MAX_TICKS + 1) * 3)
  readonly stride = 3
  impact?: Impact
  length = 0
  coast = 0
  write(tick: number, p: Point) {
    if (tick === 0) {
      this.coast = 0
      this.impact = undefined
    }
    const base = 3 * tick
    this.data[base] = p.x
    this.data[base + 1] = p.y
    this.data[base + 2] = p.z
    this.length = tick
  }
  live(moving: boolean, sunk: boolean, fraction: number, contacts?: Motion['contacts']): Motion {
    return {
      track: this,
      contacts,
      cursor: moving ? Math.max(0, this.length - 1 + fraction) : this.length + this.coast * HZ,
      cup: sunk ? this.coast : undefined,
    }
  }
}

/** Visit in reverse chronological order. Each point has a life in (0,1].
 * The actual rendered centre is first, including its fractional tick.
 * A replay seek reads the same data in isolation, with no mutable history.
 */
export function tail(
  motion: Motion,
  head: Point,
  emit: (x: number, y: number, z: number, life: number, tick: number, metres: number) => void,
) {
  const {
    cursor,
    track: { data, length, stride, impact },
  } = motion
  // A dry hit has a visible end before the rules finish the loss. Do not
  // draw the remaining (subterranean) samples, even while seeking a replay.
  const last = Math.min(cursor, impact?.frame ?? length)
  const remaining = 1 - (cursor - last) / trailTicks
  if (remaining <= 0 || last <= 0) return
  let { x, y, z } = impact && cursor >= impact.frame ? impact.event : head
  emit(x, y, z, remaining, last, 0)
  let distance = 0
  for (let i = Math.ceil(last) - 1; i >= 0 && cursor - i < trailTicks; i--) {
    const k = stride * i
    const dx = data[k] - x,
      dy = data[k + 1] - y,
      dz = data[k + 2] - z
    const step = Math.hypot(dx, dy, dz)
    if (step < 0.0005) continue
    const span = Math.min(step, trailMetres - distance)
    const t = span / step
    x += dx * t
    y += dy * t
    z += dz * t
    distance += span
    emit(
      x,
      y,
      z,
      Math.max(0, Math.min(1 - (cursor - i) / trailTicks, 1 - distance / trailMetres)),
      i,
      distance,
    )
    if (distance >= trailMetres) break
  }
}
