import {
  type Part,
  type DriveRoute,
  type DrivePin,
  type Point,
  clamp,
  normalAngle,
} from '../course/model'
import { canRoute } from '../course/fauna'
import { drivePoint, drivePlan, localPin, MAX_PINS, routeIssue } from '../course/motion'
export const templates = ['line', 'bend', 'ring', 'eight'] as const
export type DriveShape = (typeof templates)[number]

export function preset(shape: DriveShape): DriveRoute {
  const pattern: Record<DriveShape, number[][]> = {
    line: [
      [-0.84, 0],
      [0.84, 0],
    ],
    bend: [
      [-0.82, 0.94],
      [0.43, 0.44],
      [-0.43, -0.44],
      [0.82, -0.94],
    ],
    ring: [
      [0, -0.8],
      [0.74, -0.41],
      [0.74, 0.41],
      [0, 0.8],
      [-0.74, 0.41],
      [-0.74, -0.41],
    ],
    eight: [
      [-0.88, 0],
      [-0.5, -0.4],
      [0.5, 0.4],
      [0.88, 0],
      [0.5, -0.4],
      [-0.5, 0.4],
    ],
  }
  return {
    loop: shape === 'ring' || shape === 'eight',
    pins: pattern[shape].map(([x, z]) => ({ x, z })),
  }
}

export class Motion {
  index = 0
  issue?: ReturnType<typeof routeIssue>
  constructor(
    private current: () => Part,
    private commit: (route: DriveRoute | undefined) => void,
    private draw: () => void,
  ) {}
  get route() {
    return this.current().route
  }
  get editable() {
    return canRoute(this.current()) && !this.current().locked
  }
  get selected() {
    return this.route?.pins[this.index]
  }
  get points() {
    return this.route?.pins.map((q) => drivePoint(this.current(), q)) ?? []
  }
  reset() {
    this.issue = undefined
    this.index = clamp(this.index, 0, Math.max(0, (this.route?.pins.length ?? 0) - 1))
  }
  focus(i: number) {
    this.index = i
    this.reset()
    this.draw()
  }
  private set(route?: DriveRoute, i = this.index) {
    if (!this.editable) return false
    this.issue = route ? routeIssue(route) : undefined
    if (this.issue) {
      this.draw()
      return false
    }
    this.index = i
    this.commit(route)
    this.reset()
    this.draw()
    return true
  }
  shape(shape?: DriveShape) {
    return this.set(shape ? preset(shape) : undefined, 0)
  }
  loop() {
    const r = this.route
    if (r) this.set({ ...r, loop: !r.loop })
  }
  edit(changes: Partial<DrivePin>) {
    const r = this.route
    if (!r) return false
    const pins = r.pins.slice()
    const q = { ...pins[this.index], ...changes }
    if (!q.hold) delete q.hold
    pins[this.index] = q
    return this.set({ ...r, pins })
  }
  move(point: Point) {
    return this.edit(localPin(this.current(), point))
  }
  extend(hit: Point) {
    const r = this.route
    if (!r) return false
    const pins = [...r.pins, localPin(this.current(), hit)]
    return this.set({ ...r, pins }, pins.length - 1)
  }
  split() {
    const r = this.route
    if (!r || r.pins.length >= MAX_PINS) return false
    const pins = r.pins.slice()
    // On the last pin of a shuttle, split the segment just before it.
    const index = Math.min(this.index + 1, pins.length - (r.loop ? 0 : 1))
    const a = pins[index - 1],
      b = pins[index % pins.length]
    pins.splice(index, 0, { x: (a.x + b.x) * 0.5, z: (a.z + b.z) * 0.5 })
    return this.set({ ...r, pins }, index)
  }
  remove() {
    const r = this.route
    if (!r) return false
    const pins = r.pins.filter((_, i) => i !== this.index)
    return this.set({ ...r, pins }, Math.min(this.index, pins.length - 1))
  }
  /** Put this pin under the drive at the time ruler, without moving any
   * other mechanism. Target the centre of its stop if it has one. */
  phaseAt(time: number) {
    if (!this.route) return 0
    const p = this.current()
    const visits = drivePlan(this.route).legs.filter((leg) => leg.source === this.index)
    const leg = p.speed! < 0 ? visits.at(-1)! : visits[0]
    return normalAngle((leg.arrival + leg.start) * 180 - time * (p.speed ?? 0))
  }
}
