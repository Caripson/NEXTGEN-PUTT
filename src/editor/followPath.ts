import {
  clamp,
  DEG,
  isArc,
  isBackdrop,
  isTrack,
  normalAngle,
  offset,
  type Hole,
  type Part,
  type Point,
} from '../course/model'
import { floorAt, normalize, planeY, trackSection, type Course } from '../course/geometry'
import { inPath, sameRoute, type PathSource } from './recover'
import { sharedLayer } from './layers'
import { withinBounds } from './selection'

interface Span {
  p: Part
  start: number
  end: number
}
interface Station extends Point {
  yaw: number
  tilt: number
}
interface Anchor {
  original: Part
  station: number
  end?: 'tee' | 'cup'
  forward: number
  across: number
  up: number
  turn: number
}

function local(at: Point, yaw: number, target: Point) {
  const dx = target.x - at.x,
    dz = target.z - at.z
  const sin = Math.sin(yaw * DEG),
    cos = Math.cos(yaw * DEG)
  return { along: sin * dx - cos * dz, side: cos * dx + sin * dz }
}

/** Road distances refer to the centreline in plan, excluding the aprons.
 * A round green starts at its entrance chord. Coordinates beyond the end
 * of the last straight line use the cup's frame. */
function road(parts: Part[]) {
  const tee = parts[0],
    cup = parts.at(-1)!
  const spans: Span[] = []
  let position = local(tee, tee.yaw, parts[1]).along
  for (const p of parts.slice(1, -1).map(normalize)) {
    if (p.kind === 'green') break
    const start = position
    position += p.length!
    spans.push({ p, start, end: position })
  }
  const last = spans.at(-1)!.p
  const total = position + local(trackSection(last, 1).center, cup.yaw, cup).along
  return { spans, total, tee, cup, width: spans[0].p.width! }
}

function frame(span: Span, t: number) {
  const s = trackSection(span.p, t)
  return { ...s.center, yaw: s.yaw, tilt: (s.right.y - s.left.y) / span.p.width! }
}

function nearest(span: Span, part: Part) {
  const { p } = span
  const { along, side } = local(p, p.yaw, part)
  if (!isArc(p)) return clamp(along / p.length!, 0, 1)
  const theta = p.turn! * DEG,
    r = p.length! / theta
  return clamp(Math.atan2(along / r, 1 - side / r) / theta, 0, 1)
}

/** Bind the obstacle centre to the floor it actually touches. A locked
 * obstacle, suspended gate, or ornament keeps its exact world position. */
export function anchors(course: Course, parts: Part[]): Anchor[] {
  const old = road(parts)
  const keep: Anchor[] = []
  for (const p of course.hole.parts) {
    if (p.locked || inPath(p) || isBackdrop(p)) continue
    const support = floorAt(course, p.x, p.z, p.y + 0.065)
    if (!support || Math.abs(planeY(support, p.x, p.z) - p.y) > 0.065) continue
    const span = old.spans.find((s) => s.p.id === support.owner.id)
    if (!span && support.owner.kind !== 'green') continue
    const t = span ? nearest(span, p) : 1
    const d = span ? span.start + t * span.p.length! : old.total
    const end = d <= 0 ? 'tee' : d >= old.total ? 'cup' : undefined
    const base: Station = end ? { ...old[end], tilt: 0 } : frame(span!, t)
    const { along, side } = local(base, base.yaw, p)
    keep.push({
      original: p,
      station: d / old.total,
      end,
      forward: along,
      across: side / old.width,
      up: p.y - base.y - base.tilt * side,
      turn: normalAngle(p.yaw - base.yaw),
    })
  }
  return keep
}

/** Preserve heading relative to the tangent, side as a proportion of the
 * lane width and height above the bank. Obstacles never change dimensions. */
