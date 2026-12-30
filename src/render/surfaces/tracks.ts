import * as T from 'three'
import { floorAt, patchAt, planeY, R, type Course } from '../../course/geometry'
import { clamp } from '../../course/model'
import type { Motion, Positions } from '../../replay/flight'
import { HZ } from '../../simulation/world'
import { covered } from '../particles/cover'

export const refillSeconds = 26

/** The topmost exposed deck is the only one that can hold snow. Store
 * contact time in RGB (elapsed ticks, little endian) and pressure in A.
 * Only the rows crossed since the last frame need to reach the GPU. */
export class SnowTracks {
  readonly map: T.DataTexture
  readonly grid: T.Vector4
  private readonly data: Uint8Array
  private readonly width: number
  private readonly height: number
  private readonly scale: number
  private stroke?: Motion['contacts'] | Positions
  private last = 0
  private clock = 0
  private start = 0
  private replay = false
  private origin = 0

  constructor(private course: Course) {
    const { minX, minZ, maxX, maxZ } = course.bounds
    const w = maxX - minX + 0.5,
      h = maxZ - minZ + 0.5
    this.scale = Math.min(72, 1536 / Math.max(w, h))
    this.grid = new T.Vector4(minX - 0.25, minZ - 0.25, this.scale, 0)
    this.width = Math.ceil(w * this.scale)
    this.height = Math.ceil(h * this.scale)
    this.data = new Uint8Array(this.width * this.height * 4)
    this.map = new T.DataTexture(this.data, this.width, this.height)
    this.map.needsUpdate = true
  }

  private contact(track: Positions, tick: number) {
    const i = tick * track.stride
    const x = track.data[i],
      y = track.data[i + 1] - R,
      z = track.data[i + 2]
    const f = floorAt(this.course, x, z, y + 0.005)
    if (
      !f ||
      Math.abs(planeY(f, x, z) - y) > 0.0025 ||
      covered(this.course, x, y, z) ||
      patchAt(this.course, x, y, z)?.kind === 'water'
    )
      return
    return { x: (x - this.grid.x) * this.scale - 0.5, z: (z - this.grid.y) * this.scale - 0.5 }
  }

  private roll(ax: number, az: number, bx: number, bz: number, tick: number) {
    // Stamp the swept segment. At full power a single tick can span
    // several texels, especially on fast downhill ice.
    const dx = bx - ax,
      dz = bz - az
    const lengthSq = dx * dx + dz * dz
    if (lengthSq < 1e-8) return
    const reach = R * 1.24 * this.scale
    const left = Math.max(0, Math.ceil(Math.min(ax, bx) - reach))
    const right = Math.min(this.width - 1, Math.floor(Math.max(ax, bx) + reach))
    const bottom = Math.min(this.height - 1, Math.floor(Math.max(az, bz) + reach))
    const data = this.data
    for (let z = Math.max(0, Math.ceil(Math.min(az, bz) - reach)); z <= bottom; z++) {
      let dirty = false
      for (let x = left; x <= right; x++) {
        const along = clamp(((x - ax) * dx + (z - az) * dz) / lengthSq, 0, 1)
        const distanceSq = (x - ax - dx * along) ** 2 + (z - az - dz * along) ** 2
        const pressure = Math.round(255 * (1 - distanceSq / (reach * reach)))
        if (pressure <= 0) continue
        const i = (z * this.width + x) * 4
        const previous = data[i] + data[i + 1] * 256 + data[i + 2] * 65536
        if (pressure <= data[i + 3] * (1 - (tick - previous) / (refillSeconds * HZ))) continue
        data[i] = tick
        data[i + 1] = tick >> 8
        data[i + 2] = tick >> 16
        data[i + 3] = pressure
        dirty = true
      }
      if (dirty) this.map.addUpdateRange((z * this.width + left) * 4, (right - left + 1) * 4)
    }
  }

  update(seconds: number, motion?: Motion, replay = false) {
    const stamp = Math.round(seconds * HZ)
    const elapsed = replay ? Math.round(motion?.cursor ?? 0) : Math.ceil(motion?.cursor ?? 0)
    const key = motion?.contacts ?? motion?.track
    const end = motion
      ? Math.floor(Math.min(motion.cursor, motion.track.impact?.frame ?? motion.track.length))
      : 0
    // Rebuild only elapsed samples on a backwards seek. Distinct live
    // strokes can cross old ruts, but a replay contains just its own shot.
    const reset =
      seconds < this.clock ||
      replay !== this.replay ||
      (replay && key !== this.stroke) ||
      (key === this.stroke && end < this.last) ||
      stamp - this.origin >= 0x1000000
    if (reset) {
      this.data.fill(0)
      this.map.clearUpdateRanges()
      this.map.needsUpdate = true
      this.stroke = undefined
      this.last = 0
      this.origin = stamp >= 0x1000000 ? stamp - elapsed : 0
    }
    this.clock = seconds
    this.grid.w = (stamp - this.origin) / HZ
    this.replay = replay
    if (!motion) return
    if (this.stroke !== key) {
      this.stroke = key
      this.last = 0
      this.start = Math.max(0, stamp - this.origin - elapsed)
    }
    if (end <= this.last) return
    let a = this.contact(motion.track, this.last)
    for (let i = this.last + 1; i <= end; i++) {
      const b = this.contact(motion.track, i)
      if (a && b) this.roll(a.x, a.z, b.x, b.z, this.start + i)
      a = b
    }
    this.last = end
    if (this.map.updateRanges.length) {
      // Upload all cleared texels after a seek. A single upload is also
      // cheaper than hundreds of row transfers on a large frame skip.
      if (reset || this.map.updateRanges.length > 256) this.map.clearUpdateRanges()
      this.map.needsUpdate = true
    }
  }
}
