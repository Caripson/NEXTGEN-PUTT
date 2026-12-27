import { Vector3 } from 'three'
import {
  contains,
  floorAt,
  nearestOnWall,
  normalize,
  planeY,
  trackSection,
  type Socket,
} from '../course/geometry'
import {
  clamp,
  distance,
  isTrack,
  normalAngle,
  offset,
  point,
  type Part,
  type Point,
} from '../course/model'
import { MAX_PARTS } from '../course/format'
import { isScenery } from '../course/objects'
import { Guides } from './guides'
import { Brush } from './brush'
import { validate, type Issue } from '../course/validate'
import type { World } from '../render/world'
import { MAX_CAMERA_RANGE, baseFov, fitCourse, studioAngle, type CameraState } from '../render/camera'
import { defaultsFor, reach, type Tool, type Shelf } from './palette'
import { isPassage, isMovingTool, insideWedge } from '../course/obstacles'
import { atSurface, Draft, attach, snapped } from './draft'

export type StudioTab = 'parts' | 'properties' | 'conditions' | 'validation' | 'versions'
type XY = { x: number; y: number }
type Drag = {
  at: XY
  origin: Point
  anchor: Point
  kind: 'move' | 'pan' | 'orbit' | 'add' | 'pick'
  id?: string
  motion: boolean
  start: Point
}
const project = new Vector3()
const dist = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y)
function inside(p: Point, q: Part) {
  const c = Math.cos((q.yaw * Math.PI) / 180),
    s = Math.sin((q.yaw * Math.PI) / 180)
  return (
    Math.abs((p.x - q.x) * c + (p.z - q.z) * s) <= q.width! / 2 &&
    Math.abs((p.x - q.x) * s - (p.z - q.z) * c) <= q.length! / 2
  )
}

interface Workspace {
  width: number
  height: number
  left: number
  top: number
  right: number
  bottom: number
}

