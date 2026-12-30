import * as T from 'three'
import { floorAt, patchAt, planeY, R, type Course } from '../../course/geometry'
import { clamp } from '../../course/model'
import type { Positions } from '../../replay/flight'
import type { SnowFrame } from '../../replay/snow'
import { covered } from '../particles/cover'

/** Red holds the deepest contact on this hole. Green backs up completed
 * strokes, so a rewind can undo just the current shot, including crossings.
 * Three's partial DataTexture uploads use RGBA rows. */
export class SnowTracks {
  readonly map: T.DataTexture
  readonly grid: T.Vector4
  private readonly data: Uint8Array
  private readonly width: number
  private readonly height: number
  private readonly scale: number
  private completed: Positions[] = []
  private current?: Positions
  private last = 0
  private touched: number[] = []

  constructor(private course: Course) {
    const { minX, minZ, maxX, maxZ } = course.bounds
    const w = maxX - minX + 0.5,
      h = maxZ - minZ + 0.5
    this.scale = Math.min(72, 1536 / Math.max(w, h))
    this.width = Math.ceil(w * this.scale)
    this.height = Math.ceil(h * this.scale)
    this.grid = new T.Vector4(
      minX - 0.25,
      minZ - 0.25,
      this.scale / this.width,
      this.scale / this.height,
    )
    this.data = new Uint8Array(this.width * this.height * 4)
    this.map = new T.DataTexture(this.data, this.width, this.height)
    this.map.magFilter = this.map.minFilter = T.LinearFilter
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

  private roll(ax: number, az: number, bx: number, bz: number) {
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
        if (pressure <= data[i]) continue
        if (data[i] === data[i + 1]) this.touched.push(i)
        data[i] = pressure
        dirty = true
      }
      if (dirty) this.map.addUpdateRange((z * this.width + left) * 4, (right - left + 1) * 4)
    }
  }

  private draw(track: Positions, end: number) {
    if (end <= this.last) return
    let a = this.contact(track, this.last)
    for (let i = this.last + 1; i <= end; i++) {
      const b = this.contact(track, i)
      if (a && b) this.roll(a.x, a.z, b.x, b.z)
      a = b
    }
    this.last = end
  }

  update({ paths, cursor }: SnowFrame) {
    const active = paths.length - 1
    let rebuild = false
    if (this.completed.length > active || this.completed.some((path, i) => path !== paths[i])) {
      this.data.fill(0)
      this.completed.length = this.touched.length = this.last = 0
      this.current = undefined
      rebuild = true
    }
    if (
      this.current &&
      (this.current !== paths[this.completed.length] ||
        (this.completed.length === active && cursor < this.last))
    ) {
      // Rewind the current shot without retracing every earlier stroke.
      for (const i of this.touched) this.data[i] = this.data[i + 1]
      this.touched.length = this.last = 0
      rebuild = true
    }
    for (let i = this.completed.length; i <= active; i++) {
      const track = paths[i]
      const end = track.impact?.frame ?? track.length
      if (i === active) {
        this.current = track
        this.draw(track, Math.floor(Math.min(cursor, end)))
      } else {
        // A dropped display frame may have skipped the end of the last shot.
        this.draw(track, Math.floor(end))
        for (const k of this.touched) this.data[k + 1] = this.data[k]
        this.touched.length = this.last = 0
        this.completed.push(track)
      }
    }
    if (rebuild || this.map.updateRanges.length) {
      // A seek must upload cleared texels too. Large frame skips are
      // cheaper as one upload than hundreds of individual row transfers.
      if (rebuild || this.map.updateRanges.length > 256) this.map.clearUpdateRanges()
      this.map.needsUpdate = true
    }
  }
}
