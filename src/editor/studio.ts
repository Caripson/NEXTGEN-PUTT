/** NEXTGEN PUTT · Course Studio · Created by Johan Caripson · GPL-3.0-only */
import { Vector3 } from 'three'
import { ToolShelf } from '../storage/toolShelf'
export { ToolShelf }
import {
  WATER,
  compile,
  contains,
  floorAt,
  nearestOnWall,
  normalize,
  planeY,
  trackSection,
  type Socket,
  type Course,
} from '../course/geometry'
import {
  clamp,
  distance,
  isTrack,
  isBackdrop,
  normalAngle,
  offset,
  point,
  type Part,
  type Point,
} from '../course/model'
import { inPatch, isShape } from '../course/contour'
import { MAX_PARTS } from '../course/format'
import { plantingHeight, followSoil } from './planting'
import { isScenery, objectTints } from '../course/objects'
import { dimensions, Reshape, isDimension, type Dimension } from './reshape'
import { adjustable, dragEdge, hitEdge, projectEdges, type EdgeHandle } from './edges'
import { train } from '../course/beam'
import { gauge, beamGauge, dimensionDrag } from './measure'
import { PlanLayers } from './layers'
import { Guides } from './guides'
import { middle, pivot } from './selection'
import { placeSet, type Assembly } from './sets'
import { animalPath, animalPose, animalRadius, canRoute, hover, isAnimal } from '../course/fauna'
import { Timing } from './timing'
import { Lab, type LabSettings } from './lab'
import { Sculpt, SculptGesture } from './sculpt'
import { Landscape } from './landscape'
import { SkyStudio } from './sky'
import { Survey, surfacePoint, type Marker } from './survey'
import { lessonPath, prompts, stations, surround, tryObstacle, type Fixture } from './lesson'
import { compose, type Composition } from '../render/composition'
import { Sketch } from './sketch'
import { readPath, inPath, type PathSource } from './recover'
import { swatches } from '../course/finishes'
import { isPatch } from '../course/contour'
import { Brush } from './brush'
import { validate, type Issue } from '../course/validate'
import type { World } from '../render/world'
import {
  MAX_CAMERA_RANGE,
  baseFov,
  fitCourse,
  fitPoints,
  studioAngle,
  type CameraState,
} from '../render/camera'
import { defaultsFor, reach, clearanceAboveGround, type Tool, type Shelf } from './palette'
import { isPassage, isMovingTool, insideWedge } from '../course/obstacles'
import type { Preview } from '../render/placement'
import { atSurface, Draft, attach, snapped, uniqueMarker } from './draft'

