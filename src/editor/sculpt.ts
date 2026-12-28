import { compile, floorAt, paintSupport, planeY, type Course } from '../course/geometry'
import {
  knots,
  rectangle,
  soften,
  toContourLocal,
  toContourWorld,
  validContour,
} from '../course/contour'
import { shoreWidth, type IslandSoil } from '../course/landform'
import { coastline } from './coastline'
import { area, inside, lineDistance2, perimeterDistance, simple, type XZ } from '../course/triangulate'
import {
  isBackdrop,
  MAX_KNOTS,
  MAX_MOUNDS,
  clamp,
  direction,
  distance,
  newId,
  offset,
  part,
  point,
  type Mound,
  type OutlinePoint,
  type Part,
  type Point,
  type Surface,
} from '../course/model'
import { MAX_PARTS } from '../course/format'
import { withinBounds } from './selection'

export type GroundTool = 'contour' | 'sand' | 'water' | 'island' | 'inlay'
export type SculptMode = 'rim' | 'rail' | 'earth'
export type Pattern = 'rectangle' | 'oval' | 'kidney' | 'dogleg'
export const groundTools = ['contour', 'sand', 'water', 'inlay', 'island'] as const
export const patterns = ['rectangle', 'oval', 'kidney', 'dogleg'] as const
export type Problem = 'points' | 'loop' | 'bounds' | 'peak' | 'limit' | 'markers' | 'support'
interface Version {
  kind: GroundTool
  surface: Surface
  nodes: OutlinePoint[]
  peaks: Mound[]
  level: number
  active: number
  peak: number
  markers: boolean
  drape: boolean
  soil: IslandSoil
  beach: number
}
interface SurfacePlan {
  part?: Part
  parts?: Part[]
  problem?: Problem
}
const xz = (q: XZ) => ({ x: q.x, z: q.z })
const clean = (n: number) => Math.round(n * 1e8) / 1e8 || 0
const fraction = (n: number) => clamp(clean(n), -0.5, 0.5)

function preset(id: Pattern) {
  if (id === 'rectangle') return rectangle
  if (id === 'dogleg')
    return [
      [-0.5, 0.5],
      [0.5, 0.5],
      [0.5, -0.5],
      [0.06, -0.5],
      [0.06, 0.08],
      [-0.5, 0.08],
    ].map(([x, z]) => ({ x, z }))
  return Array.from({ length: 20 }, (_, i) => {
    const a = (2 * Math.PI * i) / 20
    const width = id === 'kidney' ? 0.29 + 0.19 * Math.sin(1.7 * a) ** 2 : 0.5
    return { x: Math.sin(a) * width, z: Math.cos(a) * 0.5 }
  })
}

/** Retain the corners of a single drawn loop. Treat its last-to-first segment
 * just like any other so a closed freehand stroke has no duplicate seam. */
function simplify(nodes: OutlinePoint[], gap: number, limit = MAX_KNOTS) {
  const reduced = nodes.slice()
  while (reduced.length > 3) {
    let best = Infinity,
      skip = -1
    for (let i = 0; i < reduced.length; i++) {
      const n = reduced.length
      const before = reduced[(i + n - 1) % n]
      // Rails start at a vertex. Neither end of an opening can be simplified.
      if (!!before.rail !== !!reduced[i].rail) continue
      const error = lineDistance2(reduced[i], before, reduced[(i + 1) % n])
      if (error < best) {
        best = error
        skip = i
      }
    }
    if (skip < 0 || (reduced.length <= limit && best > gap * gap)) break
    reduced.splice(skip, 1)
  }
  return reduced
}

/** Choose a pair of well separated, flat marker sites for a new standalone
 * green. A marker must be on the actual mesh with clearance for the cup.
 * Once the author applies the design, both are normal independent parts. */
