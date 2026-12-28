import { normalize, socketsFor, type Course, type Socket } from '../course/geometry'
import { DEG, START, END, clamp, distance, isTrack, offset, point, type Point } from '../course/model'
import { MAX_PARTS } from '../course/format'
import { pathDefaults, planPath, type Join, type PathOptions, type Plan } from './route'

export interface Drawing {
  pins: Point[]
  active: number
  options: PathOptions
  join?: Join
}

/** Only an unoccupied end with a matching width can start an extension.
 * Branch sockets and plugs without a rectangular rim are left alone. */
export function joins(course: Course) {
  const available: Join[] = []
  const occupied = (p: Socket) =>
    course.sockets.some((q) => q.id !== p.id && distance(p, q) < 0.05 && Math.abs(p.y - q.y) < 0.04)
  for (const p of course.hole.parts) {
    if (!isTrack(p) || p.kind === 'green') continue
    if (p.kind === 'contour') {
      for (const pin of socketsFor(p))
        if (pin.width >= 0.8 && pin.width <= 5 && !occupied(pin)) available.push({ ...pin, wall: 0 })
      continue
    }
    const width = normalize(p).width!
    if (width < 0.8 || width > 5) continue
    socketsFor(p)
      .slice(0, 2)
      .forEach((pin, index) => {
        if (!occupied(pin)) available.push({ ...pin, wall: index ? END : START })
      })
  }
  return available
}

export const MAX_PINS = 36

export class Sketch {
  private before: Drawing[] = []
  private after: Drawing[] = []
  private saved?: Drawing
  private state: Drawing
  private cached?: Plan
  readonly sockets: Join[]
  readonly capacity: number
  constructor(
    course: Course,
    private notify: () => void,
  ) {
    const complete = !course.hole.parts.some((p) => p.kind === 'tee' || p.kind === 'cup')
    this.state = { pins: [], active: -1, options: pathDefaults(complete) }
    this.sockets = complete ? [] : joins(course)
    this.capacity = MAX_PARTS - course.hole.parts.length
  }
  get data() {
    return this.state
  }
  get plan() {
    return (this.cached ??= planPath(this.state.pins, this.state.options, this.capacity))
  }
  get canUndo() {
    return this.before.length > 0
  }
  get canRedo() {
    return this.after.length > 0
  }
  get moving() {
    return !!this.saved
  }
  private show(next: Drawing) {
    this.state = next
    this.cached = undefined
    this.notify()
  }
  private record(previous: Drawing) {
    if (this.before.length >= 90) this.before.shift()
    this.before.push(previous)
    this.after = []
  }
  private set(patch: Partial<Drawing>) {
    if (!this.saved) this.record(this.state)
    this.show({ ...this.state, ...patch })
  }
  undo() {
    this.end(true)
    const prev = this.before.pop()
    if (prev) {
      this.after.push(this.state)
      this.show(prev)
    }
  }
  redo() {
    this.end(true)
    const next = this.after.pop()
    if (next) {
      this.before.push(this.state)
      this.show(next)
    }
  }
  select(i: number) {
    if (i < 0 || i >= this.state.pins.length) return
    this.state = { ...this.state, active: i }
    this.notify()
  }
  begin(i: number) {
    this.end(true)
    this.select(i)
    this.saved = this.state
  }
  end(cancel = false) {
    const prev = this.saved
    this.saved = undefined
    if (!prev || prev === this.state) return
    if (cancel) this.show(prev)
    else if (JSON.stringify(prev) !== JSON.stringify(this.state)) this.record(prev)
    this.notify()
  }
  /** The first leg of a joined section follows the existing tangent. */
  constrain(q: Point, index: number) {
    const join = this.state.join
    if (!join || index > 1) return q
    if (!index) return point(join.x, join.y, join.z)
    const x = q.x - join.x,
      z = q.z - join.z
    const along = x * Math.sin(join.yaw * DEG) - z * Math.cos(join.yaw * DEG)
    return offset(join, join.yaw, Math.max(0.1, along), 0, q.y - join.y)
  }
  add(q: Point, join?: Join) {
    const { pins, options } = this.state
    if (pins.length >= MAX_PINS) return
    if (join && !pins.length && !options.complete) {
      this.set({
        pins: [point(join.x, join.y, join.z)],
        active: 0,
        join,
        options: { ...options, width: join.width },
      })
      return
    }
    const p = this.constrain(q, pins.length)
    this.set({ pins: [...pins, p], active: pins.length })
  }
  change(patch: Partial<Point>) {
    const { pins, active, join } = this.state
    if (!pins[active] || (join && active === 0)) return
    const copy = [...pins]
    const p = { ...pins[active], ...patch }
    p.y = clamp(p.y, -0.75, 24)
    copy[active] = this.constrain(p, active)
    this.set({ pins: copy })
  }
  remove() {
    const { active, pins, join } = this.state
    if (!pins[active]) return
    const next = pins.filter((_, i) => i !== active)
    if (join && active === 1 && next[1]) next[1] = this.constrain(next[1], 1)
    this.set({
      pins: next,
      active: Math.min(active, next.length - 1),
      join: active === 0 ? undefined : join,
    })
  }
  /** Add a height station midway along a leg for crests and split levels. */
  split() {
    const { active, pins } = this.state
    if (pins.length < 2 || pins.length >= MAX_PINS) return
    const index = Math.max(1, active),
      a = pins[index - 1],
      b = pins[index]
    const copy = [...pins]
    copy.splice(index, 0, point((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, (a.z + b.z) * 0.5))
    this.set({ pins: copy, active: index })
  }
  options(changes: Partial<Omit<PathOptions, 'complete'>>) {
    const { options, join } = this.state
    this.set({
      options: { ...options, ...changes, width: join?.width ?? changes.width ?? options.width },
    })
  }
}