export type StudioTab = 'layers' | 'parts' | 'properties' | 'conditions' | 'validation' | 'versions'
type XY = { x: number; y: number }
type Drag = {
  at: XY
  origin: Point
  anchor: Point
  kind:
    | 'move'
    | 'pan'
    | 'orbit'
    | 'add'
    | 'pick'
    | 'draw'
    | 'pin'
    | 'marquee'
    | 'stamp'
    | 'measure'
    | 'route'
    | 'look'
    | 'aim'
    | 'lamp'
    | 'handle'
    | 'sculpt'
    | 'paint'
  gauge?: ReturnType<typeof gauge>
  edge?: EdgeHandle
  joined?: boolean
  sculpt?: SculptGesture
  plan?: Reshape
  id?: string
  motion: boolean
  start: Point
}
const project = new Vector3()
const dist = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y)
function inside(p: Point, q: Part) {
  if (q.outline) return inPatch(q, p.x, p.z)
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
  private refit = false
  private shaping?: { id: string; key: Dimension }
  private connection?: Reshape
  private edgeHover?: string
  link = true
  blocked = false
  get shapeKey() {
    const p = this.d.selected
    if (!p || p.locked || this.d.multiple || this.shaping?.id !== p.id) return
    const keys = dimensions(p)
    return keys.includes(this.shaping.key) ? this.shaping.key : keys[0]
  }
  get plan() {
    if (!this.shapeKey) return
    return this.joins
  }
  get joins() {
    if (this.drag?.plan) return this.drag.plan
    const p = this.d.selected
    if (!p || this.d.multiple || p.locked) return
    if (this.connection?.course !== this.d.course || this.connection.source !== p)
      this.connection = new Reshape(this.d.course, p)
    return this.connection
  }
  toggleShape() {
    if (this.shapeKey) {
      this.cancel()
      this.clearTool()
      return
    }
    const p = this.d.selected
    if (!p || this.d.multiple) return
    if (p.locked) return this.d.onLocked(p)
    this.cancel()
    this.clearTool()
    this.focus(p.id)
    this.shaping = { key: dimensions(p)[0], id: p.id }
    this.tab = 'properties'
    this.invalidate()
  }
  selectDimension(key: Dimension) {
    if (!this.shaping) return
    const changed = this.shaping.key !== key
    this.blocked = false
    this.shaping.key = key
    if (changed) this.refreshHandle()
    this.invalidate()
  }
  /** A change of projection and a change of axis can both precede the
   * next WebGL frame. Project the gizmo with the requested camera now.
   * Otherwise the first 3D frame moves it out from under the pointer. */
  private refreshHandle() {
    const selected = this.d.selected
    if (!this.area || !this.surface || (!this.shapeKey && (!selected || !adjustable(selected)))) return
    this.world.rig.update(this.d.course, this.view(0), 0, innerWidth, innerHeight)
    this.dirty = true
    this.draw()
  }
  adjust(key: keyof Part, value: number) {
    const plan = this.plan
    if (!plan || !isDimension(key)) {
      this.d.edit({ [key]: value })
      return
    }
    this.selectDimension(key)
    const parts = plan.change(key, value, this.link)
    this.blocked = !parts || !this.d.reshape(parts)
    this.invalidate()
  }
  get targeting() {
    return this.drag?.kind === 'lamp' ? this.d.selected : undefined
  }
  private light() {
    const p = this.d.selected
    if (
      !this.area ||
      !this.showScenery ||
      this.tool ||
      this.d.multiple ||
      p?.decor !== 'spotlight' ||
      this.shapeKey ||
      p.locked
    )
      return
    return beamGauge(p, (q) => this.screen(q), this.area)
  }
  private handles() {
    const p = this.d.selected
    if (
      !this.area ||
      !p ||
      this.d.multiple ||
      this.shapeKey ||
      this.pan ||
      this.tool ||
      this.transfer ||
      this.assembly ||
      this.marquee ||
      this.survey ||
      this.timing ||
      this.sketch ||
      this.sculpt ||
      this.landscape ||
      this.lab ||
      this.lesson ||
      this.fingers.size > 1 ||
      (this.drag && !this.drag.edge)
    )
      return []
    return projectEdges(p, (q) => this.screen(q), this.area, this.drag?.edge?.name)
  }
  private hoverEdge(edge?: EdgeHandle) {
    if (this.surface) this.surface.style.cursor = edge?.cursor ?? ''
    if (this.edgeHover !== edge?.name) {
      this.edgeHover = edge?.name
      this.dirty = true
      this.draw()
    }
  }
  private resizeEdge(drag: Drag, at: XY, fine: boolean) {
    const { edge, plan } = drag
    if (!edge || !plan) return
    const to = this.ground(at, drag.origin.y)
    const result = dragEdge(
      plan.source,
      edge,
      drag.origin,
      to,
      this.d.grid,
      fine,
      this.d.snap ? plan.course : undefined,
      this.link && plan.available ? plan.attached : undefined,
    )
    drag.joined = result.joined
    const changed = plan.change(edge.key, result.value, this.link, edge.side)
    this.blocked = !changed || !this.d.reshape(changed)
    this.invalidate()
  }
  private gauge() {
    if (!this.shapeKey || !this.area) return
    return gauge(this.d.selected!, this.shapeKey, (p) => this.screen(p), this.area)
  }
  surface?: SVGSVGElement
  tab: StudioTab = 'parts'
  tool?: Tool
  marquee = false
  layerShelf: Shelf = 'all'
  layerSearch = ''
  layerNameOpen = false
  readonly visibility = new PlanLayers()
  get cutaway() {
    if (
      !this.visibility.size ||
      this.d.view.inspect ||
      this.sketch ||
      this.landscape ||
      this.sculpt ||
      this.timing ||
      this.lab ||
      this.survey
    )
      return
    return this.visibility.filter(this.d.course)
  }
  get visible() {
    return this.cutaway?.visible ?? this.d.course
  }
  toggleLayer(name?: string) {
    this.cancel()
    this.clearTool()
    if (name) {
      this.visibility.toggle(name)
      if (this.visibility.hidden(name))
        this.d.selectMany(this.d.group.filter((p) => p.layer !== name).map((p) => p.id))
    } else this.visibility.clear()
    this.invalidate()
  }
  setsOpen = false
  assembly?: Assembly
  stampYaw = 0
  placementError = false
  private pendingDraw = false
  shelf: Shelf | 'recent' | 'pins' = 'all'
  search = ''
  get lastTools() {
    return this.rack.recent
  }
  togglePin(tool: Tool) {
    this.rack.toggle(tool)
    if (this.shelf === 'pins' && !this.rack.pins.length) this.shelf = 'all'
    this.invalidate()
  }
  drawer = true
  pan = false
  repeat = false
  planScenery = true
  paintOrbit = false
  landscape?: Landscape
  sculpt?: Sculpt
  private previewCourse?: Course
  lesson?: 'draw' | 'paint' | 'review'
  private composition?: Composition
  fixture?: Part
  sketch?: Sketch
  private routeSource?: { model: Course; route?: PathSource }
  get pathSource() {
    const model = this.d.course
    if (this.routeSource?.model !== model) this.routeSource = { model, route: readPath(model.hole) }
    return this.routeSource.route
  }
  get omitted() {
    if (!this.d.view.inspect && this.sketch?.rework)
      return this.sketch.revision?.omitted ?? this.sketch.rework.mask
    return this.cutaway?.ids
  }
  survey?: Survey
  timing?: Timing
  lab?: Lab
  trials: LabSettings = { seed: 2026 }
  private previousView?: { drawer: boolean; view: Draft['view']; pan: boolean }
  private brush?: Brush
  warning?: Issue
  private drag?: Drag
  private fingers = new Map<number, XY>()
  private cursor?: XY
  private transfer?: Tool
  private redraw = false
  get needsFrame() {
    return this.redraw
  }
  private get placementCursor() {
    if (this.cursor) return this.cursor
    // Touch has no hover phase. Show where a part would land, at the
    // centre of the unobstructed view, as soon as the drawer closes.
    if (!this.area || this.transfer || this.repeat || !(this.tool || this.assembly) || this.pan) return
    const a = this.area
    return { x: (a.left + a.right) * 0.5, y: (a.top + a.bottom) * 0.5 }
  }
  /** Use the same screen-space placement, snapping and undo path as a tap.
   * N cycles distinct visible connections, including those on elevated decks. */
  placementKey(code: string, shift: boolean) {
    const a = this.area
    if (
      !a ||
      this.drag ||
      this.transfer ||
      this.fingers.size ||
      this.pan ||
      !(this.tool || this.assembly)
    )
      return false
    const center = { x: (a.left + a.right) / 2, y: (a.top + a.bottom) / 2 }
    const p = this.cursor ?? center
    if (code === 'Enter' || code === 'NumpadEnter') {
      if (this.tool) this.place(this.tool, p)
      else this.stamp(p)
      return true
    }
    if (code === 'Home') this.cursor = center
    else if (code === 'KeyN') {
      const points: XY[] = []
      for (const socket of this.visible.sockets) {
        const q = this.screen(socket)
        if (q.x < a.left || q.x > a.right || q.y < a.top || q.y > a.bottom) continue
        if (!points.some((v) => dist(v, q) < 1)) points.push(q)
      }
      if (!points.length) return false
      const i = points.findIndex((q) => dist(p, q) < 1)
      this.cursor =
        points[
          (i < 0 ? (shift ? points.length - 1 : 0) : i + points.length + (shift ? -1 : 1)) %
            points.length
        ]
    } else if (code.startsWith('Arrow')) {
      const step = shift ? 1 : 12
      const dx = code === 'ArrowLeft' ? -step : code === 'ArrowRight' ? step : 0
      const dy = code === 'ArrowUp' ? -step : code === 'ArrowDown' ? step : 0
      this.cursor = {
        x: clamp(p.x + dx, Math.min(center.x, a.left + 5), Math.max(center.x, a.right - 5)),
        y: clamp(p.y + dy, Math.min(center.y, a.top + 5), Math.max(center.y, a.bottom - 5)),
      }
    } else return false
    this.surface?.focus({ preventScroll: true })
    this.placementError = false
    this.redraw = this.dirty = true
    return true
  }
  // Called after the editor camera has settled, before drawing. Only a
  // final pointer release or an explicit Enter creates an undo item.
  forecast = (): Preview | undefined => {
    this.redraw = false
    const { drag, d } = this
    const cursor = this.placementCursor
    if (this.sketch) {
      if (!d.view.inspect && !this.sketch.redraw && !this.sketch.plan.problem)
        return { pieces: this.sketch.revision?.moving ?? this.sketch.plan.pieces }
      return
    }
    if (this.fingers.size > 1 || this.pan) return
    if (drag?.motion && (drag.kind === 'move' || drag.kind === 'handle')) {
      const ids = drag.kind === 'handle' && this.link ? drag.plan?.attached : undefined
      const pieces = ids?.size
        ? d.hole.parts.filter((p) => ids.has(p.id) || d.selected?.id === p.id)
        : d.group
      return { pieces, move: true }
    }
    if (!cursor || this.timing || this.survey || this.sculpt || this.lab || this.landscape) return
    if (this.assembly && !this.transfer)
      return {
        pieces: this.blueprint(this.assembly, cursor).filter(
          (p) => !uniqueMarker(p.kind) || !d.hole.parts.some((other) => other.kind === p.kind),
        ),
      }
    const tool = this.transfer ?? this.tool
    if (!tool) return
    const p = this.preview(tool, cursor)
    if (
      p.kind === 'tee' &&
      !d.hole.parts.some((q) => q.kind === 'tee') &&
      !floorAt(d.course, p.x, p.z)
    ) {
      const at = offset(p, p.yaw, -1)
      return {
        pieces: [{ ...defaultsFor('straight'), ...at, yaw: p.yaw, walls: 7, id: 'tee-base' }, p],
      }
    }
    return { pieces: [p] }
  }
  dragTool(tool?: Tool) {
    this.transfer = tool
    if (!tool) this.leave()
  }
  over(p: XY) {
    if (!this.transfer) return
    this.cursor = p
    this.redraw = this.dirty = true
  }
  leave() {
    if (!this.fingers.size) this.hoverEdge()
    if (!this.cursor || this.fingers.size) return
    this.cursor = undefined
    this.redraw = this.dirty = true
  }
  private dirty = true
  private previous = ''
  private checks?: { hole: Draft['hole']; issues: Issue[] }
  constructor(
    public d: Draft,
    private world: World,
    private update: () => void,
    readonly rack = new ToolShelf(),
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
    if (this.drag?.edge && prev && (prev.width !== area.width || prev.height !== area.height))
      this.cancel()
    if (this.refit || !prev || prev.width !== area.width || prev.height !== area.height) {
      this.refit = false
      if (this.timing?.tab === 'path') this.frameMotion()
      else this.fit()
    } else if (
      prev.left !== area.left ||
      prev.right !== area.right ||
      prev.top !== area.top ||
      prev.bottom !== area.bottom
    ) {
      if (this.sketch?.data.ink && this.small) this.fit()
      else this.invalidate()
    } else return
    // CSS can switch from a side panel to a bottom drawer in one frame.
    // Replace both the visible grips and their hit tests for that layout.
    this.refreshHandle()
  }
  view(seconds: number, photo = false): CameraState {
    const s = this.survey
    if (s?.inView)
      return {
        mode: 'shot',
        focus: s.eye,
        yaw: s.heading,
        pitch:
          s.pitch - (innerHeight > innerWidth ? 0.058 : 0.167 * clamp((590 - innerHeight) / 222, 0, 1)),
        zoom: s.zoom,
        seconds,
        offsetY:
          innerHeight > innerWidth
            ? clamp(0.138 - 70 / innerHeight, 0.012, 0.1)
            : innerHeight < 480
              ? 0.12
              : 0.065,
        ...((!photo && s.sky?.framing) || {}),
        locked: false,
        reduced: true,
      }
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
      offsetX: a ? (a.width - a.left - a.right) / (2 * a.width) + (this.composition?.x ?? 0) : 0,
      offsetY: a ? (a.height - a.top - a.bottom) / (2 * a.height) + (this.composition?.y ?? 0) : 0,
    }
  }
  fit() {
    if (!this.area) return
    const { width, height, left, right, top, bottom } = this.area
    const w = Math.max(50, right - left),
      h = Math.max(50, bottom - top)
    const extra =
      this.lesson === 'draw' && (this.sketch?.data.pins.length ?? 0) < 3
        ? prompts
        : this.sketch?.plan.pieces
    const c = this.sketch?.rework
      ? this.sketch.preview
      : extra?.length
        ? compile({ ...this.d.hole, parts: [...this.d.hole.parts, ...extra] })
        : (this.previewCourse ?? this.visible)
    this.d.fit(w / h, this.showScenery, c)
    if (this.lesson === 'review') {
      const v = this.d.view
      v.pitch = -0.22
      this.composition = compose(
        c,
        v.focus,
        studioAngle(true, v.pitch),
        baseFov(width, height),
        { width, height },
        { width: w, height: h },
        w / h > 1.3 ? 46 : -23,
        true,
      )
      v.yaw = this.composition.angle
      v.distance = this.composition.distance
      this.invalidate()
      return
    }
    const range = fitCourse(
      c,
      this.d.view.focus,
      0,
      studioAngle(this.d.view.inspect),
      baseFov(width, height),
      width / height,
      // The overlays stay the same size in CSS pixels as the course
      // shrinks. Keep 23 px for the SVG flag on short landscape screens.
      Math.min(w * 0.9, Math.max(w * 0.6, w - 40)) / width,
      Math.min(h * 0.9, Math.max(h * 0.58, h - 52)) / height,
      this.showScenery,
    )
    this.d.view.distance = clamp(
      Math.max(range, ((this.d.view.distance * height) / h) * (c.faces.length ? 0.8 : 1)),
      3,
      MAX_CAMERA_RANGE,
    )
    this.d.view.yaw = 0
    this.d.view.pitch = 0
    this.invalidate()
  }
  invalidate() {
    if (this.visibility.size && !this.d.view.inspect) this.visibility.reveal(this.d.group)
    this.dirty = true
    this.update()
  }
  zoom(factor: number) {
    if (this.drag?.edge) return
    if (this.survey?.inView) {
      this.survey.zoom = clamp(this.survey.zoom / factor, 0.42, 2.4)
      this.invalidate()
      return
    }
    this.d.view.distance = clamp(this.d.view.distance * factor, 2, MAX_CAMERA_RANGE)
    this.invalidate()
  }
  inspect() {
    this.d.view.inspect = !this.d.view.inspect
    if (this.landscape) this.paintOrbit = this.d.view.inspect
    this.d.view.yaw = this.d.view.inspect ? -22 : 0
    this.d.view.pitch = 0
    this.pan = false
    if (this.sketch) this.refreshPath()
    this.refreshHandle()
    if (this.timing?.tab === 'path') this.frameMotion()
    this.invalidate()
  }
  get showScenery() {
    if (this.survey) return this.survey.inView || this.d.view.inspect
    return !!this.timing?.scenic || !!this.landscape || this.planScenery || this.d.view.inspect
  }
  toggleScenery() {
    this.planScenery = !this.planScenery
    if (!this.showScenery) {
      if (this.tool && (isScenery(this.tool) || this.tool === 'island')) this.tool = undefined
      if (this.assembly) this.assembly = undefined
      if (this.d.group.some((p) => isBackdrop(p)))
        this.d.selectMany(this.d.group.filter((p) => !isBackdrop(p)).map((p) => p.id))
    }
    this.invalidate()
  }
  clearTool() {
    this.layerNameOpen = false
    this.shaping = undefined
    this.hoverEdge()
    this.connection = undefined
    this.blocked = false
    this.tool = undefined
    this.assembly = undefined
    this.placementError = false
    this.stampYaw = 0
    this.marquee = false
    this.cursor = undefined
    this.pan = false
    this.warning = undefined
    this.invalidate()
  }
  multi(on = !this.marquee) {
    this.clearTool()
    this.marquee = on
    if (on && this.small) this.drawer = false
    if (!on && this.d.ids.length) this.tab = 'properties'
    this.invalidate()
  }
  focus(id: string) {
    const p = this.d.hole.parts.find((v) => v.id === id)
    if (!p) return
    if (isBackdrop(p)) this.planScenery = true
    this.visibility.reveal([p])
    this.d.select(id)
    this.d.view.focus = middle(p)
    this.d.view.distance = clamp(
      Math.max(8, ((p.length ?? p.height ?? 3) + 2) * 1.6),
      4,
      this.d.view.distance,
    )
    if (this.small) this.drawer = false
    this.invalidate()
  }
  nameLayer() {
    if (!this.d.selected) return
    this.activate('properties')
    this.layerNameOpen = true
    this.invalidate()
  }
  selectLayer(parts: Part[], focus = false) {
    if (!parts.length) return
    this.clearTool()
    if (parts.some(isBackdrop)) this.planScenery = true
    this.visibility.reveal(parts)
    this.d.selectMany(parts.map((p) => p.id))
    this.tab = 'properties'
    this.drawer = !focus || !this.small
    if (focus) {
      const o = pivot(parts),
        v = this.d.view
      let radius = 1.31
      for (const p of parts) {
        const full = normalize(p)
        const height = full.height ?? 0
        radius = Math.max(
          radius,
          distance(middle(p), o) +
            Math.abs(p.y - o.y) +
            Math.max(reach(full), Math.hypot(full.width ?? 0, full.length ?? 0) * 0.51, height),
        )
      }
      const a = this.area
      const fit = a ? Math.min(a.right - a.left, a.bottom - a.top) / a.height : 1
      v.focus = o
      v.distance = clamp((2.48 * radius) / Math.max(0.19, fit), 3, MAX_CAMERA_RANGE)
    }
    this.invalidate()
  }
  chooseSet(group: Assembly) {
    this.clearTool()
    this.setsOpen = false
    this.assembly = group
    this.stampYaw = 0
    if (group.parts.some((p) => isBackdrop(p))) this.planScenery = true
    if (this.small) this.drawer = false
    this.invalidate()
  }
  turnSet(degrees: number) {
    this.stampYaw = normalAngle(this.stampYaw + degrees)
    this.invalidate()
  }
  private blueprint(assembly: Assembly, at: XY) {
    const c = this.visible
    const base = this.ground(at, this.d.view.focus.y)
    const p = this.ground(at, atSurface(c, base.x, base.z) ?? 0)
    if (this.d.grid) {
      p.x = Math.round(p.x * 10) / 10
      p.z = Math.round(p.z * 10) / 10
    }
    const face = this.d.snap ? floorAt(c, p.x, p.z) : undefined
    let yaw = this.stampYaw
    if (face) {
      const strip = c.strips.find((v) => v.owner.id === face.owner.id)
      if (strip) {
        const section = strip.sections.reduce((q, next) =>
          distance(q.center, p) < distance(next.center, p) ? q : next,
        )
        yaw += section.yaw
        const heading = (section.yaw * Math.PI) / 180
        const side =
          (p.x - section.center.x) * Math.cos(heading) + (p.z - section.center.z) * Math.sin(heading)
        if (Math.abs(side) < 0.32) {
          p.x -= side * Math.cos(heading)
          p.z -= side * Math.sin(heading)
        }
      }
      p.y = planeY(face, p.x, p.z)
    }
    return placeSet(assembly, p, yaw, this.d.snap ? c : undefined)
  }
  activate(tab: StudioTab) {
    this.clearTool()
    this.tab = tab
    this.drawer = true
    this.tool = undefined
    this.invalidate()
  }
  selectTool(kind: Tool) {
    const was = this.tool
    this.clearTool()
    this.tool = was === kind ? undefined : kind
    this.repeat = false
    if (this.tool && (isScenery(kind) || kind === 'island')) this.planScenery = true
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
        const center =
          isTrack(p) && p.kind !== 'green' && p.kind !== 'contour' ? trackSection(p, 0.5).center : p
        this.d.view.focus = point(center.x, center.y, center.z)
        this.d.view.distance = Math.min(this.d.view.distance, Math.max(8, ((p.length ?? 4) + 2) * 1.8))
      }
    }
    if (this.small) this.drawer = false
    this.invalidate()
  }
  startSculpt(source?: Part) {
    if (source?.locked) return this.d.onLocked(source)
    if (this.sculpt || this.sketch || this.lab || this.landscape || (source && !isShape(source))) return
    this.cancel()
    this.previousView = { drawer: this.drawer, view: structuredClone(this.d.view), pan: this.pan }
    this.clearTool()
    const v = this.d.view
    const base = atSurface(this.d.course, v.focus.x, v.focus.z) ?? 0
    v.inspect = false
    v.yaw = v.pitch = 0
    if (source?.kind === 'island') this.planScenery = true
    if (source) {
      v.focus = point(source.x, source.y, source.z)
      v.distance = clamp(Math.max(source.width ?? 2, source.length ?? 2) * 2.12, 3, MAX_CAMERA_RANGE)
    }
    this.sculpt = new Sculpt(this.d.course, source, base)
    this.drawer = true
    this.pan = false
    this.refit = !source
    this.world.setTrace([])
    this.invalidate()
  }
  refreshSculpt(action?: 'undo' | 'redo' | 'remove') {
    const pad = this.sculpt
    if (!pad || pad.dragging) return
    if (action) pad[action]()
    if (pad.data.kind === 'island') this.planScenery = true
    const parts = pad.plan.parts
    const next = parts
      ? compile(
          pad.data.kind === 'island'
            ? followSoil(this.d.hole, { ...this.d.hole, parts })
            : { ...this.d.hole, parts },
        )
      : this.d.course
    if (next !== (this.previewCourse ?? this.d.course)) this.world.rebuild(next)
    this.previewCourse = next
    this.invalidate()
  }
  finishSculpt(apply: boolean) {
    const pad = this.sculpt
    if (!pad) return
    this.cancel()
    if (apply && !this.d.sculpt(pad)) return
    const saved = this.previousView
    if (!apply && this.previewCourse && this.previewCourse !== this.d.course)
      this.world.rebuild(this.d.course)
    this.previewCourse = undefined
    this.sculpt = undefined
    this.previousView = undefined
    if (!apply && saved) {
      this.d.view = saved.view
      this.pan = saved.pan
      this.drawer = saved.drawer
    } else {
      this.tab = 'properties'
      this.pan = false
      this.drawer = !this.small
      this.refit = pad.automatic || (!!pad.source && this.small)
    }
    this.world.setTrace(this.d.showTrace ? this.d.trace : [])
    this.invalidate()
  }
  startLandscape(deck = false, target?: string) {
    if (this.landscape || this.sketch || this.lab) return
    this.cancel()
    this.previousView = { drawer: this.drawer, view: structuredClone(this.d.view), pan: this.pan }
    this.clearTool()
    this.d.view.inspect = false
    this.d.view.yaw = this.d.view.pitch = 0
    this.paintOrbit = false
    this.landscape = new Landscape(this.d.course)
    if (deck) {
      this.landscape.setDeck(true)
      this.landscape.nib.target = target
      if (target) this.refreshPlanting()
    }
    this.drawer = true
    this.refit = true
    this.world.setTrace([])
    this.invalidate()
  }
  private paintPoint(at: XY, l: Landscape) {
    const { level, nib } = l.style
    if (!nib) return this.ground(at, level)
    const p = surfacePoint(
      l.course,
      this.ground(at, 0),
      this.ground(at, 1),
      this.world.camera.position.y,
      nib.target,
    )
    return p ?? this.ground(at, level)
  }
  refreshPlanting(action?: 'undo' | 'redo' | 'vary' | 'fill') {
    const l = this.landscape
    if (!l) return
    if (action && l[action]() === false) {
      this.invalidate()
      return
    }
    const full = l.changed ? compile({ ...this.d.hole, parts: l.parts }) : this.d.course
    const target = l.style.nib?.target
    this.previewCourse = target
      ? compile({
          ...full.hole,
          parts: full.hole.parts.filter((p) => p.id === target || l.onTarget(full, p, target)),
        })
      : full
    this.world.rebuild(this.previewCourse)
    this.invalidate()
  }
  finishLandscape(apply: boolean) {
    const l = this.landscape
    if (!l) return
    this.cancel()
    const { added, removed } = l.result
    if (apply && !this.d.plant(added, removed)) return
    const saved = this.previousView
    if (!apply && this.previewCourse && this.previewCourse !== this.d.course)
      this.world.rebuild(this.d.course)
    this.previewCourse = undefined
    this.landscape = undefined
    this.previousView = undefined
    if (!apply && saved) {
      this.d.view = saved.view
      this.pan = saved.pan
      this.drawer = saved.drawer
    } else {
      this.planScenery = true
      this.tab = added.length ? 'properties' : 'conditions'
      this.drawer = !this.small
    }
    this.world.setTrace(this.d.showTrace ? this.d.trace : [])
    this.invalidate()
  }
  startSurvey(tee = false) {
    if (this.survey || this.lab || this.sketch || this.landscape || this.sculpt) return
    this.cancel()
    this.previousView = { drawer: this.drawer, view: structuredClone(this.d.view), pan: this.pan }
    this.clearTool()
    this.survey = new Survey(this.d.course)
    this.d.view.inspect = false
    this.drawer = true
    this.refit = true
    this.world.setTrace([])
    if (tee) this.previewShot(true, true)
    this.invalidate()
  }
  startSky(reduced: boolean) {
    if (this.survey?.sky) return
    const direct = !this.survey
    if (direct) this.startSurvey(true)
    const m = this.survey
    if (!m) return
    this.cancel()
    if (!m.inView) {
      // An unfinished draft can still be lit from the first working plane.
      m.inView = true
      m.heading = this.d.course.tee.yaw
      m.initialHeading = m.heading
      this.world.rig.reset()
    }
    m.sky = new SkyStudio(this.d.hole.conditions, this.trials.seed, direct, reduced)
    this.invalidate()
  }
  endSky(apply: boolean) {
    const m = this.survey
    const sky = m?.sky
    if (!m || !sky) return
    this.cancel()
    m.sky = undefined
    if (sky.direct) this.closeSurvey()
    if (apply && sky.changed) {
      const { weather, sky: style, ...conditions } = sky.edited
      this.d.conditions({ ...conditions, weather, sky: style })
      m.sunlight = sky.edited.daylight
    }
    this.invalidate()
  }
  previewShot(visible: boolean, tee = false) {
    const probe = this.survey
    if (!probe) return
    this.cancel()
    if (visible) probe.look(tee)
    else probe.inView = false
    this.world.rig.reset()
    this.invalidate()
  }
  closeSurvey(change?: Marker) {
    const s = this.survey
    if (!s) return
    this.cancel()
    const result = change && s.marker(change)
    if (change && !result) {
      this.invalidate()
      return
    }
    if (result && result.old?.locked) return this.d.onLocked(result.old)
    this.survey = undefined
    this.refit = false
    if (this.previousView) {
      const { drawer, view, pan } = this.previousView
      this.d.view = view
      this.pan = pan
      this.drawer = drawer
      this.previousView = undefined
    }
    if (change && result) {
      if (result.old) {
        this.d.reshape([result.next])
        this.d.select(result.old.id)
      } else this.d.add(change, result.p, undefined, { yaw: result.yaw }, true)
      this.tab = 'properties'
    }
    this.world.rig.reset()
    this.world.setTrace(this.d.showTrace ? this.d.trace : [])
    this.invalidate()
  }
  private studyAt(at: XY) {
    const l = this.lab
    if (!l) return
    if (l.tab === 'map') l.zone(this.locate(at))
    else l.aim(this.ground(at, l.lie.ball.y))
  }
  private locate(at: XY) {
    const c = this.d.course
    const base = this.ground(at, 0)
    return (
      surfacePoint(c, base, this.ground(at, 1), this.world.camera.position.y) ?? this.ground(at, WATER)
    )
  }
  startTiming(route = false) {
    if (this.timing || this.sketch || this.survey || this.landscape || this.sculpt || this.lab) return
    const tool = new Timing(this.d.course, this.d.ids, (rebuild) => {
      if (rebuild) {
        this.previewCourse = compile(tool.preview)
        this.world.rebuild(this.previewCourse)
      }
      this.invalidate()
    })
    if (!tool.parts.length) return
    this.cancel()
    this.previousView = { drawer: this.drawer, view: structuredClone(this.d.view), pan: this.pan }
    this.clearTool()
    this.timing = tool
    this.d.view.inspect = true
    this.drawer = true
    this.pan = false
    this.world.setTrace([])
    if ((route || tool.scenic) && canRoute(tool.active)) this.timingTab('path')
    else this.focusTiming(tool.index)
  }
  timingTab(tab: Timing['tab']) {
    const m = this.timing
    if (!m || (tab === 'path' && !canRoute(m.active))) return
    this.cancel()
    m.finish()
    m.tab = tab
    this.pan = false
    if (tab === 'path') {
      m.pause()
      this.d.view.inspect = false
      this.focusTiming(m.index)
    }
    this.invalidate()
  }
  focusTiming(index: number) {
    const t = this.timing
    if (!t) return
    t.focus(index)
    this.refit = false
    const p = t.active,
      v = this.d.view
    v.focus = offset(p, p.yaw, 0, 0, v.inspect ? p.height! * 0.27 : 0)
    v.pitch = v.inspect ? -0.37 : 0
    v.yaw = v.inspect ? p.yaw - 14 : 0
    const extent = Math.max(2.66, reach(p) * 2.9, p.height! * 1.83)
    v.distance = clamp(
      extent * (this.small && innerWidth < innerHeight ? 2.36 : 1.75),
      3,
      MAX_CAMERA_RANGE,
    )
    if (t.tab === 'path') this.frameMotion()
    this.invalidate()
  }
  private frameMotion() {
    const t = this.timing,
      a = this.area
    if (!t || !a) return
    const v = this.d.view,
      p = t.active
    const { width: w, height: h } = a
    const safe = (span: number, total: number) => Math.max(28, span - 64) / total
    const frame = fitPoints(
      v.focus,
      v.yaw,
      studioAngle(v.inspect, v.pitch),
      baseFov(w, h),
      w / h,
      safe(a.right - a.left, w),
      safe(a.bottom - a.top, h),
      this.small ? 2 : 3.85,
    )
    const points = t.scenic && !p.route ? animalPath(p) : t.motion.points
    if (points.length) {
      for (const pin of points) {
        frame.visit(pin)
        if (t.scenic)
          for (let i = 0; i < 8; i++) {
            frame.visit(offset(pin, i * 45, animalRadius(p), 0, hover(p)))
          }
        if (v.inspect) frame.visit(point(pin.x, pin.y + p.height! + hover(p), pin.z))
      }
    } else for (let i = 0; i < 16; ++i) frame.visit(offset(p, i * 22.5, reach(p)))
    v.distance = clamp(frame.distance() * 1.14, 2, MAX_CAMERA_RANGE)
    this.invalidate()
  }
  endTiming(save: boolean, study = false) {
    const t = this.timing
    if (!t) return
    t.finish()
    this.cancel()
    this.timing = undefined
    this.refit = false
    const previous = this.previousView
    if (previous) {
      this.drawer = previous.drawer
      this.d.view = previous.view
      this.pan = previous.pan
      this.previousView = undefined
    }
    const applied = save && this.d.reshape(t.edits)
    if (!applied && this.previewCourse) this.world.rebuild(this.d.course)
    this.previewCourse = undefined
    this.world.setTrace(this.d.showTrace ? this.d.trace : [])
    this.invalidate()
    if (study) {
      this.startLab()
      this.lab?.set({ tick: t.tick })
    }
  }
  startLab() {
    if (this.lab || this.sketch) return
    if (this.issues.some((i) => i.fatal)) {
      this.activate('validation')
      return
    }
    this.cancel()
    this.previousView = { drawer: this.drawer, view: structuredClone(this.d.view), pan: this.pan }
    this.clearTool()
    this.d.view.inspect = false
    this.drawer = true
    this.refit = true
    this.world.setTrace([])
    this.lab = new Lab(this.d.course, this.trials, () => this.invalidate())
    this.invalidate()
  }
  closeLab() {
    if (!this.lab) return
    this.cancel()
    this.lab.dispose()
    this.lab = undefined
    const saved = this.previousView
    if (saved) {
      this.drawer = saved.drawer
      this.d.view = saved.view
      this.pan = saved.pan
    }
    this.world.setTrace(this.d.showTrace ? this.d.trace : [])
    this.previousView = undefined
    this.invalidate()
  }
  startLesson() {
    if (this.d.hole.parts.length) return
    this.lesson = 'draw'
    this.startPath()
    this.refit = true
    this.invalidate()
  }
  nextLesson() {
    this.cancel()
    if (this.lesson === 'draw' && this.sketch && !this.sketch.plan.problem) {
      this.finishPath(true)
      if (this.sketch) return
      const island = surround(this.d.course)
      if (island) this.d.stamp([island])
      this.lesson = 'paint'
      this.startLandscape()
      return
    }
    if (this.lesson === 'paint' && this.landscape) {
      this.finishLandscape(this.landscape.changed)
      if (this.landscape) return
      this.d.select()
      this.lesson = 'review'
      this.planScenery = true
      if (!this.d.view.inspect) this.inspect()
      this.refit = true
      this.invalidate()
    }
  }
  tryFixture(kind?: Fixture) {
    if (this.lesson !== 'review') return
    this.cancel()
    const proposed = kind && tryObstacle(this.d.course, kind)
    this.previewCourse = proposed?.preview
    this.fixture = proposed?.part
    this.world.rebuild(this.previewCourse ?? this.d.course)
    this.invalidate()
  }
  leaveLesson() {
    this.cancel()
    if (this.lesson === 'review') {
      this.previewCourse = undefined
      if (this.fixture && !this.d.stamp([this.fixture])) this.world.rebuild(this.d.course)
      this.tab = this.fixture ? 'properties' : 'parts'
      this.fixture = undefined
    }
    this.composition = undefined
    this.lesson = undefined
    this.drawer = !this.small
    this.refit = true
    this.invalidate()
  }
  startPath(revise = false) {
    this.cancel()
    const source = revise ? this.pathSource : undefined
    if (revise && !source) return
    this.previousView = { drawer: this.drawer, view: structuredClone(this.d.view), pan: this.pan }
    this.clearTool()
    this.tool = undefined
    this.pan = false
    this.warning = undefined
    this.d.view.inspect = false
    this.d.view.yaw = this.d.view.pitch = 0
    this.drawer = !this.small
    this.sketch = new Sketch(
      this.d.course,
      () => this.refreshPath(),
      this.lesson ? lessonPath : undefined,
      source,
    )
    if (source || (this.small && this.sketch.sockets.length)) this.refit = true
    this.invalidate()
  }
  private refreshPath() {
    if (!this.sketch) return
    const next = this.d.view.inspect ? this.sketch.preview : this.d.course
    if (next !== (this.previewCourse ?? this.d.course)) this.world.rebuild(next)
    this.previewCourse = next
    this.invalidate()
  }
  finishPath(apply: boolean) {
    const sketch = this.sketch
    if (!sketch || (apply && (sketch.redraw || sketch.stroke))) return
    if (apply) {
      const built = sketch.rework
        ? this.d.revisePath(sketch.revision)
        : this.d.layPath(sketch.plan, sketch.data.join, sketch.data.target)
      if (!built) return
    }
    const saved = this.previousView
    this.cancel()
    if (!apply && this.previewCourse && this.previewCourse !== this.d.course)
      this.world.rebuild(this.d.course)
    this.previewCourse = undefined
    this.sketch = undefined
    this.previousView = undefined
    if (apply) {
      this.refit = sketch.data.options.complete
      this.drawer = !this.small
      this.tab = 'properties'
    } else if (saved) {
      this.d.view = saved.view
      this.pan = saved.pan
      this.drawer = saved.drawer
    }
    this.invalidate()
  }
  private drawPoint(at: XY, index: number) {
    const sketch = this.sketch!
    const pins = sketch.data.pins
    if (
      this.lesson &&
      index === pins.length &&
      stations[index] &&
      dist(this.screen(stations[index]), at) < 27
    )
      return { ...stations[index] }
    const section =
      sketch.data.target && index === pins.length
        ? Math.min(pins.length - 1, sketch.data.active + 1)
        : undefined
    const height = section
      ? (pins[section - 1].y + pins[section].y) * 0.5
      : (pins[index]?.y ?? pins.at(-1)?.y ?? 0)
    const p = this.ground(at, height)
    const round = (n: number) => (this.d.grid ? Math.round(n * 10) / 10 : n)
    const prev = pins[index - 1]
    const axis = (q: number, other?: number) =>
      this.d.snap && other !== undefined && Math.abs(q - other) < 0.14 ? other : round(q)
    return sketch.constrain(point(axis(p.x, prev?.x), height, axis(p.z, prev?.z)), index)
  }
  private nearPin(at: XY) {
    const sketch = this.sketch!
    let found = -1,
      d = 22
    sketch.data.pins.forEach((v, i) => {
      const s = dist(at, this.screen(v))
      if (s < d) {
        found = i
        d = s
      }
    })
    return found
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
    for (const s of this.visible.sockets) {
      const d = dist(this.screen(s), p)
      if (d < near) {
        target = s
        near = d
      }
    }
    return target
  }
  animalTime = 0
  private pick(p: XY) {
    const c = this.visible
    const hit = new Set<string>()
    for (const part of [...c.hole.parts].reverse()) {
      if (isBackdrop(part) && !this.showScenery) continue
      if (part.kind === 'island') continue
      const q = normalize(part)
      const d = dist(this.screen(q), p)
      if (!isTrack(q) && d < 20) hit.add(q.id)
      if (q.kind === 'decor') {
        if (isAnimal(q)) {
          const at = animalPose(q, this.animalTime).at
          at.y += hover(q)
          if (dist(this.screen(at), p) < 22 || distance(this.ground(p, at.y), at) < animalRadius(q))
            hit.add(q.id)
          continue
        }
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
      if (isPatch(q) && inside(this.ground(p, q.y), q)) hit.add(q.id)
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
    if (this.showScenery)
      for (const part of c.hole.parts)
        if (part.kind === 'island' && inside(this.ground(p, part.y), part)) hit.add(part.id)
    // Cycle through unlocked objects first, even through a locked bridge.
    // Locked objects remain selectable for inspection and unlocking.
    const locked = new Set(c.hole.parts.filter((q) => q.locked).map((q) => q.id))
    return [...hit].sort((a, b) => Number(locked.has(a)) - Number(locked.has(b)))
  }
  private preview(tool: Tool, at: XY) {
    const c = this.visible
    const base = defaultsFor(tool)
    const target = this.d.snap && isTrack(base) ? this.pin(at) : undefined
    const from = this.ground(at, this.d.view.focus.y)
    const p = target ?? this.ground(at, atSurface(c, from.x, from.z) ?? base.y)
    if (this.d.grid && !target) {
      p.x = Math.round(p.x * 10) / 10
      p.z = Math.round(p.z * 10) / 10
    }
    const yaw = tool === this.tool ? this.stampYaw : 0
    const raw = { ...base, x: p.x, y: p.y, z: p.z, yaw: normalAngle(base.yaw + yaw) }
    if (base.kind === 'island') return { ...raw, y: base.y }
    if (target) return attach(raw, target)
    if (isTrack(base)) return this.d.snap ? snapped(raw, c) : raw
    const face = floorAt(c, p.x, p.z)
    if (face) raw.y = planeY(face, p.x, p.z)
    else if (this.d.snap) raw.y = plantingHeight(c, raw) ?? raw.y
    if (
      face &&
      this.d.snap &&
      (isPassage(base.kind) || isMovingTool(base.kind) || base.kind === 'wedge')
    ) {
      const strip = c.strips.find((s) => s.owner.id === face.owner.id)
      if (strip)
        raw.yaw = normalAngle(
          yaw +
            strip.sections.reduce((q, next) =>
              distance(q.center, p) < distance(next.center, p) ? q : next,
            ).yaw,
        )
    }
    const flight = clearanceAboveGround(tool)
    if (flight > 0) raw.y = (atSurface(c, p.x, p.z) ?? 0) + flight
    return raw
  }
  private stamp(at: XY) {
    if (this.assembly) {
      if (this.d.stamp(this.blueprint(this.assembly, at))) {
        this.tab = 'properties'
        this.clearTool()
      } else this.placementError = true
    }
    this.invalidate()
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
    if (isScenery(tool) || tool === 'island') this.planScenery = true
    const part = this.brush
      ? this.d.scatter(this.brush.stamps)
      : this.d.add(p.kind, p, undefined, props, true)
    this.brush = undefined
    if (part) {
      this.rack.used(tool)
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
    // The drawer can close before the next WebGL frame. A quick tap must
    // place a part or a set under the finger, just like the first pen sample.
    if ((this.sketch || this.tool || this.assembly) && !this.d.view.inspect)
      this.world.rig.update(this.d.course, this.view(0), 0, innerWidth, innerHeight)
    const at = { x: e.clientX, y: e.clientY }
    this.fingers.set(e.pointerId, at)
    if (this.fingers.size > 1) {
      this.d.finish(true)
      this.survey?.end(true)
      if (this.drag?.kind === 'route') this.timing?.finish(true)
      this.sketch?.end(true)
      this.landscape?.cancel()
      this.sculpt?.end(true)
      this.drag = undefined
      this.hoverEdge()
      this.brush = undefined
      this.invalidate()
      return
    }
    if (this.survey) {
      const probe = this.survey,
        v = this.d.view
      const [a, b] = probe.pins.map((q) => dist(this.screen(q), at))
      const pin = a < 25 && a < b ? 0 : b < 25 ? 1 : undefined
      const kind = probe.inView
        ? 'look'
        : this.pan || e.button === 1
          ? 'pan'
          : e.button === 2 || e.shiftKey || (v.inspect && pin === undefined)
            ? 'orbit'
            : 'measure'
      if (kind === 'measure') {
        probe.begin(pin ?? probe.active)
        if (pin === undefined) probe.move(this.locate(at))
      }
      this.drag = {
        kind,
        at,
        origin: this.ground(at, v.focus.y),
        start: { ...v.focus },
        anchor: kind === 'look' ? point(probe.heading, probe.pitch) : point(v.yaw, v.pitch),
        motion: false,
      }
      this.invalidate()
      return
    }
    if (this.sculpt) {
      const pad = this.sculpt
      const v = this.d.view
      const kind =
        this.pan || e.button === 1
          ? 'pan'
          : v.inspect || e.button === 2 || e.shiftKey
            ? 'orbit'
            : 'sculpt'
      const origin = this.ground(at, kind === 'sculpt' ? pad.y : v.focus.y)
      const reach = distance(origin, this.ground({ x: at.x + 23, y: at.y }, origin.y))
      this.cursor = at
      this.drag = {
        at,
        kind,
        origin,
        start: { ...v.focus },
        anchor: point(v.yaw, v.pitch, 0),
        motion: false,
        sculpt:
          kind === 'sculpt'
            ? new SculptGesture(pad, origin, reach, this.d.grid && !e.altKey)
            : undefined,
      }
      this.invalidate()
      return
    }
    if (this.landscape) {
      const v = this.d.view
      const kind =
        this.pan || e.button === 1
          ? 'pan'
          : this.paintOrbit || e.button === 2 || e.shiftKey
            ? 'orbit'
            : 'paint'
      this.cursor = at
      const origin = kind === 'paint' ? this.paintPoint(at, this.landscape) : this.ground(at, v.focus.y)
      if (kind === 'paint') this.landscape.start(origin)
      this.drag = {
        at,
        kind,
        origin,
        start: { ...v.focus },
        anchor: point(v.yaw, v.pitch, 0),
        motion: false,
      }
      this.invalidate()
      return
    }
    if (this.timing) {
      const t = this.timing,
        v = this.d.view
      if (t.tab === 'path' && !t.playing && t.motion.editable && !this.pan && e.button === 0) {
        const points = t.motion.points
        const hits = points
          .map((q, i) => ({ i, dist: dist(this.screen(q), at) }))
          .sort((a, b) => a.dist - b.dist)
        if (hits.length && hits[0].dist <= 23) {
          const i = hits[0].i
          t.pause()
          t.motion.focus(i)
          t.begin()
          this.drag = {
            at,
            kind: 'route',
            origin: this.ground(at, t.active.y),
            anchor: points[i],
            motion: false,
            start: points[i],
          }
          return
        }
      }
      this.drag = {
        at,
        kind:
          this.pan || e.button === 1 || (!v.inspect && e.button === 0 && !e.shiftKey) ? 'pan' : 'orbit',
        origin: this.ground(at, v.focus.y),
        start: { ...v.focus },
        anchor: point(v.yaw, v.pitch, 0),
        motion: false,
      }
      return
    }
    if (this.lab) {
      this.lab.pause()
      const v = this.d.view
      this.drag = {
        at,
        kind:
          this.pan || e.button === 1
            ? 'pan'
            : v.inspect || e.button === 2 || e.shiftKey
              ? 'orbit'
              : 'aim',
        origin: this.ground(at, v.focus.y),
        start: { ...v.focus },
        anchor: point(v.yaw, v.pitch, 0),
        motion: false,
      }
      return
    }
    if (this.lesson === 'review' || (this.sketch && this.d.view.inspect)) {
      const v = this.d.view
      this.drag = {
        kind: this.pan || e.button === 1 ? 'pan' : 'orbit',
        at,
        anchor: point(v.yaw, v.pitch),
        start: { ...v.focus },
        origin: this.ground(at, v.focus.y),
        motion: false,
      }
      return
    }
    if (this.sketch && !this.pan && e.button === 0 && !e.shiftKey) {
      const index = this.sketch.redraw ? -1 : this.nearPin(at)
      const pin = this.sketch.data.pins[index]
      if (pin) this.sketch.begin(index)
      else if (this.sketch.redraw || !this.sketch.data.pins.length) {
        const socket =
          this.d.snap &&
          !this.sketch.redraw &&
          this.sketch.ports.some((q) => dist(this.screen(q), at) < 23)
        if (!socket) this.sketch.beginLine(this.ground(at, 0))
      }
      this.drag = {
        kind: pin ? 'pin' : 'draw',
        at,
        anchor: pin ?? point(),
        origin: this.ground(at, pin?.y ?? 0),
        start: point(),
        motion: false,
      }
      return
    }
    if (
      !this.sketch &&
      !this.tool &&
      !this.pan &&
      e.button === 0 &&
      (this.assembly || this.marquee || e.metaKey || e.ctrlKey || (e.shiftKey && !this.d.view.inspect))
    ) {
      this.cursor = at
      this.drag = {
        kind: this.assembly ? 'stamp' : 'marquee',
        at,
        anchor: point(),
        origin: point(),
        motion: false,
        start: point(),
      }
      this.invalidate()
      return
    }
    const beam = this.light()
    if (beam && !this.pan && e.button === 0 && !e.shiftKey && dist(beam.drag, at) <= 24) {
      this.d.begin()
      this.drag = {
        at,
        kind: 'lamp',
        origin: point(),
        start: point(),
        anchor: point(beam.end.x, beam.end.y),
        motion: false,
      }
      return
    }
    const edge =
      e.button === 0 && !e.shiftKey ? hitEdge(this.handles(), at, e.pointerType !== 'mouse') : undefined
    if (edge) {
      const plan = new Reshape(this.d.course, this.d.selected!)
      this.blocked = false
      this.warning = undefined
      this.d.begin()
      this.drag = {
        kind: 'handle',
        edge,
        plan,
        at,
        origin: this.ground(at, edge.at.y),
        start: point(),
        anchor: point(),
        motion: false,
      }
      this.hoverEdge(edge)
      this.invalidate()
      return
    }
    const handle = this.gauge()
    if (handle && e.button === 0 && !e.shiftKey && dist(handle.drag, at) <= 24) {
      const plan = this.plan
      this.d.begin()
      this.drag = {
        kind: 'handle',
        at,
        gauge: handle,
        plan,
        origin: point(),
        start: point(),
        motion: false,
        anchor: point(),
      }
      this.invalidate()
      return
    }
    if (this.tool) {
      this.cursor = at
      this.dirty = this.redraw = true
    }
    const hits = this.pick(at)
    const id = hits[0],
      selected = this.d.selected
    const moving =
      !this.tool &&
      !this.pan &&
      e.button === 0 &&
      !e.shiftKey &&
      id &&
      this.d.ids.includes(id) &&
      !this.d.anyLocked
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
      if (e.pointerType === 'mouse' && !this.drag) this.hoverEdge(hitEdge(this.handles(), to))
      if (
        (this.tool || this.sketch || this.sculpt || this.assembly || this.landscape) &&
        !this.pendingDraw
      ) {
        // Only a placement or a sketch changes 3D geometry. Other tools
        // only need a redraw of their vector guides.
        if (this.tool || this.assembly) {
          this.dirty = this.redraw = true
          return
        }
        this.pendingDraw = true
        requestAnimationFrame(() => {
          this.pendingDraw = false
          this.dirty = true
          this.draw()
        })
      }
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
      if (this.survey?.inView) return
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
      case 'route':
        this.timing?.motion.move(
          point(
            drag.anchor.x + next.x - drag.origin.x,
            drag.origin.y,
            drag.anchor.z + next.z - drag.origin.z,
          ),
        )
        break
      case 'measure':
        this.survey?.move(this.locate(to))
        break
      case 'look':
        if (this.survey) {
          this.survey.heading = normalAngle(drag.anchor.x + (drag.at.x - to.x) * 0.29)
          this.survey.pitch = clamp(drag.anchor.y + (to.y - drag.at.y) * 0.004, -0.36, 1.3)
        }
        break
      case 'sculpt':
        drag.sculpt?.move(next)
        break
      case 'paint':
        if (this.landscape) this.landscape.extend(this.paintPoint(to, this.landscape))
        break
      case 'lamp':
        this.pointLight(drag, to)
        break
      case 'handle':
        if (drag.edge) this.resizeEdge(drag, to, e.altKey)
        else if (drag.gauge)
          this.adjust(drag.gauge.key, dimensionDrag(drag.gauge, drag.at, to, e.altKey))
        break
      case 'aim':
        this.studyAt(to)
        break
      case 'draw':
        if (this.sketch?.stroke && (this.sketch.stroke.path.length > 1 || dist(drag.at, to) >= 12)) {
          for (const sample of e.getCoalescedEvents?.() ?? []) {
            this.sketch.stroke.add(this.ground({ x: sample.clientX, y: sample.clientY }, 0))
          }
          this.sketch.stroke.add(this.ground(to, 0))
        }
        break
      case 'stamp':
      case 'marquee':
        break
      case 'pin': {
        if (this.sketch) {
          const round = (n: number) => (this.d.grid ? Math.round(n * 10) / 10 : n)
          this.sketch.change({
            x: round(drag.anchor.x + next.x - drag.origin.x),
            z: round(drag.anchor.z + next.z - drag.origin.z),
          })
        }
        break
      }
      case 'add':
        if (this.brush && this.tool) this.brush.extend(this.preview(this.tool, to))
        break
      case 'move':
        this.d.move(
          drag.anchor.x + next.x - drag.origin.x,
          drag.anchor.z + next.z - drag.origin.z,
          this.visible,
        )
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
  private pointLight(drag: Drag, to: XY) {
    const p = this.d.selected
    if (p?.decor !== 'spotlight') return
    const px = { x: drag.anchor.x + to.x - drag.at.x, y: drag.anchor.y + to.y - drag.at.y }
    const base = this.ground(px, 0)
    const c = this.visible
    const target =
      surfacePoint(c, base, this.ground(px, 1), this.world.camera.position.y) ?? this.ground(px, p.y)
    this.d.edit(train(p, target))
  }
  up(e: PointerEvent) {
    this.fingers.delete(e.pointerId)
    const drag = this.drag
    if (!drag) return
    if (drag.kind === 'lamp') {
      if (drag.motion) this.pointLight(drag, { x: e.clientX, y: e.clientY })
      this.d.finish()
      this.drag = undefined
      this.invalidate()
      return
    }
    if (drag.kind === 'handle') {
      if (drag.motion && drag.edge) this.resizeEdge(drag, { x: e.clientX, y: e.clientY }, e.altKey)
      if (drag.motion && drag.gauge)
        this.adjust(
          drag.gauge.key,
          dimensionDrag(drag.gauge, drag.at, { x: e.clientX, y: e.clientY }, e.altKey),
        )
      if (this.blocked) this.d.finish(true)
      else this.d.finish()
      this.drag = undefined
      if (drag.edge) {
        this.blocked = false
        this.hoverEdge()
      }
      this.invalidate()
      return
    }
    this.drag = undefined
    if (drag.kind === 'move') this.d.finish()
    const p = { x: e.clientX, y: e.clientY }
    if (this.timing) {
      const t = this.timing
      if (drag.kind === 'route') {
        t.finish(!!t.motion.issue)
      } else if (t.tab === 'path' && t.playing) {
        if (!drag.motion && e.button === 0 && !this.pan) t.pause()
      } else if (t.tab === 'path' && t.motion.route && t.motion.editable) {
        if (!drag.motion && e.button === 0 && !this.pan) t.motion.extend(this.ground(p, t.active.y))
      } else if (!drag.motion && e.button === 0 && !this.pan) {
        const index = this.timing.parts.findIndex(
          (q) => distance(q, this.ground(p, q.y)) < Math.max(0.38, reach(q)),
        )
        if (index !== -1 && index !== this.timing.index) this.focusTiming(index)
      }
      this.invalidate()
      return
    }
    if (this.survey) {
      if (drag.kind === 'measure') {
        if (drag.motion) this.survey.move(this.locate(p))
        this.survey.end()
      } else if (drag.kind === 'orbit' && !drag.motion && e.button === 0)
        this.survey.move(this.locate(p))
      this.invalidate()
      return
    }
    if (this.sculpt) {
      if (drag.sculpt) {
        drag.sculpt.finish(this.ground(p, this.sculpt.y), drag.motion)
        this.refreshSculpt()
      }
      this.cursor = undefined
      this.invalidate()
      return
    }
    if (this.landscape) {
      if (drag.kind === 'paint') {
        this.landscape.extend(this.paintPoint(p, this.landscape))
        if (this.landscape.end()) this.refreshPlanting()
      }
      if (e.pointerType === 'touch') this.cursor = undefined
      this.invalidate()
      return
    }
    if (this.lab) {
      if (drag.kind === 'aim' || (drag.kind === 'orbit' && !drag.motion && e.button === 0))
        this.studyAt(p)
      this.invalidate()
      return
    }
    if (this.sketch) {
      if (drag.kind === 'pin') this.sketch.end()
      else if (drag.kind === 'draw') {
        const pen = this.sketch.stroke
        if (
          pen &&
          (pen.path.length > 1 || dist(drag.at, p) >= 12) &&
          this.sketch.endLine(this.ground(p, 0))
        ) {
          this.cursor = undefined
          this.invalidate()
          return
        }
        this.sketch.stroke = undefined
        if (this.sketch.redraw) {
          this.sketch.toggleRedraw()
          return
        }
        const count = this.sketch.data.pins.length
        const join = this.d.snap
          ? this.sketch.ports
              .filter((q) => dist(this.screen(q), p) < 23)
              .sort((a, b) => dist(this.screen(a), p) - dist(this.screen(b), p))[0]
          : undefined
        this.sketch.add(this.drawPoint(p, count), join)
      }
      this.cursor = undefined
      this.invalidate()
      return
    }
    if (drag.kind === 'marquee') {
      if (drag.motion) {
        const { x, y } = drag.at
        const ids = this.visible.hole.parts
          .filter((part) => {
            if (part.locked || (!this.showScenery && isBackdrop(part))) return false
            const at = this.screen(middle(part))
            return (at.x - x) * (at.x - p.x) <= 0 && (at.y - y) * (at.y - p.y) <= 0
          })
          .map((part) => part.id)
        this.d.selectMany(e.metaKey || e.ctrlKey || e.shiftKey ? [...this.d.ids, ...ids] : ids)
      } else {
        const id = this.pick(p)[0]
        if (id) this.d.toggle(id)
        else this.d.select()
      }
      this.tab = 'properties'
      if (this.small) this.drawer = false
      this.invalidate()
      return
    }
    if (drag.kind === 'stamp') {
      this.stamp(p)
      return
    }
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
      if (this.shaping && id !== this.shaping.id) this.clearTool()
      this.d.select(id)
      if (id) {
        this.tab = 'properties'
        if (this.small) this.drawer = false
      } else this.tab = 'parts'
    }
    this.invalidate()
  }
  lost(id: number) {
    if (this.fingers.has(id)) this.cancel()
  }
  cancel() {
    if (this.drag?.kind === 'route') this.timing?.finish(true)
    this.survey?.end(true)
    this.sketch?.end(true)
    this.landscape?.cancel()
    this.sculpt?.end(true)
    this.brush = undefined
    this.cursor = undefined
    this.d.finish(true)
    this.drag = undefined
    this.fingers.clear()
    this.hoverEdge()
    this.invalidate()
  }
  drop(kind: Tool, x: number, y: number) {
    if (!this.survey && !this.timing && !this.sketch && !this.lab && !this.landscape && !this.sculpt) {
      const yaw = this.tool === kind ? this.stampYaw : 0
      this.transfer = undefined
      this.clearTool()
      this.tool = kind
      this.stampYaw = yaw
      this.repeat = false
      this.place(kind, { x, y })
    }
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
    const c = this.visible
    const guides = new Guides((p) => this.screen(p))
    if (this.timing) {
      guides.timing(this.timing, v.inspect)
      guides.write(root)
      return
    }
    if (this.survey) {
      guides.survey(this.survey, v.inspect)
      guides.write(root)
      return
    }
    if (this.sculpt) {
      const pad = this.sculpt
      const model = this.previewCourse ?? c
      for (const p of model.hole.parts) if (p.kind === 'tee' || p.kind === 'cup') guides.mark(p, v.yaw)
      if (!v.inspect) {
        const hover =
          this.cursor && !this.pan && !pad.dragging ? this.ground(this.cursor, pad.y) : undefined
        guides.sculpt(pad, model, hover)
      }
      guides.write(root)
      return
    }
    if (this.landscape) {
      const l = this.landscape
      for (const p of (this.previewCourse ?? c).hole.parts) guides.mark(p, v.yaw)
      const brush = l.style.nib
      if (!v.inspect && !brush) for (const p of l.result.added) guides.circle(p, 3.8, '#8ffbe2')
      if (this.cursor && !this.pan && !this.paintOrbit) {
        const p = this.paintPoint(this.cursor, l)
        guides.paint(
          p,
          l.stroke,
          l.radius,
          l.style.erase,
          brush ? (brush.color ?? swatches[brush.material]) : undefined,
        )
      }
      guides.write(root)
      return
    }
    if (this.lab) {
      guides.analysis(this.lab)
      const cup = c.hole.parts.find((p) => p.kind === 'cup')
      if (cup) guides.mark(cup, v.yaw)
      guides.write(root)
      return
    }
    if (this.sketch) {
      if (v.inspect) {
        for (const p of this.sketch.preview.hole.parts) if (p.kind === 'tee') guides.mark(p, v.yaw)
        guides.write(root)
        return
      }
      if (!this.sketch.rework) for (const p of c.hole.parts) guides.mark(p, v.yaw)
      const hover =
        this.cursor &&
        !this.pan &&
        !this.sketch.moving &&
        !this.sketch.redraw &&
        !this.sketch.stroke &&
        this.nearPin(this.cursor) < 0
          ? this.drawPoint(this.cursor, this.sketch.data.pins.length)
          : undefined
      guides.route(this.sketch, hover, this.d.snap)
      if (this.sketch.rework && !this.sketch.stroke && !this.sketch.redraw) {
        const { rework, data, revision } = this.sketch
        if (revision && data.carry) {
          for (const p of revision.moving)
            if (!inPath(p)) guides.outline(this.sketch.preview, p, '#ffe19a')
        } else for (const anchor of rework.attached) guides.outline(c, anchor.original, '#f1f3fd')
      }
      if (this.lesson) guides.suggestions(stations, this.sketch.data.pins.length)
      guides.write(root)
      return
    }
    if (this.lesson === 'review') {
      guides.write(root)
      return
    }
    const selected =
      !this.showScenery && this.d.selected && isBackdrop(this.d.selected) ? undefined : this.d.selected
    const handles = this.handles()
    if (
      this.area &&
      this.d.grid &&
      !v.inspect &&
      !this.lesson &&
      !this.shapeKey &&
      !this.drag &&
      !this.transfer &&
      !this.tool &&
      !this.assembly
    ) {
      const avoid = handles.map((h) => h.knob)
      for (const p of c.hole.parts) if (p.kind === 'tee' || p.kind === 'cup') avoid.push(this.screen(p))
      if (selected) avoid.push(this.screen(selected))
      guides.scale(this.area, avoid)
    }
    const accent =
      this.warning || (this.drag?.edge && this.blocked)
        ? '#ff785f'
        : handles.length
          ? '#7cead5'
          : '#ffce67'
    const group = this.d.group.filter((p) => this.showScenery || !isBackdrop(p))
    if (group.length > 1) {
      guides.group(c, group, '#ffc56b')
      guides.circle(pivot(group), 5, '#ffb44d')
    } else if (selected) guides.outline(c, selected, accent)
    guides.layer()
    for (const p of c.hole.parts) guides.mark(p, v.yaw)
    guides.layer()
    if (this.d.snap && !this.shapeKey) {
      const joining = this.tool && isTrack(defaultsFor(this.tool)) && this.cursor
      for (const p of c.sockets) {
        if (handles.length && selected?.id === p.id) continue
        const on = joining && dist(joining, this.screen(p)) < 24
        guides.circle(
          p,
          on ? 9 : p.id === selected?.id ? 6 : 4,
          on ? '#fff' : p.id === selected?.id ? '#ffd381' : '#61ebe2',
        )
        if (on || p.id === selected?.id) guides.line(p, offset(p, p.yaw, 0.34), '#ffdf95', 2)
      }
    }
    if (selected && !handles.length) guides.circle(selected, 15, 'none', accent, 2.2)
    if (handles.length) {
      const active = this.drag?.motion ? this.drag.edge?.name : undefined
      if (active && this.link && this.drag?.plan?.available) {
        for (const p of c.hole.parts)
          if (this.drag.plan.attached.has(p.id)) guides.circle(middle(p), 4.4, '#84ffe4')
      }
      guides.edges(
        handles,
        this.area!,
        active,
        this.edgeHover,
        this.drag?.joined,
        this.blocked,
        selected,
      )
    }
    const beam = this.light()
    if (beam && selected) guides.beam(beam, selected.color ?? objectTints.spotlight!)
    if (this.shapeKey && selected) {
      const h = this.gauge()
      const plan = this.plan!
      if (this.link && plan.available) {
        for (const p of this.d.hole.parts)
          if (plan.attached.has(p.id) && (!isBackdrop(p) || this.showScenery)) {
            if (this.drag?.kind === 'handle') guides.outline(c, p, '#7bead0')
            guides.circle(middle(p), 4.5, '#79ffdc')
          }
      }
      if (h) guides.gauge(h, this.blocked)
    }
    if (this.drag?.kind === 'marquee' && this.cursor) guides.rect(this.drag.at, this.cursor)
    const at = this.placementCursor
    if (this.assembly && at && !this.transfer) {
      const parts = this.blueprint(this.assembly, at)
      guides.stamp(parts, at, this.stampYaw)
    }
    const active = this.transfer ?? this.tool
    if (active && at) {
      if (this.brush) {
        for (const piece of this.brush.stamps) {
          guides.outline(c, piece, '#86fff3')
          guides.circle(piece, 4, '#aaffef')
        }
      } else {
        const part = this.preview(active, at)
        if (part.kind === 'tee' || part.kind === 'cup') guides.mark(part, v.yaw)
        else guides.outline(c, part, '#86fff3')
        guides.position(part, at)
      }
      guides.cursor(at)
    }
    guides.write(root)
  }
}
