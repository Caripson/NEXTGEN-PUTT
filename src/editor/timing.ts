import { animalHeight, canRoute, cruise, isAnimal } from '../course/fauna'
import { Motion } from './motion'
import { movingWalls, normalize, phaseAt, R, type Course } from '../course/geometry'
import { DEG, clamp, normalAngle, offset, type Part } from '../course/model'
import { isMovingTool, moverRadius } from '../course/obstacles'
import { pendulumSurface } from '../course/kinematics'
import { HZ } from '../simulation/world'

export function travel(p: Part) {
  if (p.kind === 'gate') return Math.max(0, p.width! * 0.5 - 0.12 - R)
  if (p.kind === 'pendulum') return Math.max(0, p.width! * 0.5 - R)
  return moverRadius(p) + R * 2
}

/** Signed lateral clearance of a parallel line at the height of a rolling
 * ball. A single time slice deliberately makes no prediction about how
 * long it will take to get there. Shot Lab handles the full trajectory. */
export function clearance(p: Part, seconds: number, x = 0) {
  const y = p.y + R
  if (p.kind === 'pendulum') {
    const body = pendulumSurface(p, phaseAt(p, seconds), offset(p, p.yaw, 0, x, R))
    return Math.min(p.width! * 0.5 - Math.abs(x), body.distance) - R
  }
  if (p.kind === 'gate' && !p.speed) return p.width! * 0.5 - 0.12 - Math.abs(x) - R
  const c = Math.cos(p.yaw * DEG),
    s = Math.sin(p.yaw * DEG)
  let space = p.kind === 'gate' ? p.width! * 0.5 - 0.12 - Math.abs(x) - R : Infinity
  for (const wall of movingWalls(p, seconds, y)) {
    if (wall.a.y > y + R || wall.a.y + wall.height < y - R) continue
    const a = (wall.a.x - p.x) * c + (wall.a.z - p.z) * s
    const b = (wall.b.x - p.x) * c + (wall.b.z - p.z) * s
    space = Math.min(space, Math.max(Math.min(a, b) - x, x - Math.max(a, b), 0) - wall.radius - R)
  }
  return space
}

export function openings(p: Part, x: number, span: number) {
  const ranges: { start: number; end: number }[] = []
  const count = Math.ceil(Math.min(864, span * 60))
  let start = -1
  for (let i = 0; i <= count; i++) {
    const open = i < count && clearance(p, (span * (i + 0.5)) / count, x) > 0
    if (open && start < 0) start = i / count
    if (!open && start >= 0) {
      ranges.push({ start, end: i / count })
      start = -1
    }
  }
  return ranges
}

const gateCode = (parts: Part[]) =>
  parts
    .filter((p) => p.kind === 'gate' && p.speed)
    .map((p) => p.id)
    .join('/')
const sameRoute = (a: Part, b: Part) =>
  a.route === b.route || JSON.stringify(a.route) === JSON.stringify(b.route)
const drive = (p: Part) =>
  isAnimal(p)
    ? { ...p, speed: p.speed ?? cruise(p), phase: p.phase ?? 0, height: p.height ?? animalHeight(p) }
    : normalize(p)