function startAndCup(course: Course, p: Part, ids: [string, string]) {
  const mesh = compile({ ...course.hole, parts: [p] })
  const rim = knots(p).map((q) => toContourWorld(p, q))
  const sites: { q: Point; margin: number }[] = []
  for (let i = 0; i <= 16; i++)
    for (let j = 0; j <= 16; j++) {
      const q = toContourWorld(p, { x: i / 16 - 0.5, z: j / 16 - 0.5 })
      const f = floorAt(mesh, q.x, q.z)
      if (!f) continue
      q.y = planeY(f, q.x, q.z)
      const margin = perimeterDistance(rim, q)
      if (margin < 0.255 || !withinBounds({ ...p, ...q })) continue
      let flat = true
      for (let i = 0; i < 8; i++) {
        const a = offset(q, i * 45, 0.17)
        const g = floorAt(mesh, a.x, a.z)
        if (!g || Math.abs(planeY(g, a.x, a.z) - q.y) > 0.02) {
          flat = false
          break
        }
      }
      if (flat) sites.push({ q, margin })
    }
  let best = 0
  let pair: Part[] | undefined
  for (const a of sites)
    for (const b of sites) {
      const d = distance(a.q, b.q)
      if (d < 0.58) continue
      const clearance = Math.min(0.91, a.margin, b.margin)
      const score = d + clearance * 3.21 + 0.24 * (a.q.z - b.q.z)
      if (score > best) {
        best = score
        pair = [
          { ...part('tee', ids[0]), ...a.q, yaw: direction(a.q, b.q) },
          { ...part('cup', ids[1]), ...b.q },
        ]
      }
    }
  return pair
}

/** The pad works in world metres. Export to normalised local units only at
 * the boundary so dragging one vertex keeps every other point stationary. */
