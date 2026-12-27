import { blend, distance, seeded, type Part, type Point } from '../course/model'
import { objects, type Decoration } from '../course/objects'
import { defaultsFor } from './palette'

/** Resample a gesture by distance, in course metres. The same stroke at
 * different pointer frequencies produces the same spacing and variations.
 * Keep tentative stamps out of the draft until the pointer is released. */
export class Brush {
  readonly stamps: Part[] = []
  readonly spacing: number
  private readonly base: Part
  private readonly vary: boolean
  private readonly random: () => number
  private previous: Point
  private remaining: number

  constructor(
    tool: Decoration,
    start: Point,
    private capacity: number,
    seed: number,
  ) {
    const { height, radius, group } = objects[tool]
    this.spacing = Math.max(0.39, height * radius * (group === 'nature' ? 1.49 : 1.93))
    this.vary =
      (group === 'nature' && tool !== 'hedge' && tool !== 'flowers') ||
      (group === 'terrain' && tool !== 'waterfall')
    this.base = defaultsFor(tool)
    this.random = seeded(seed)
    this.previous = start
    this.remaining = this.spacing
    this.stamp(start)
  }
  private stamp(p: Point) {
    if (
      this.stamps.length >= this.capacity ||
      this.stamps.some((q) => distance(p, q) < this.spacing * 0.79)
    )
      return
    const piece = { ...this.base, x: p.x, z: p.z }
    if (this.vary) {
      piece.yaw = Math.round(this.random() * 360) - 180
      piece.height = Math.round(piece.height! * (0.84 + this.random() * 0.32) * 100) / 100
    }
    this.stamps.push(piece)
  }
  extend(p: Point) {
    const length = distance(this.previous, p)
    // A ray nearly parallel to the placement plane can escape the workspace.
    if (!Number.isFinite(length) || length === 0 || length > 250 || this.stamps.length >= this.capacity)
      return
    for (
      ;
      this.remaining <= length + 1e-8 && this.stamps.length < this.capacity;
      this.remaining += this.spacing
    )
      this.stamp(blend(this.previous, p, this.remaining / length))
    this.remaining -= length
    this.previous = p
  }
}