export class Studio {
  private area?: Workspace
  surface?: SVGSVGElement
  tab: StudioTab = 'parts'
  tool?: Tool
  shelf: Shelf | 'recent' = 'all'
  search = ''
  lastTools: Tool[] = []
  drawer = true
  pan = false
  repeat = false
  planScenery = true
  private brush?: Brush
  warning?: Issue
  private drag?: Drag
  private fingers = new Map<number, XY>()
  private cursor?: XY
  private dirty = true
  private previous = ''
  private checks?: { hole: Draft['hole']; issues: Issue[] }
  constructor(
    public d: Draft,
    private world: World,
    private update: () => void,
  ) {}
  get issues() {
    if (!this.checks || this.checks.hole !== this.d.hole)
      this.checks = { hole: this.d.hole, issues: validate(this.d.hole, this.d.course) }
    return this.checks.issues
  }
  get small() {
    return innerWidth < 940 || innerHeight < 600
  }
  /** Panel positions include the browser's safe area. Recenter on drawer
   * changes but retain the zoom, pan and orbit when returning from play. */
  viewport(area: Workspace) {
    const prev = this.area
    this.area = area
    if (!prev || prev.width !== area.width || prev.height !== area.height) this.fit()
    else if (
      prev.left !== area.left ||
      prev.right !== area.right ||
      prev.top !== area.top ||
      prev.bottom !== area.bottom
    )
      this.invalidate()
  }
  view(seconds: number): CameraState {
    const v = this.d.view
    const a = this.area
    return {
      mode: v.inspect ? 'inspect' : 'edit',
      focus: v.focus,
      zoom: 1,
      yaw: v.yaw,
      pitch: v.pitch,
      seconds,
      locked: false,
      reduced: true,
      range: v.distance,
      offsetX: a ? (a.width - a.left - a.right) / (2 * a.width) : 0,
      offsetY: a ? (a.height - a.top - a.bottom) / (2 * a.height) : 0,
    }
  }
  fit() {
    if (!this.area) return
    const { width, height, left, right, top, bottom } = this.area
    const w = Math.max(50, right - left),
      h = Math.max(50, bottom - top)
    this.d.fit(w / h, this.showScenery)
    const range = fitCourse(
      this.d.course,
      this.d.view.focus,
      0,
      studioAngle(this.d.view.inspect),
      baseFov(width, height),
      width / height,
      (w * 0.9) / width,
      (h * 0.9) / height,
      this.showScenery,
    )
    this.d.view.distance = clamp(
      Math.max(range, (this.d.view.distance * height) / h),
      3,
      MAX_CAMERA_RANGE,
    )
    this.d.view.yaw = 0
    this.d.view.pitch = 0
    this.invalidate()
  }
  invalidate() {
    this.dirty = true
    this.update()
  }
  zoom(factor: number) {
    this.d.view.distance = clamp(this.d.view.distance * factor, 2, MAX_CAMERA_RANGE)
    this.invalidate()
  }
  inspect() {
    this.d.view.inspect = !this.d.view.inspect
    this.d.view.yaw = this.d.view.inspect ? -22 : 0
    this.d.view.pitch = 0
    this.pan = false
    this.invalidate()
  }
  get showScenery() {
    return this.planScenery || this.d.view.inspect
  }
  toggleScenery() {
    this.planScenery = !this.planScenery
    if (!this.showScenery) {
      if (this.tool && isScenery(this.tool)) this.tool = undefined
      if (this.d.selected?.kind === 'decor') this.d.select()
    }
    this.invalidate()
  }
  activate(tab: StudioTab) {
    this.tab = tab
    this.drawer = true
    this.tool = undefined
    this.invalidate()
  }
  selectTool(kind: Tool) {
    this.tool = this.tool === kind ? undefined : kind
    this.repeat = false
    if (this.tool && isScenery(kind)) this.planScenery = true
    this.pan = false
    this.warning = undefined
    if (this.small && this.tool) this.drawer = false
    this.invalidate()
  }
  selectIssue(issue: Issue) {
    this.warning = issue
    if (issue.id) {
      this.d.select(issue.id)
      const p = this.d.selected
      if (p) {
        const center = isTrack(p) && p.kind !== 'green' ? trackSection(p, 0.5).center : p
        this.d.view.focus = point(center.x, center.y, center.z)
        this.d.view.distance = Math.min(this.d.view.distance, Math.max(8, ((p.length ?? 4) + 2) * 1.8))
      }
    }
    if (this.small) this.drawer = false
    this.invalidate()
  }
  private screen(p: Point) {
    const v = project.set(p.x, p.y, p.z).project(this.world.camera)
    return { x: ((1 + v.x) * innerWidth) / 2, y: ((1 - v.y) * innerHeight) / 2 }
  }
  private ground(p: XY, y = 0) {
    const v = this.world.rig.ground(p.x, p.y, innerWidth, innerHeight, y)
    return v ? point(v.x, v.y, v.z) : point(0, y, 0)
  }
  private pin(p: XY) {
    let target: Socket | undefined,
      near = 24
    for (const s of this.d.course.sockets) {
      const d = dist(this.screen(s), p)
      if (d < near) {
        target = s
        near = d
      }
    }
    return target
  }
  private pick(p: XY) {
    const c = this.d.course
    const hit = new Set<string>()
    for (const part of [...c.hole.parts].reverse()) {
      if (part.kind === 'decor' && !this.showScenery) continue
      const q = normalize(part)
      const d = dist(this.screen(q), p)
      if (!isTrack(q) && d < 20) hit.add(q.id)
      if (q.kind === 'decor') {
        // Three slices keep tall trees and towers selectable in oblique view.
        const h = q.height ?? 2
        for (const y of [0, 0.45, 0.82])
          if (distance(this.ground(p, q.y + h * y), q) < reach(q) * (y === 0 ? 0.85 : 0.75))
            hit.add(q.id)
      } else if (q.kind === 'wedge' && insideWedge(q, this.ground(p, q.y + q.height!))) hit.add(q.id)
      else if (
        isPassage(q.kind) &&
        inside(this.ground(p, q.y + (this.d.view.inspect ? q.height! : 0)), q)
      )
        hit.add(q.id)
      else if (isMovingTool(q.kind) && distance(this.ground(p, q.y), q) < reach(q)) hit.add(q.id)
      if ((q.kind === 'sand' || q.kind === 'water') && inside(this.ground(p, q.y), q)) hit.add(q.id)
    }
    for (const w of c.walls) {
      if (isTrack(w.owner)) continue
      const at = this.ground(p, w.a.y + w.height * 0.5)
      const q = nearestOnWall(w, at.x, at.z)
      if (distance(at, q) < w.radius + 0.026 * this.d.view.distance) hit.add(w.owner.id)
    }
    const surfaces: { id: string; height: number }[] = []
    for (const f of c.faces) {
      if (f.roof) continue
      let q = this.ground(p, f.a.y)
      if (f.dx || f.dz) q = this.ground(p, planeY(f, q.x, q.z))
      if (contains(f, q.x, q.z)) surfaces.push({ id: f.owner.id, height: q.y })
    }
    for (const { id } of surfaces.sort((a, b) => b.height - a.height)) hit.add(id)
    return [...hit]
  }
  private preview(tool: Tool, at: XY) {
    const c = this.d.course
    const base = defaultsFor(tool)
    const target = this.d.snap && isTrack(base) ? this.pin(at) : undefined
    const from = this.ground(at, this.d.view.focus.y)
    const p = target ?? this.ground(at, atSurface(c, from.x, from.z) ?? base.y)
    if (this.d.grid && !target) {
      p.x = Math.round(p.x * 10) / 10
      p.z = Math.round(p.z * 10) / 10
    }
    const raw = { ...base, x: p.x, y: p.y, z: p.z }
    if (target) return attach(raw, target)
    if (isTrack(base)) return this.d.snap ? snapped(raw, c) : raw
    const face = floorAt(c, p.x, p.z)
    if (
      face &&
      this.d.snap &&
      (isPassage(base.kind) || isMovingTool(base.kind) || base.kind === 'wedge')
    ) {
      const strip = c.strips.find((s) => s.owner.id === face.owner.id)
      if (strip)
        raw.yaw = normalAngle(
          strip.sections.reduce((q, next) =>
            distance(q.center, p) < distance(next.center, p) ? q : next,
          ).yaw,
        )
    }
    return raw
  }
  private place(tool: Tool, at: XY) {
    const p = this.preview(tool, at)
    const props: Partial<Part> = { yaw: p.yaw }
    if (p.decor) {
      props.decor = p.decor
      props.height = p.height
      props.mount = p.mount
    }
    if (p.speed !== undefined) props.speed = p.speed
    if (isScenery(tool)) this.planScenery = true
    const part = this.brush
      ? this.d.scatter(this.brush.stamps)
      : this.d.add(p.kind, p, undefined, props)
    this.brush = undefined
    if (part) {
      this.lastTools = [tool, ...this.lastTools.filter((v) => v !== tool)].slice(0, 6)
      this.tab = 'properties'
      if (!this.repeat || !isScenery(tool) || this.d.hole.parts.length >= MAX_PARTS)
        this.tool = undefined
      this.warning = undefined
    }
    this.invalidate()
  }
  down(e: PointerEvent) {
    if (!this.surface) return
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    this.surface.setPointerCapture(e.pointerId)
    const at = { x: e.clientX, y: e.clientY }
    this.fingers.set(e.pointerId, at)
    if (this.fingers.size > 1) {
      this.d.finish(true)
      this.drag = undefined
      this.brush = undefined
      this.invalidate()
      return
    }
    const hits = this.pick(at)
    const id = hits[0],
      selected = this.d.selected
    const moving = !this.tool && !this.pan && e.button === 0 && !e.shiftKey && id && id === selected?.id
    const v = this.d.view
    const type = this.tool
      ? 'add'
      : moving
        ? 'move'
        : this.pan || e.button === 1
          ? 'pan'
          : e.button === 2 || e.shiftKey || v.inspect
            ? 'orbit'
            : id
              ? 'pick'
              : 'pan'
    if (type === 'move') this.d.begin()
    this.brush = undefined
    if (type === 'add' && this.repeat && this.tool && isScenery(this.tool)) {
      this.brush = new Brush(
        this.tool,
        this.preview(this.tool, at),
        MAX_PARTS - this.d.hole.parts.length,
        this.d.hole.revision,
      )
      this.cursor = at
      this.dirty = true
    }
    this.drag = {
      at,
      origin: this.ground(at, moving ? selected!.y : v.focus.y),
      start: { ...v.focus },
      anchor: moving ? { ...selected! } : point(v.yaw, v.pitch, 0),
      kind: type,
      id,
      motion: false,
    }
  }
  move(e: PointerEvent) {
    const to = { x: e.clientX, y: e.clientY }
    this.cursor = to
    if (!this.fingers.has(e.pointerId)) {
      if (this.tool) this.dirty = true
      return
    }
    const a = this.fingers.get(e.pointerId)!
    const other = [...this.fingers.entries()].find(([id]) => id !== e.pointerId)?.[1]
    this.fingers.set(e.pointerId, to)
    const drag = this.drag,
      v = this.d.view
    if (other) {
      const d = dist(a, other),
        n = dist(to, other)
      if (n > 12 && d > 12) this.zoom(d / n)
      const a0 = this.ground(a, v.focus.y),
        a1 = this.ground(to, v.focus.y)
      v.focus = point(v.focus.x + (a0.x - a1.x) * 0.5, v.focus.y, v.focus.z + (a0.z - a1.z) * 0.5)
      this.invalidate()
      return
    }
    if (!drag || (!drag.motion && dist(drag.at, to) < 4)) return
    drag.motion = true
    const next = this.ground(to, drag.origin.y)
    switch (drag.kind) {
      case 'add':
        if (this.brush && this.tool) this.brush.extend(this.preview(this.tool, to))
        break
      case 'move':
        this.d.move(drag.anchor.x + next.x - drag.origin.x, drag.anchor.z + next.z - drag.origin.z)
        this.dirty = true
        break
      case 'orbit':
        v.yaw = normalAngle(drag.anchor.x + (drag.at.x - to.x) * 0.32)
        v.pitch = clamp(drag.anchor.y + (to.y - drag.at.y) * 0.005, -0.59, 0.66)
        break
      case 'pan':
      case 'pick': {
        const prev = this.ground(a, drag.origin.y)
        v.focus = point(
          clamp(v.focus.x + prev.x - next.x, -107, 107),
          v.focus.y,
          clamp(v.focus.z + prev.z - next.z, -107, 107),
        )
        break
      }
    }
    this.invalidate()
  }
  up(e: PointerEvent) {
    this.fingers.delete(e.pointerId)
    const drag = this.drag
    if (!drag) return
    this.drag = undefined
    if (drag.kind === 'move') this.d.finish()
    const p = { x: e.clientX, y: e.clientY }
    if (drag.kind === 'add') {
      if (this.tool) {
        this.brush?.extend(this.preview(this.tool, p))
        this.place(this.tool, p)
        if (e.pointerType === 'touch') this.cursor = undefined
      } else this.brush = undefined
      return
    }
    if (!drag.motion && e.button === 0 && !this.pan) {
      const hits = this.pick(p)
      const prev = hits.indexOf(this.d.selected?.id ?? '')
      const id = hits[(prev + 1) % hits.length]
      this.warning = undefined
      this.d.select(id)
      if (id) {
        this.tab = 'properties'
        if (this.small) this.drawer = false
      } else this.tab = 'parts'
    }
    this.invalidate()
  }
  cancel() {
    this.brush = undefined
    this.cursor = undefined
    this.d.finish(true)
    this.drag = undefined
    this.fingers.clear()
    this.invalidate()
  }
  drop(kind: Tool, x: number, y: number) {
    this.place(kind, { x, y })
  }
  draw() {
    const root = this.surface
    if (!root) return
    const v = this.d.view
    const size = [
      innerWidth,
      innerHeight,
      v.distance,
      v.yaw,
      v.pitch,
      v.focus.x,
      v.focus.z,
      v.inspect,
      this.drawer,
    ].join('/')
    if (!this.dirty && size === this.previous) return
    this.dirty = false
    this.previous = size
    const c = this.d.course
    const guides = new Guides((p) => this.screen(p))
    const selected =
      !this.showScenery && this.d.selected?.kind === 'decor' ? undefined : this.d.selected
    const accent = this.warning ? '#ff785f' : '#ffce67'
    if (selected) guides.outline(c, selected, accent)
    guides.layer()
    for (const p of c.hole.parts) guides.mark(p, v.yaw)
    guides.layer()
    if (this.d.snap) {
      const joining = this.tool && isTrack(defaultsFor(this.tool)) && this.cursor
      for (const p of c.sockets) {
        const on = joining && dist(joining, this.screen(p)) < 24
        guides.circle(
          p,
          on ? 9 : p.id === selected?.id ? 6 : 4,
          on ? '#fff' : p.id === selected?.id ? '#ffd381' : '#61ebe2',
        )
        if (on || p.id === selected?.id) guides.line(p, offset(p, p.yaw, 0.34), '#ffdf95', 2)
      }
    }
    if (selected) guides.circle(selected, 15, 'none', accent, 2.2)
    if (this.tool && this.cursor) {
      if (this.brush) {
        for (const piece of this.brush.stamps) {
          guides.outline(c, piece, '#86fff3')
          guides.circle(piece, 4, '#aaffef')
        }
      } else guides.outline(c, this.preview(this.tool, this.cursor), '#86fff3')
      guides.cursor(this.cursor)
    }
    guides.write(root)
  }
}