export class Sculpt {
  private before: Version[] = []
  private after: Version[] = []
  private pending?: Version
  private freehand?: OutlinePoint[]
  private cache?: SurfacePlan
  private state: Version
  private frame: Part
  private ids: [string, string] = [newId(), newId()]
  readonly automatic: boolean
  mode: SculptMode = 'rim'
  height = 0.21
  radius = 1.24
  missed = false
  noCoast = false
  noRound = false
  private coastlineSeed = 0
  constructor(
    readonly course: Course,
    readonly source?: Part,
    level = 0,
  ) {
    this.frame = source ?? part('contour', newId())
    this.automatic = !source && course.hole.parts.every(isBackdrop)
    const nodes = source ? knots(source).map((q) => ({ ...q, ...xz(toContourWorld(source, q)) })) : []
    const peaks = (source?.mounds ?? []).map((q) => ({ ...q, ...xz(toContourWorld(source!, q)) }))
    this.state = {
      kind:
        source?.kind === 'island' ||
        source?.kind === 'water' ||
        source?.kind === 'sand' ||
        source?.kind === 'inlay'
          ? source.kind
          : 'contour',
      soil: source?.kind === 'island' ? ((source.mount as IslandSoil) ?? 'auto') : 'auto',
      beach: shoreWidth(this.frame),
      surface: source?.surface ?? 'felt',
      level: source?.y ?? clamp(level, -8, 24),
      nodes,
      peaks,
      active: nodes.length - 1,
      peak: peaks.length - 1,
      markers: this.automatic,
      drape: source ? !!source.drape : !!course.faces.length,
    }
  }
  get data() {
    return this.state
  }
  get canUndo() {
    return this.before.length > 0
  }
  get canRedo() {
    return this.after.length > 0
  }
  get dragging() {
    return !!this.pending
  }
  get trace() {
    return this.freehand
  }
  get plan() {
    return (this.cache ??= this.evaluate())
  }
  get selected() {
    const s = this.data
    return this.mode === 'earth' ? s.peaks[s.peak] : s.nodes[s.active]
  }
  get allClosed() {
    return this.data.nodes.length > 0 && this.data.nodes.every((q) => q.rail)
  }
  get elevation() {
    return this.state.peaks[this.state.peak]
  }
  get size() {
    return Math.abs(area(this.data.nodes))
  }
  get y() {
    return this.data.level
  }
  at(q: XZ) {
    return point(q.x, this.y, q.z)
  }
  private evaluate(): SurfacePlan {
    const { level, nodes, peaks, kind, markers, surface } = this.data
    const field = kind === 'contour'
    if (nodes.length < 3) return { problem: 'points' }
    if (nodes.length > MAX_KNOTS || !simple(nodes)) return { problem: 'loop' }
    const basis = { ...this.frame, width: 1, length: 1 }
    const local = nodes.map((q) => toContourLocal(basis, q.x, q.z))
    const x = local.map((q) => q.x),
      z = local.map((q) => q.z)
    const left = Math.min(...x),
      top = Math.min(...z)
    const w = Math.max(...x) - left,
      h = Math.max(...z) - top
    const center = toContourWorld(basis, { x: left + w / 2, z: top + h / 2 })
    if (
      w < 0.1 - 1e-8 ||
      h < 0.05 - 1e-8 ||
      w > 24 + 1e-8 ||
      h > 48 + 1e-8 ||
      Math.abs(center.x) > 80 ||
      Math.abs(center.z) > 80
    )
      return { problem: 'bounds' }
    const obj: Part = {
      ...this.frame,
      kind,
      x: clean(center.x),
      z: clean(center.z),
      y: level,
      width: clean(w),
      length: clean(h),
      outline: local.map((q, i) => ({
        x: fraction((q.x - left) / w - 0.5),
        z: fraction((q.z - top) / h - 0.5),
        ...(field && nodes[i].rail ? { rail: true } : {}),
      })),
    }
    if (this.frame.kind === 'island' && kind !== 'island') {
      delete obj.mount
      delete obj.edgeWidth
      delete obj.color
    }
    if (field || kind === 'island') {
      delete obj.drape
      if (field) obj.surface = surface
      else {
        delete obj.surface
        obj.mount = this.data.soil
        obj.edgeWidth = this.data.beach
      }
      obj.mounds = peaks.map((m) => {
        const q = toContourLocal(obj, m.x, m.z)
        return { ...m, x: clean(q.x), z: clean(q.z) }
      })
      if (!peaks.length) delete obj.mounds
    } else {
      delete obj.mounds
      if (kind === 'inlay') obj.surface = surface
      else delete obj.surface
      if (this.data.drape) obj.drape = true
      else delete obj.drape
    }
    if (!validContour(obj)) return { problem: 'peak' }
    if (obj.drape && !paintSupport(this.course, obj)) return { problem: 'support' }
    const parts = this.course.hole.parts.map((p) => (p.id === obj.id ? obj : p))
    if (!this.source) parts.push(obj)
    if (field && markers && !this.pending) {
      const sites = startAndCup(this.course, obj, this.ids)
      if (!sites) return { part: obj, parts, problem: 'markers' }
      parts.push(...sites)
    }
    if (parts.length > MAX_PARTS) return { problem: 'limit' }
    return { part: obj, parts }
  }
  private restore(state: Version) {
    this.state = state
    this.cache = undefined
    this.missed = false
    this.noCoast = false
    this.noRound = false
    if (state.kind !== 'contour' && (state.kind !== 'island' || this.mode === 'rail')) this.mode = 'rim'
  }
  private record(s: Version) {
    if (this.before.length >= 64) this.before.shift()
    this.before.push(s)
    this.after = []
  }
  private commit(patch: Partial<Version>) {
    if (!this.pending) this.record(this.state)
    this.restore({ ...this.state, ...patch })
  }
  undo() {
    const entry = this.before.pop()
    if (entry) {
      this.after.push(this.data)
      this.restore(entry)
    }
  }
  redo() {
    const entry = this.after.pop()
    if (entry) {
      this.before.push(this.data)
      this.restore(entry)
    }
  }
  change(
    patch: Partial<
      Pick<Version, 'kind' | 'surface' | 'level' | 'markers' | 'drape' | 'soil' | 'beach'>
    >,
  ) {
    if (patch.kind === 'island' && this.state.kind !== 'island' && this.state.level === 0)
      patch.level = -0.19
    else if (
      patch.kind &&
      patch.kind !== 'island' &&
      this.state.kind === 'island' &&
      this.state.level === -0.19
    )
      patch.level = 0
    this.commit(patch)
  }
  /** Unlike the enclosing outline, this follows the inside of a bend.
   * Keep disconnected courses and existing hills intact on a failed fit. */
  coast(seed = this.coastlineSeed++) {
    if (this.data.kind !== 'island') return false
    const nodes = simplify(coastline(this.course, seed), 0.123, 38)
    const peaks = this.data.peaks
    const covers = (p: XZ) => inside(nodes, p.x, p.z)
    if (
      nodes.length < 3 ||
      !simple(nodes) ||
      !peaks.every(covers) ||
      !this.course.faces.every((f) => f.roof || (covers(f.a) && covers(f.b) && covers(f.c)))
    ) {
      this.noCoast = true
      return false
    }
    const before = this.state
    const mode = this.mode
    this.mode = 'rim'
    const patch = { nodes, active: nodes.length - 1, peaks, peak: peaks.length - 1 }
    this.restore({ ...before, ...patch })
    const part = this.plan.part
    this.restore(before)
    if (!part || !withinBounds(part)) {
      this.mode = mode
      this.noCoast = true
      return false
    }
    this.commit(patch)
    return true
  }
  /** Walk the outer support points of the actual decks. The result is a
   * normal editable shoreline, with larger offsets on exposed headlands. */
  wrap() {
    if (this.data.kind !== 'island') return
    const points = this.course.faces.filter((f) => !f.roof).flatMap((f) => [f.a, f.b, f.c])
    if (!points.length) return
    const border = Array.from({ length: 36 }, (_, i) => {
      const d = offset(point(), i * 10, 1)
      const score = (v: Point) => v.x * d.x + v.z * d.z
      const root = points.reduce((best, p) => (score(p) > score(best) ? p : best))
      const radius = 2.06 + 0.37 * Math.sin((i * Math.PI) / 6) + 0.28 * Math.cos((i * Math.PI * 5) / 18)
      return xz(offset(root, i * 10, radius))
    })
    const nodes = simplify(border, 0.065)
    this.mode = 'rim'
    this.commit({ nodes, active: nodes.length - 1, peaks: [], peak: -1 })
  }
  pattern(name: Pattern, focus: Point) {
    const p = this.plan.part ?? this.source
    const frame = p ?? {
      ...this.frame,
      ...focus,
      width: this.data.kind === 'island' ? 9 : this.data.kind === 'contour' ? 5 : 1.72,
      length: this.data.kind === 'island' ? 11 : this.data.kind === 'contour' ? 7 : 2,
    }
    const nodes = preset(name).map((q) => ({ ...xz(toContourWorld(frame, q)), rail: true }))
    this.mode = 'rim'
    this.commit({ nodes, active: nodes.length - 1, peaks: [], peak: -1 })
  }
  switchMode(mode: SculptMode) {
    this.mode =
      this.data.kind === 'contour' || (this.data.kind === 'island' && mode === 'earth') ? mode : 'rim'
    this.missed = false
  }
  seek(n: number) {
    const { nodes, peaks } = this.data
    if (this.mode === 'earth') this.state = { ...this.data, peak: clamp(n, -1, peaks.length - 1) }
    else this.state = { ...this.data, active: clamp(n, 0, nodes.length - 1) }
  }
  add(q: XZ) {
    const { active, nodes, peaks } = this.data
    if (this.mode === 'earth') {
      if (peaks.length >= MAX_MOUNDS) {
        this.missed = true
        return
      }
      this.commit({
        peaks: [...peaks, { ...xz(q), height: this.height, radius: this.radius }],
        peak: peaks.length,
      })
      return
    }
    if (nodes.length >= MAX_KNOTS) {
      this.missed = true
      return
    }
    const out = nodes.slice()
    out.splice(active + 1, 0, { ...xz(q), rail: active < 0 || !!nodes[active]?.rail })
    this.commit({ nodes: out, active: active + 1 })
  }
  move(q: XZ) {
    const { active, nodes, peak, peaks } = this.data
    if (!this.selected) return
    if (this.mode === 'earth')
      this.commit({ peaks: peaks.map((old, i) => (i === peak ? { ...old, ...xz(q) } : old)) })
    else this.commit({ nodes: nodes.map((old, i) => (i === active ? { ...old, ...xz(q) } : old)) })
  }
  adjust(prop: 'radius' | 'height', value: number) {
    this[prop] = value
    const { peaks, peak } = this.data
    if (this.mode === 'earth' && peak >= 0)
      this.commit({ peaks: peaks.map((m, i) => (i === peak ? { ...m, [prop]: value } : m)) })
  }
  rail(index: number) {
    const { nodes } = this.data
    if (!nodes[index]) return
    this.commit({
      nodes: nodes.map((q, i) => (index === i ? { ...q, rail: !q.rail } : q)),
      active: index,
    })
  }
  closeAll() {
    const rail = !this.allClosed
    this.commit({ nodes: this.data.nodes.map((q) => ({ ...q, rail })) })
  }
  get canRound() {
    const { nodes } = this.data
    return nodes.length >= 3 && nodes.some((q, i) => !!q.rail === !!nodes[(i + 1) % nodes.length].rail)
  }
  round() {
    if (!this.canRound) return
    const { nodes, active, peaks } = this.data
    const chosen = nodes[active] ?? nodes[0]
    for (const cut of [0.256, 0.128, 0.064]) {
      const curve = soften(nodes, cut)
      // Thin only over-budget curves. Leave room to insert more vertices by hand.
      const next =
        curve.length <= MAX_KNOTS ? curve : simplify(curve, 0, Math.max(MAX_KNOTS - 8, nodes.length))
      if (next.length > MAX_KNOTS || !simple(next) || !peaks.every((p) => inside(next, p.x, p.z)))
        continue
      const distance2 = (p: XZ) => (chosen.x - p.x) ** 2 + (chosen.z - p.z) ** 2
      const index = next.reduce((best, p, i) => (distance2(p) < distance2(next[best]) ? i : best), 0)
      this.commit({ nodes: next, active: index })
      return
    }
    this.noRound = true
  }
  split() {
    const { active, nodes } = this.data
    if (nodes.length < 2) return
    const a = nodes[active],
      b = nodes[(active + 1) % nodes.length]
    this.add({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 })
  }
  remove() {
    const { active, nodes, peak, peaks } = this.data
    if (this.mode === 'earth' && peak !== -1)
      this.commit({ peaks: peaks.filter((_, i) => i !== peak), peak: peak - 1 })
    if (this.mode === 'rim' && active !== -1)
      this.commit({
        nodes: nodes.filter((_, i) => i !== active),
        active: Math.max(nodes.length > 1 ? 0 : -1, active - 1),
      })
  }
  reset() {
    this.mode = 'rim'
    this.commit({ nodes: [], peaks: [], active: -1, peak: -1 })
  }
  begin(i: number, start: XZ) {
    this.pending = this.state
    if (i >= 0) this.seek(i)
    else if (this.mode === 'rim' && !this.data.nodes.length) this.freehand = [xz(start)]
  }
  extend(q: XZ, gap: number) {
    const a = this.freehand
    if (!a || distance(this.at(q), this.at(a[a.length - 1])) < gap) return
    if (a.length >= 320) this.freehand = simplify(a, gap * 0.41)
    this.freehand!.push(xz(q))
  }
  end(abort = false, gap = 0.02) {
    const previous = this.pending
    if (!previous) return
    if (abort) this.restore(previous)
    else {
      if ((this.freehand?.length ?? 0) > 2) {
        const nodes = simplify(this.freehand!, gap).map((q) => ({ ...q, rail: true }))
        this.commit({ nodes, active: nodes.length - 1 })
      }
      if (previous.nodes !== this.data.nodes || previous.peaks !== this.data.peaks)
        this.record(previous)
    }
    this.pending = undefined
    this.freehand = undefined
    this.cache = undefined
  }
}

