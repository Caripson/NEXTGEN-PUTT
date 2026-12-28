import { Freehand, fitStroke, MAX_STATIONS, type Ink, type Smoothing } from './freehand'
import { connector } from './connector'
import { Rework, type Revision } from './followPath'
import type { PathSource } from './recover'
import { compile, normalize, socketsFor, type Course, type Socket } from '../course/geometry'
import { DEG, START, END, clamp, distance, isTrack, offset, point, type Point } from '../course/model'
import { MAX_PARTS } from '../course/format'
import { openEnds, pathDefaults, planPath, type Join, type PathOptions, type Plan } from './route'

export interface Drawing {
  pins: Point[]
  ink?: Ink
  carry?: boolean
  active: number
  options: PathOptions
  join?: Join
  target?: Join
}

/** Include the branch mouths of a junction, a round green's entrance
 * chord and every open edge of a freeform green. Only a closed end-cap
 * needs to be removed when committing the connection. */
export function joins(course: Course) {
  const available: Join[] = []
  const occupied = (p: Socket) =>
    course.sockets.some((q) => q.id !== p.id && distance(p, q) < 0.05 && Math.abs(p.y - q.y) < 0.04)
  for (const p of course.hole.parts) {
    if (!isTrack(p)) continue
    for (const [index, pin] of socketsFor(p).entries()) {
      if (pin.width < 0.8 - 1e-8 || pin.width > 5 + 1e-8 || occupied(pin)) continue
      const wall = p.kind === 'contour' || index > 1 ? 0 : index === 0 ? START : END
      if (p.locked && (normalize(p).walls ?? 0) & wall) continue
      available.push({ ...pin, width: clamp(pin.width, 0.8, 5), wall })
    }
  }
  return available
}

export const MAX_PINS = MAX_STATIONS

