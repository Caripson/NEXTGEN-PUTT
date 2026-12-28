import type { SkyStudio } from './sky'
import { R, WATER, contains, planeY, type Course } from '../course/geometry'
import { clamp, direction, mix, normalAngle, offset, part, point, type Point } from '../course/model'
import { validate, type IssueKey } from '../course/validate'
import { closest, decks, fallLines, profile, sample } from './profile'

export type Pin = 0 | 1
export type Marker = 'tee' | 'cup'

/** Screen ray parameterised by world Y. The point returned by the top
 * view and by the orbit camera therefore lies on exactly the same plane. */
export function surfacePoint(c: Course, base: Point, one: Point, eye = Infinity, target?: string) {
  const dx = one.x - base.x,
    dz = one.z - base.z
  let hit: Point | undefined
  for (const f of c.faces) {
    if (f.roof || (target && f.owner.id !== target)) continue
    const scale = 1 - f.dx * dx - f.dz * dz
    if (Math.abs(scale) < 1e-8) continue
    const y = planeY(f, base.x, base.z) / scale
    if (y >= eye || (hit && y <= hit.y)) continue
    const x = base.x + dx * y,
      z = base.z + dz * y
    if (contains(f, x, z)) hit = point(x, y, z)
  }
  return hit
}

export class Survey {
  pins: [Point, Point]
  active: Pin = 0
  progress = 0
  seat?: number
  lines = true
  fall: ReturnType<typeof fallLines>
  cut: ReturnType<typeof profile>
  inView = false
  sky?: SkyStudio
  showBall = true
  heading = 0
  initialHeading = 0
  pitch = 0
  zoom = 1
  sunlight: number
  fault?: IssueKey
  photoError = false
  private held?: { pins: [Point, Point]; active: Pin; progress: number; seat?: number }
  constructor(readonly course: Course) {
    this.pins = this.endpoints()
    this.cut = profile(course, ...this.pins)
    this.fall = fallLines(course)
    this.sunlight = course.hole.conditions.daylight
  }
  private endpoints(): [Point, Point] {
    const c = this.course
    const first = c.faces.find((f) => !f.roof)
    const start = c.hole.parts.find((p) => p.kind === 'tee') ?? first?.a ?? point()
    const finish = c.hole.parts.find((p) => p.kind === 'cup') ?? offset(start, c.tee.yaw, 4)
    return [point(start.x, start.y, start.z), point(finish.x, finish.y, finish.z)]
  }
  private update() {
    this.cut = profile(this.course, ...this.pins)
    this.fault = undefined
  }
  reset() {
    this.pins = this.endpoints()
    this.active = 0
    this.seek(0)
    this.update()
  }
  swap() {
    this.pins = [this.pins[1], this.pins[0]]
    this.active = this.active === 0 ? 1 : 0
    this.progress = 1 - this.progress
    this.update()
  }
  begin(pin: Pin) {
    this.held = { pins: [...this.pins], active: this.active, progress: this.progress, seat: this.seat }
    this.select(pin)
  }
  end(abort = false) {
    if (abort && this.held) {
      Object.assign(this, this.held)
      this.update()
    }
    this.held = undefined
  }
  get dragging() {
    return !!this.held
  }
  select(pin: Pin) {
    this.active = pin
    this.seek(pin)
  }
  move(p: Point) {
    const x = clamp(p.x, -80, 80),
      z = clamp(p.z, -80, 80)
    const floor = closest(decks(this.course, x, z), p.y)
    this.pins[this.active] = point(x, floor?.y ?? WATER, z)
    this.seek(this.active)
    this.update()
  }
  seek(t: number) {
    this.progress = clamp(t, 0, 1)
    if (this.progress === 0 || this.progress === 1) this.active = this.progress
    this.seat = undefined
    this.fault = undefined
  }
  level(y: number) {
    if (this.progress === 0 || this.progress === 1) {
      this.pins[this.progress] = { ...this.pins[this.progress], y }
      this.update()
    }
    this.seat = y
    this.fault = undefined
  }
  get at() {
    return sample(this.course, ...this.pins, this.progress, this.seat)
  }
  get yaw() {
    return this.cut.length < 0.0001 ? this.course.tee.yaw : direction(...this.pins)
  }
  look(tee = false) {
    if (tee) this.reset()
    const { floor } = this.at
    if (!floor || floor.surface === 'water') return false
    this.inView = true
    this.heading = tee
      ? this.course.tee.yaw
      : this.progress > 0.999
        ? normalAngle(this.yaw + 180)
        : this.yaw
    this.initialHeading = this.heading
    this.zoom = 1
    this.pitch = 0
    this.fault = undefined
    return true
  }
  get eye() {
    const { p, floor } = this.at
    const y = floor ? p.y : mix(this.pins[0].y, this.pins[1].y, this.progress)
    return point(p.x, y + R, p.z)
  }
  marker(kind: Marker) {
    const { p, floor } = this.at
    const c = this.course
    const old = c.hole.parts.find((q) => q.kind === kind)
    const yaw = kind === 'tee' ? normalAngle(this.inView ? this.heading : this.yaw) : (old?.yaw ?? 0)
    if (!floor || floor.surface === 'water') {
      this.fault = 'outside'
      return
    }
    const next = old ? { ...old, ...p, yaw } : part(kind, 'new-' + kind, p.x, p.z, p.y, yaw)
    const parts = [...c.hole.parts.filter((q) => q.kind !== kind), next]
    const problem = validate({ ...c.hole, parts }).find(
      (i) =>
        i.fatal &&
        (i.id === next.id ||
          i.key === 'tooClose' ||
          i.key === 'size' ||
          (kind === 'tee' && i.key === 'moving')),
    )
    this.fault = problem?.key
    if (!this.fault) return { p, yaw, old, next }
  }
}