/** Accept the same gesture from mouse or touch. Distances are in metres
 * derived from the current plan camera. Changes stay private until release. */
export class SculptGesture {
  private hit = -1
  private anchor: XZ
  private start: XZ
  private tracing = false
  constructor(
    readonly pad: Sculpt,
    first: XZ,
    readonly radius: number,
    private snap: boolean,
  ) {
    const { nodes, peaks } = pad.data
    const points = pad.mode === 'earth' ? peaks : nodes
    this.start = xz(first)
    let best = radius * radius
    for (const [i, p] of points.entries()) {
      const d =
        pad.mode === 'rail'
          ? lineDistance2(first, p, nodes[(i + 1) % nodes.length])
          : (first.x - p.x) ** 2 + (first.z - p.z) ** 2
      if (d < best) {
        best = d
        this.hit = i
      }
    }
    this.anchor = points[this.hit] ?? this.start
    this.tracing = pad.mode === 'rim' && nodes.length === 0
    pad.begin(this.hit, first)
  }
  private fit(q: XZ) {
    if (!this.snap) return q
    return { x: Math.round(q.x * 20) / 20, z: Math.round(q.z * 20) / 20 }
  }
  move(q: XZ) {
    if (this.tracing) this.pad.extend(q, Math.max(0.035, this.radius * 0.21))
    else if (this.hit >= 0 && this.pad.mode !== 'rail')
      this.pad.move(
        this.fit({ x: this.anchor.x + q.x - this.start.x, z: this.anchor.z + q.z - this.start.z }),
      )
  }
  finish(q: XZ, dragged: boolean) {
    const pad = this.pad
    if (pad.mode === 'rail') {
      if (this.hit >= 0) pad.rail(this.hit)
      else pad.missed = true
    } else if (dragged && (this.hit >= 0 || this.tracing)) this.move(q)
    else if (this.hit < 0) pad.add(this.fit(q))
    pad.end(false, Math.max(0.021, this.radius * 0.17))
  }
}
