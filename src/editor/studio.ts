import { Vector3 } from 'three'
import {
  contains,
  nearestOnWall,
  normalize,
  patchCorners,
  planeY,
  trackSection,
  type Course,
  type Socket,
} from '../course/geometry'
import {
  clamp,
  distance,
  isTrack,
  normalAngle,
  offset,
  point,
  type Kind,
  type Part,
  type Point,
} from '../course/model'
import { validate, type Issue } from '../course/validate'
import type { World } from '../render/world'
import { MAX_CAMERA_RANGE, baseFov, fitCourse, studioAngle, type CameraState } from '../render/camera'
import { atSurface, Draft } from './draft'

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

export class Studio {
  canvas?: HTMLCanvasElement
  tab: StudioTab = 'parts'
  tool?: Kind
  drawer = true
  pan = false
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
  ) {
    this.fit()
  }
  get issues() {
    if (!this.checks || this.checks.hole !== this.d.hole)
      this.checks = { hole: this.d.hole, issues: validate(this.d.hole, this.d.course) }
    return this.checks.issues
  }
  get small() {
    return innerWidth < 940 || innerHeight < 600
  }
  get rightWidth() {
    return Math.min(293, innerWidth * 0.245)
  }
  get leftWidth() {
    return Math.min(252, innerWidth * 0.224)
  }
  private layout() {
    const short = this.small && innerHeight <= 500 && innerWidth > innerHeight
    const left = this.small ? 0 : this.leftWidth,
      right = short
        ? this.drawer
          ? Math.min(262, innerWidth * 0.37)
          : 60
        : this.small
          ? 0
          : this.rightWidth
    const top = this.small ? 65 : 86
    const bottom = short
      ? 72
      : this.small
        ? this.drawer
          ? Math.min(innerHeight * 0.39, 320) + 68
          : 120
        : 80
    return {
      w: Math.max(150, innerWidth - left - right),
      h: Math.max(170, innerHeight - top - bottom),
      ox: (right - left) / 2 / innerWidth,
      oy: (bottom - top) / 2 / innerHeight,
    }
  }
  view(seconds: number): CameraState {
    const v = this.d.view
    const layout = this.layout()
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
      offsetX: layout.ox,
      offsetY: layout.oy,
    }
  }
  fit() {
    const { w, h } = this.layout()
    this.d.fit(w / h)
    const range = fitCourse(
      this.d.course,
      this.d.view.focus,
      0,
      studioAngle(this.d.view.inspect),
      baseFov(innerWidth, innerHeight),
      innerWidth / innerHeight,
      (w * 0.9) / innerWidth,
      (h * 0.9) / innerHeight,
    )
    this.d.view.distance = clamp(
      Math.max(range, (this.d.view.distance * innerHeight) / h),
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
  activate(tab: StudioTab) {
    this.tab = tab
    this.drawer = true
    this.tool = undefined
    this.invalidate()
  }
  selectTool(kind: Kind) {
    this.tool = this.tool === kind ? undefined : kind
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
      const q = normalize(part)
      const d = dist(this.screen(q), p)
      if (['tee', 'cup', 'rotor', 'gate', 'decor'].includes(q.kind) && d < 20) hit.add(q.id)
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
  private place(kind: Kind, at: XY) {
    const target = this.d.snap ? this.pin(at) : undefined
    const from = this.ground(at, this.d.view.focus.y)
    const p = target ?? this.ground(at, atSurface(this.d.course, from.x, from.z) ?? 0)
    if (this.d.grid && !target) {
      p.x = Math.round(p.x * 10) / 10
      p.z = Math.round(p.z * 10) / 10
    }
    const part = this.d.add(kind, p, target)
    if (part) {
      this.tab = 'properties'
      this.tool = undefined
      this.warning = undefined
    }
    this.invalidate()
  }
  down(e: PointerEvent) {
    if (!this.canvas) return
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    this.canvas.setPointerCapture(e.pointerId)
    const at = { x: e.clientX, y: e.clientY }
    this.fingers.set(e.pointerId, at)
    if (this.fingers.size > 1) {
      this.d.finish(true)
      this.drag = undefined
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
    if (drag.kind === 'add' && this.tool) {
      this.place(this.tool, p)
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
    this.d.finish(true)
    this.drag = undefined
    this.fingers.clear()
    this.invalidate()
  }
  drop(kind: Kind, x: number, y: number) {
    this.place(kind, { x, y })
  }
  draw() {
    const canvas = this.canvas
    if (!canvas) return
    const ratio = Math.min(2, window.devicePixelRatio || 1)
    const size = [
      innerWidth,
      innerHeight,
      ratio,
      this.d.view.distance,
      this.d.view.yaw,
      this.d.view.pitch,
      this.d.view.focus.x,
      this.d.view.focus.z,
      this.d.view.inspect,
      this.drawer,
    ].join('/')
    if (!this.dirty && size === this.previous) return
    this.dirty = false
    this.previous = size
    if (
      canvas.width !== Math.round(innerWidth * ratio) ||
      canvas.height !== Math.round(innerHeight * ratio)
    ) {
      canvas.width = Math.round(innerWidth * ratio)
      canvas.height = Math.round(innerHeight * ratio)
    }
    const ctx = canvas.getContext('2d')!
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, innerWidth, innerHeight)
    const c = this.d.course,
      v = this.d.view
    const line = (a: Point, b: Point, color: string, w = 1) => {
      const p = this.screen(a),
        q = this.screen(b)
      ctx.lineWidth = w
      ctx.strokeStyle = color
      ctx.beginPath()
      ctx.moveTo(p.x, p.y)
      ctx.lineTo(q.x, q.y)
      ctx.stroke()
    }
    if (!v.inspect && this.d.grid) {
      const step = v.distance < 12 ? 0.25 : v.distance < 30 ? 0.5 : v.distance < 50 ? 1 : 2
      const range = Math.min(170, v.distance * Math.max(innerWidth / innerHeight, 1))
      const x = Math.floor(v.focus.x / step) * step,
        z = Math.floor(v.focus.z / step) * step
      for (let i = -Math.ceil(range / step); i <= range / step; i++) {
        const a = x + i * step,
          b = z + i * step
        const hue = (n: number) =>
          n === 0 ? '#64ddd74d' : Number.isInteger(n) ? '#b0e8ff20' : '#b0e8ff0a'
        line(point(a, 0, z - range), point(a, 0, z + range), hue(a))
        line(point(x - range, 0, b), point(x + range, 0, b), hue(b))
      }
    }
    const circle = (p: Point, r: number, fill: string, border = '#082637') => {
      const a = this.screen(p)
      ctx.beginPath()
      ctx.arc(a.x, a.y, r, 0, Math.PI * 2)
      ctx.fillStyle = fill
      ctx.fill()
      ctx.strokeStyle = border
      ctx.lineWidth = 1.6
      ctx.stroke()
    }
    const selected = this.d.selected
    const accent = this.warning ? '#ff785f' : '#ffce67'
    if (selected) this.outline(ctx, c, selected, accent, line)
    for (const p of c.hole.parts) {
      if (p.kind === 'tee') {
        circle(p, 8, '#fff8e4')
        line(p, offset(p, p.yaw, 0.42), '#fff8e4', 2)
      }
      if (p.kind === 'cup') {
        circle(p, 7, '#092336', '#fff8e4')
        const a = this.screen(p)
        ctx.fillStyle = '#ff5948'
        ctx.fillRect(a.x - 1, a.y - 23, 2, 21)
        ctx.beginPath()
        ctx.moveTo(a.x, a.y - 23)
        ctx.lineTo(a.x + 14, a.y - 18)
        ctx.lineTo(a.x, a.y - 13)
        ctx.fill()
      }
      if (p.kind === 'landing' || p.kind === 'ramp') {
        const center = trackSection(p, p.kind === 'ramp' ? 0.68 : 0.33).center
        const a = this.screen(center)
        ctx.save()
        ctx.translate(a.x, a.y)
        ctx.rotate(((p.yaw - v.yaw) * Math.PI) / 180)
        ctx.strokeStyle = '#9dfcf1'
        ctx.lineWidth = 2
        ctx.beginPath()
        if (p.kind === 'ramp') {
          for (let j = 0; j < 2; j++) {
            ctx.moveTo(-7, j * 6)
            ctx.lineTo(0, j * 6 - 4)
            ctx.lineTo(7, j * 6)
          }
        } else {
          ctx.setLineDash([4, 3])
          ctx.arc(0, 0, 13, 0, Math.PI * 2)
        }
        ctx.stroke()
        ctx.restore()
      }
    }
    if (this.d.snap)
      for (const p of c.sockets) {
        const on = !!this.tool && this.cursor && dist(this.cursor, this.screen(p)) < 24
        circle(
          p,
          on ? 9 : p.id === selected?.id ? 6 : 4,
          on ? '#fff' : p.id === selected?.id ? '#ffd381' : '#61ebe2',
        )
        if (on || p.id === selected?.id) line(p, offset(p, p.yaw, 0.34), '#ffdf95', 2)
      }
    if (selected) {
      const p = this.screen(selected)
      ctx.strokeStyle = accent
      ctx.lineWidth = 2.2
      ctx.beginPath()
      ctx.arc(p.x, p.y, 15, 0, Math.PI * 2)
      ctx.stroke()
    }
    if (this.tool && this.cursor) {
      const { x, y } = this.cursor
      ctx.strokeStyle = '#ffffffec'
      ctx.lineWidth = 1.7
      ctx.beginPath()
      ctx.moveTo(x - 9, y)
      ctx.lineTo(x + 9, y)
      ctx.moveTo(x, y - 9)
      ctx.lineTo(x, y + 9)
      ctx.stroke()
    }
  }
  private outline(
    ctx: CanvasRenderingContext2D,
    c: Course,
    p: Part,
    accent: string,
    line: (a: Point, b: Point, color: string, w?: number) => void,
  ) {
    const fill = (points: Point[]) => {
      ctx.fillStyle = accent + '4d'
      ctx.beginPath()
      for (const q of points) {
        const { x, y } = this.screen(q)
        ctx.lineTo(x, y)
      }
      ctx.closePath()
      ctx.fill()
    }
    for (const f of c.faces) if (f.owner.id === p.id && !f.roof) fill([f.a, f.b, f.c])
    if (p.kind === 'water' || p.kind === 'sand') fill(patchCorners(p))
    for (const w of c.walls) if (w.owner.id === p.id) line(w.a, w.b, accent, 3)
    if (!isTrack(p)) {
      const radius =
        p.kind === 'gate' ? (p.width ?? 2) / 2 : p.kind === 'rotor' ? (p.length ?? 2) / 2 : 0.32
      line(offset(p, p.yaw, 0, -radius), offset(p, p.yaw, 0, radius), accent, 2)
    }
  }
}
