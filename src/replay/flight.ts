/** The same short trace for an ordinary putt, Studio playtests and a replay.
 * Fixed-tick centre samples retain the actual bank and landing points even if
 * a display frame spans several simulation steps. Nothing here changes a shot.
 */
import type { Point } from '../course/model'
import { MAX_TICKS } from '../simulation/physics'
import { HZ } from '../simulation/world'

export const afterglow = 1.03
export const trailTicks = Math.round(HZ * 0.36)
export const trailMetres = 2.25
export interface Positions {
  data: Float32Array
  stride: number
  length: number
}
export interface Motion {
  track: Positions
  cursor: number
  // Only time since a scored cup can trigger a celebration.
  cup?: number
}

export class Flight implements Positions {
  readonly data = new Float32Array((MAX_TICKS + 1) * 3)
  readonly stride = 3
  length = 0
  coast = 0
  write(tick: number, p: Point) {
    if (tick === 0) this.coast = 0
    const base = 3 * tick
    this.data[base] = p.x
    this.data[base + 1] = p.y
    this.data[base + 2] = p.z
    this.length = tick
  }
  live(moving: boolean, sunk: boolean, fraction: number): Motion {
    return {
      track: this,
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
  emit: (x: number, y: number, z: number, life: number) => void,
) {
  const {
    cursor,
    track: { data, length, stride },
  } = motion
  const last = Math.min(cursor, length)
  const remaining = 1 - (cursor - last) / trailTicks
  if (remaining <= 0 || last <= 0) return
  let { x, y, z } = head
  emit(x, y, z, remaining)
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
    emit(x, y, z, Math.max(0, Math.min(1 - (cursor - i) / trailTicks, 1 - distance / trailMetres)))
    if (distance >= trailMetres) break
  }
}