export class Sketch {
  private before: Drawing[] = []
  private after: Drawing[] = []
  private saved?: Drawing
  private state: Drawing
  private cached?: Plan
  readonly rework?: Rework
  private changeSet?: Revision
  private staged?: Course
  stroke?: Freehand
  redraw = false
  compare = false
  readonly sockets: Join[]
  readonly capacity: number
  constructor(
    private course: Course,
    private notify: () => void,
    options?: Partial<Omit<PathOptions, 'complete'>>,
    source?: PathSource,
  ) {
    if (source && source.hole === course.hole) {
      this.rework = new Rework(source, course)
      this.capacity = MAX_PARTS - course.hole.parts.length + source.parts.length
      this.sockets = []
      this.state = {
        pins: source.pins,
        active: source.pins.length - 1,
        carry: !!this.rework.count,
        options: source.options,
      }
      return
    }
    const complete = !course.hole.parts.some((p) => p.kind === 'tee' || p.kind === 'cup')
    this.state = { pins: [], active: -1, options: { ...pathDefaults(complete), ...options, complete } }
    this.sockets = joins(course)
    this.capacity = MAX_PARTS - course.hole.parts.length
  }
  get data() {
    return this.state
  }
  get plan() {
    const { join, target, pins, options } = this.state
    if (this.cached) return this.cached
    const plan =
      join && target
        ? connector(this.course, join, target, pins.slice(1, -1), options, this.capacity)
        : planPath(pins, options, this.capacity)
    if (this.state.ink?.issue && !plan.problem) plan.problem = 'ink'
    if (this.rework && !plan.problem) {
      this.changeSet = this.rework.stage(plan.pieces, !!this.state.carry)
      if (!this.changeSet) plan.problem = 'carry'
    }
    return (this.cached = plan)
  }
  get revision() {
    return this.plan.problem ? undefined : this.changeSet
  }
  carry(value: boolean) {
    if (this.rework) this.set({ carry: value })
  }
  get preview() {
    if (this.plan.problem) return this.course
    if (this.changeSet) {
      if (this.changeSet.next === this.course.hole) return this.course
      return this.staged ?? (this.staged = compile(this.changeSet.next))
    }
    if (!this.staged) {
      const { join, target } = this.state
      const hole = this.course.hole
      const keep = openEnds(hole.parts, join, target)
      const used = new Set(keep.map((p) => p.id))
      const pieces = this.plan.pieces.map((p) => {
        let id = p.id
        while (used.has(id)) id = 'p' + id
        return id === p.id ? p : { ...p, id }
      })
      this.staged = compile({ ...hole, parts: [...keep, ...pieces] })
    }
    return this.staged
  }
  get ports() {
    const { pins, join, target } = this.state
    if (!pins.length) return this.sockets
    if (!join || target) return []
    return this.sockets.filter((q) => q !== join && distance(q, join) > 0.2)
  }
  get connectable() {
    const { join } = this.state
    return !join ? this.sockets : this.sockets.filter((q) => q !== join && distance(q, join) > 0.2)
  }
  detach() {
    if (!this.state.target) return
    const next = this.state.pins.slice(0, -1)
    if (next[1]) next[1] = this.tangent(next[1])
    this.set({ pins: next, active: next.length - 1, target: undefined })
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
    this.stroke = undefined
    this.redraw = false
    if (!next.ink) this.compare = false
    this.state = next
    this.cached = undefined
    this.changeSet = undefined
    this.staged = undefined
    this.notify()
  }
  private record(previous: Drawing) {
    if (this.before.length >= 90) this.before.shift()
    this.before.push(previous)
    this.after = []
  }
  private set(patch: Partial<Drawing>) {
    if (!this.saved) this.record(this.state)
    this.show({ ...this.state, ...(patch.pins ? { ink: undefined } : {}), ...patch })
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
    this.stroke = undefined
    const prev = this.saved
    this.saved = undefined
    if (!prev || prev === this.state) return
    if (cancel) this.show(prev)
    else if (JSON.stringify(prev) !== JSON.stringify(this.state)) this.record(prev)
    this.notify()
  }
  toggleRedraw() {
    this.redraw = !this.redraw
    this.stroke = undefined
    this.notify()
  }
  beginLine(p: Point) {
    if (!this.saved && (this.redraw || !this.state.pins.length)) this.stroke = new Freehand(p)
  }
  endLine(p: Point) {
    const ink = this.stroke
    this.stroke = undefined
    if (!ink) return false
    ink.add(p, true)
    if (ink.path.length < 2) return false
    const fit = fitStroke(ink.path, this.state.options, this.capacity, this.state.ink?.smoothing)
    this.set({ ...fit, join: undefined, target: undefined })
    return true
  }
  refine(mode: Smoothing) {
    const { ink, options } = this.state
    if (!ink || mode === ink.smoothing) return
    this.set(fitStroke(ink.source, options, this.capacity, mode))
  }
  /** Lock only the end stations of a two-ended path. Internal stations
   * are free, the solver supplies the tangent at each one. */
  constrain(q: Point, index: number) {
    const { join, target, pins } = this.state
    if (!join) return q
    if (!index) return point(join.x, join.y, join.z)
    if (target && index === pins.length - 1) return point(target.x, target.y, target.z)
    return index === 1 && !target ? this.tangent(q) : q
  }
  private tangent(q: Point) {
    const join = this.state.join!
    const x = q.x - join.x,
      z = q.z - join.z
    const along = x * Math.sin(join.yaw * DEG) - z * Math.cos(join.yaw * DEG)
    return offset(join, join.yaw, Math.max(0.1, along), 0, q.y - join.y)
  }
  add(q: Point, socket?: Join) {
    const { pins, options, join, target } = this.state
    if (socket && (!pins.length || join)) {
      if (pins.length >= MAX_PINS && !target) return
      const p = point(socket.x, socket.y, socket.z)
      if (!pins.length) {
        this.set({
          pins: [p],
          active: 0,
          join: socket,
          options: { ...options, complete: false, width: socket.width },
        })
      } else if (join && distance(join, socket) > 0.2 && socket !== target) {
        const copy = target ? pins.slice(0, -1) : [...pins]
        this.set({ pins: [...copy, p], active: copy.length, target: socket })
      }
      return
    }
    if (pins.length >= MAX_PINS) return
    if (target) {
      const index = Math.max(1, Math.min(pins.length - 1, this.state.active + 1))
      const copy = [...pins]
      copy.splice(index, 0, q)
      this.set({ pins: copy, active: index })
      return
    }
    const p = this.constrain(q, pins.length)
    this.set({ pins: [...pins, p], active: pins.length })
  }
  change(patch: Partial<Point>) {
    const { pins, active, join, target } = this.state
    if (!pins[active] || (join && active === 0) || (target && active === pins.length - 1)) return
    const copy = [...pins]
    const p = { ...pins[active], ...patch }
    p.y = clamp(p.y, -0.75, 24)
    copy[active] = this.constrain(p, active)
    this.set({ pins: copy })
  }
  remove() {
    const { active, pins, join, target, options } = this.state
    if (!pins[active]) return
    if (target && active === pins.length - 1) {
      this.detach()
      return
    }
    const next = pins.filter((_, i) => i !== active)
    if (!target && join && active === 1 && next[1]) next[1] = this.tangent(next[1])
    const complete =
      !!this.rework ||
      (!next.length && !this.course.hole.parts.some((p) => p.kind === 'cup' || p.kind === 'tee'))
    this.set({
      pins: next,
      active: Math.min(active, next.length - 1),
      join: active === 0 ? undefined : join,
      target: active === 0 ? undefined : target,
      options: !next.length ? { ...options, complete } : options,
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
    const next = { ...options, ...changes, width: join?.width ?? changes.width ?? options.width }
    const ink = this.state.ink
    const refit =
      ink &&
      (options.width !== next.width || options.radius !== next.radius || options.round !== next.round)
    this.set({
      options: next,
      ...(refit ? fitStroke(ink!.source, next, this.capacity, ink!.smoothing) : {}),
    })
  }
}