export function followRoad(attached: Anchor[], parts: Part[]) {
  const next = road(parts)
  return attached.map((a) => {
    const d = a.station * next.total
    const span = next.spans.find((s) => s.end >= d)
    const base: Station = a.end
      ? { ...next[a.end], tilt: 0 }
      : span
        ? frame(span, (d - span.start) / span.p.length!)
        : { ...offset(next.cup, next.cup.yaw, d - next.total), yaw: next.cup.yaw, tilt: 0 }
    const side = a.across * next.width
    const pos = offset(base, base.yaw, a.forward, side, a.up + base.tilt * side)
    return { ...a.original, ...pos, yaw: normalAngle(base.yaw + a.turn) }
  })
}

export interface Revision {
  source: Hole
  next: Hole
  moving: Part[]
  omitted: Set<string>
}

const role = (p: Part) => (p.kind === 'bridge' ? 'straight' : isArc(p) ? 'bend' : p.kind)

/** Preserve the identities and local finish of matching spans. If pins
 * have been inserted, match unchanged pieces before assigning the rest
 * by role and relative order. Never regenerate an obstacle or a layer. */
function style(before: Part[], after: Part[], used: Set<string>) {
  const pool = new Set(before)
  const pair = new Map<Part, Part>()
  const match = (p: Part, q: Part) => {
    pair.set(p, q)
    pool.delete(q)
  }
  for (const [i, p] of after.entries()) {
    if (before[i] && pool.has(before[i]) && sameRoute([before[i]], [p])) match(p, before[i])
    else {
      const same = [...pool].find((q) => sameRoute([q], [p]))
      if (same) match(p, same)
    }
  }
  for (const [i, p] of after.entries()) {
    if (pair.has(p)) continue
    let best: Part | undefined
    let min = Infinity
    for (const [j, q] of before.entries()) {
      if (role(q) !== role(p) || !pool.has(q)) continue
      const d = Math.abs(i / (after.length - 1) - j / (before.length - 1))
      if (d < min) {
        min = d
        best = q
      }
    }
    if (best) match(p, best)
  }
  const layer = sharedLayer(before.filter(isTrack))
  return after.map((p, i) => {
    const original = pair.get(p)
    if (!original) {
      let id = 'span-' + i
      for (let j = 1; used.has(id); j++) id = 'span-' + i + '-' + j
      used.add(id)
      return layer ? { ...p, layer, id } : { ...p, id }
    }
    if (sameRoute([original], [p])) return original
    const next = { ...original, ...p, id: original.id }
    if (original.kind === 'bridge') next.kind = 'bridge'
    if (p.rise === undefined) delete next.rise
    return next
  })
}

/** Staging is pure. No edit, regenerated ID or selection enters the undo
 * stack before the entire replacement passes bounds and lock checks. */
export class Rework {
  readonly attached: Anchor[]
  readonly count: number
  readonly mask: Set<string>
  constructor(
    readonly route: PathSource,
    course: Course,
  ) {
    this.attached = anchors(course, route.parts)
    this.count = this.attached.length
    this.mask = new Set(route.parts.map((p) => p.id))
  }
  stage(pieces: Part[], follow: boolean): Revision | undefined {
    const { hole: source, parts } = this.route
    const obstacles = follow ? this.attached : []
    const omitted = new Set([...parts.map((p) => p.id), ...obstacles.map((a) => a.original.id)])
    if (sameRoute(parts, pieces))
      return { source, next: source, omitted, moving: [...parts, ...obstacles.map((a) => a.original)] }
    const moved = obstacles.length ? followRoad(obstacles, pieces) : []
    if (moved.some((p) => !withinBounds(p))) return
    const path = style(parts, pieces, new Set(source.parts.map((p) => p.id)))
    const remap = new Map(moved.map((p) => [p.id, p]))
    const update: Part[] = []
    for (const p of source.parts) {
      if (p === parts[0]) update.push(...path)
      if (!inPath(p)) update.push(remap.get(p.id) ?? p)
    }
    return { source, next: { ...source, parts: update }, omitted, moving: [...path, ...moved] }
  }
}