const limit = 64
type Page = { parts: Part[]; time: number }
export class Timing {
  private original: Map<string, Part>
  private previous: Page[] = []
  private next: Page[] = []
  private before?: Page
  private last = 0
  private shifts = new Map<string, number>()
  readonly scenic: boolean
  parts: Part[]
  tab: 'tracks' | 'adjust' | 'path' = 'tracks'
  private driveMap?: ReadonlyMap<string, Part>
  readonly motion = new Motion(
    () => this.active,
    (route) => {
      const p = this.active
      this.alter(this.parts.map((q) => (q === p ? { ...q, route } : q)))
    },
    () => this.redraw(false),
  )
  get drives() {
    return (this.driveMap ??= new Map(this.parts.map((q) => [q.id, q])))
  }
  checked: Set<string>
  index = 0
  rate = 1
  span = 6
  playing = false
  time = 0
  delay = 0.25
  constructor(
    readonly c: Course,
    chosen: readonly string[] = [],
    private redraw: (gates: boolean) => void = () => {},
  ) {
    const focus = chosen.length === 1 ? c.hole.parts.find((p) => p.id === chosen[0]) : undefined
    const source = focus && isAnimal(focus) ? [focus] : c.hole.parts.filter((p) => isMovingTool(p.kind))
    this.scenic = !!focus && isAnimal(focus)
    this.parts = source.map(drive)
    if (this.scenic) {
      this.tab = 'path'
      this.span = clamp(360 / Math.abs(this.parts[0].speed || cruise(this.parts[0])), 1, 30)
    }
    this.original = new Map(source.map((p) => [p.id, p]))
    const selected = chosen.filter((k) => this.original.has(k))
    const primary = selected.at(-1)
    this.index = Math.max(
      0,
      source.findIndex((p) => p.id === primary),
    )
    this.checked = new Set(
      (selected.length > 1 ? selected : [...this.original.keys()]).filter(
        (id) => !this.original.get(id)?.locked,
      ),
    )
  }
  get active() {
    return this.parts[this.index]
  }
  get tick() {
    return Math.round(this.time * HZ)
  }
  get canUndo() {
    return this.previous.length > 0
  }
  get canRedo() {
    return this.next.length > 0
  }
  get edits() {
    const out: Part[] = []
    for (const p of this.parts) {
      const initial = this.original.get(p.id)!
      const a = drive(initial)
      if ((a.phase ?? 0) === (p.phase ?? 0) && (a.speed ?? 0) === (p.speed ?? 0) && sameRoute(a, p))
        continue
      const next = { ...initial, speed: p.speed ?? 0, phase: p.phase ?? 0 }
      if (p.route) next.route = p.route
      else delete next.route
      out.push(next)
    }
    return out
  }
  get preview() {
    const current = new Map(this.edits.map((p) => [p.id, p]))
    return { ...this.c.hole, parts: this.c.hole.parts.map((p) => current.get(p.id) ?? p) }
  }
  /** Identical ordering to compile(). A gate with speed zero is a plain arch. */
  get phases() {
    if (this.scenic) return []
    return this.parts.filter((p) => p.kind !== 'gate' || p.speed).map((p) => phaseAt(p, this.time))
  }
  probe(p = this.active) {
    return this.shifts.get(p.id) ?? 0
  }
  line(x: number) {
    const cap = travel(this.active)
    this.shifts.set(this.active.id, clamp(x, -cap, cap))
    this.redraw(false)
  }
  focus(i: number) {
    this.finish()
    if (this.index !== i) this.motion.index = 0
    this.index = clamp(i, 0, this.parts.length - 1)
    if (this.tab === 'path' && !canRoute(this.active)) this.tab = 'tracks'
    this.motion.reset()
    this.redraw(false)
  }
  pause() {
    this.playing = false
    this.redraw(false)
  }
  toggle() {
    if (!this.playing && this.time >= this.span) this.time = 0
    this.playing = !this.playing
    this.redraw(false)
  }
  window(seconds: number) {
    this.span = clamp(seconds, 1, 30)
    this.seek(this.time)
  }
  step(n: number) {
    this.seek((this.tick + n) / HZ)
  }
  seek(seconds: number) {
    this.time = clamp(Math.round(seconds * HZ) / HZ, 0, this.span)
    this.pause()
  }
  advance(dt: number) {
    if (!this.playing) return
    this.time = (this.time + Math.min(dt, 0.25) * this.rate) % this.span
    this.last += dt
    if (this.last >= 1 / 25) {
      this.last = 0
      this.redraw(false)
    }
  }
  private restore(page: Page) {
    const difference = gateCode(this.parts) !== gateCode(page.parts)
    this.playing = false
    this.parts = page.parts
    this.driveMap = undefined
    this.motion.reset()
    this.time = Math.min(this.span, page.time)
    this.redraw(difference)
  }
  private get page() {
    return { parts: this.parts, time: this.time }
  }
  private save(page: Page) {
    this.previous = [...this.previous.slice(1 - limit), page]
    this.next = []
  }
  begin() {
    this.before ??= this.page
  }
  finish(cancel = false) {
    const before = this.before
    this.before = undefined
    if (!before || before.parts === this.parts) return
    if (cancel) this.restore(before)
    else this.save(before)
    this.redraw(false)
  }
  back() {
    this.finish()
    const previous = this.previous.pop()
    if (!previous) return
    this.next.push(this.page)
    this.restore(previous)
  }
  forward() {
    this.finish()
    const next = this.next.pop()
    if (!next) return
    this.previous.push(this.page)
    this.restore(next)
  }
  private alter(next: Part[], time = this.time) {
    if (
      next.every(
        (p, i) =>
          (p.speed ?? 0) === (this.parts[i].speed ?? 0) &&
          (p.phase ?? 0) === (this.parts[i].phase ?? 0) &&
          sameRoute(p, this.parts[i]),
      )
    ) {
      if (time !== this.time) this.seek(time)
      return
    }
    if (!this.before) this.save(this.page)
    this.restore({ parts: next, time })
  }
  set(values: { speed?: number; phase?: number }) {
    const p = this.active
    if (p.locked) return
    const next = { ...p, ...values }
    next.speed = clamp(next.speed ?? 0, -240, 240)
    next.phase = clamp(next.phase ?? 0, -360, 360)
    this.alter(this.parts.map((q) => (q === p ? next : q)))
  }
  /** Move the start of the entire scene, leaving inter-part timing intact. */
  origin() {
    if (this.parts.some((p) => p.locked)) return
    this.alter(
      this.parts.map((p) => ({ ...p, phase: normalAngle(phaseAt(p, this.time)) })),
      0,
    )
  }
  choose(id: string) {
    if (this.checked.has(id)) this.checked.delete(id)
    else if (this.original.has(id) && !this.original.get(id)?.locked) this.checked.add(id)
    this.redraw(false)
  }
  /** The highlighted drive is the source. Linked followers use the list
   * order, independent of geometry, layer depth and selection order. */
  copy(delay: number) {
    const { speed = 0, phase = 0 } = this.active
    let n = 0
    this.alter(
      this.parts.map((p) =>
        p.locked || p === this.active || !this.checked.has(p.id)
          ? p
          : { ...p, speed, phase: normalAngle(phase - speed * delay * ++n) },
      ),
    )
  }
  reset() {
    this.alter(Array.from(this.original.values(), drive), 0)
  }
}
