import {
  DECK,
  WATER,
  cellAt,
  contains,
  patchAt,
  planeY,
  type Course,
  type Face,
  type Wall,
} from '../course/geometry'
import { blend, clamp, distance, mix, point, type Point, type Surface } from '../course/model'

export interface Deck extends Point {
  id: string
  grade: number
  dx: number
  dz: number
  surface: Surface | 'water'
  clearance?: number
}

/** Sample each distinct physical layer at a point. Grade is the steepest
 * grade on the triangle. Clearance is a vertical measurement to the actual
 * underside of a deck or roof, just as in the airborne ball solver. */
export function decks(c: Course, x: number, z: number) {
  const layers: Deck[] = []
  const cell = cellAt(c, x, z)
  if (!cell) return layers
  const overhead: number[] = []
  for (const f of cell.faces) {
    if (!contains(f, x, z)) continue
    const y = planeY(f, x, z)
    overhead.push(y - DECK)
    if (f.roof || layers.some((q) => Math.abs(q.y - y) < 0.00001)) continue
    const patch = patchAt(c, x, y, z)?.kind
    const surface = patch === 'water' || patch === 'sand' ? patch : f.surface
    layers.push({ x, y, z, dx: f.dx, dz: f.dz, id: f.owner.id, grade: Math.hypot(f.dx, f.dz), surface })
  }
  for (const p of layers)
    for (const y of overhead) if (y >= p.y && y - p.y < (p.clearance ?? Infinity)) p.clearance = y - p.y
  return layers.sort((a, b) => b.y - a.y)
}

export function closest(layers: Deck[], preferred?: number) {
  if (!layers.length) return
  if (preferred == null) return layers[0]
  return layers.reduce((best, q) =>
    Math.abs(q.y - preferred) < Math.abs(best.y - preferred) ? q : best,
  )
}

export interface Slice {
  start: number
  end: number
  y0: number
  y1: number
  roof: boolean
  id: string
}

type Span = [number, number]
/** Clip a parameter interval to the half-space f(t)>=0. */
function clip(span: Span, a: number, b: number) {
  if (a < 0 && b < 0) return false
  if (a < 0) span[0] = Math.max(span[0], a / (a - b))
  if (b < 0) span[1] = Math.min(span[1], a / (a - b))
  return span[1] - span[0] > 1e-8
}

function cut(f: Face, a: Point, b: Point) {
  const x = a.x - f.a.x,
    z = a.z - f.a.z
  const s = b.x - f.a.x,
    t = b.z - f.a.z
  const u = x * f.ux + z * f.uz,
    v = x * f.vx + z * f.vz
  const h = s * f.ux + t * f.uz,
    k = s * f.vx + t * f.vz
  const span: Span = [0, 1]
  const eps = 1e-9
  if (
    !clip(span, u + eps, h + eps) ||
    !clip(span, v + eps, k + eps) ||
    !clip(span, 1 - u - v + eps, 1 - h - k + eps)
  )
    return
  const start = span[0],
    end = span[1]
  const y0 = planeY(f, a.x, a.z),
    y1 = planeY(f, b.x, b.z)
  return { start, end, y0: mix(y0, y1, start), y1: mix(y0, y1, end), roof: f.roof, id: f.owner.id }
}

/** Intersect the ruler with the exact rail capsule, including its end caps.
 * Project into the frame of the ruler so a grazing hit needs no division by
 * a nearly parallel line. Moving obstacles are deliberately excluded. */
function barrier(w: Wall, a: Point, ux: number, uz: number, length: number) {
  const x = w.a.x - a.x,
    z = w.a.z - a.z
  const along = x * ux + z * uz,
    across = x * uz - z * ux
  const du = w.vx * ux + w.vz * uz,
    dv = w.vx * uz - w.vz * ux
  const width = Math.hypot(du, dv)
  const r = w.radius
  let lo = Infinity,
    hi = -Infinity
  function disk(cx: number, cy: number) {
    if (Math.abs(cy) > r) return
    const run = Math.sqrt(Math.max(0, r * r - cy * cy))
    lo = Math.min(lo, cx - run)
    hi = Math.max(hi, cx + run)
  }
  disk(along, across)
  disk(along + du, across + dv)
  if (width > 1e-8) {
    const span: Span = [0, 1]
    const axis = (-along * du - across * dv) / width
    const end = axis + (length * du) / width
    const perp = (-along * dv + across * du) / width
    const far = perp + (length * dv) / width
    if (
      clip(span, axis, end) &&
      clip(span, width - axis, width - end) &&
      clip(span, r + perp, r + far) &&
      clip(span, r - perp, r - far)
    ) {
      lo = Math.min(lo, span[0] * length)
      hi = Math.max(hi, span[1] * length)
    }
  }
  if (lo > hi || hi < 0 || lo > length) return
  const start = clamp(lo / length, 0, 1),
    end = clamp(hi / length, 0, 1)
  const at = (d: number) =>
    mix(w.a.y, w.b.y, clamp(((d * length - along) * du - across * dv) * w.invLength2, 0, 1))
  return { start, end, y0: at(start), y1: at(end), height: w.height, id: w.owner.id }
}

/** Exact vertical section. A roof is visible overhead, never counted as
 * playable ground in a gap. Stacked lanes are kept, even if they overlap in plan. */
export function profile(c: Course, a: Point, b: Point) {
  const length = distance(a, b)
  const slices: Slice[] = [],
    rails: NonNullable<ReturnType<typeof barrier>>[] = [],
    gaps: Span[] = []
  let low = Math.min(a.y, b.y),
    high = Math.max(a.y, b.y)
  if (length > 0.0001) {
    const ux = (b.x - a.x) / length,
      uz = (b.z - a.z) / length
    for (const f of c.faces) {
      const segment = cut(f, a, b)
      if (!segment) continue
      slices.push(segment)
      low = Math.min(low, segment.y0 - DECK, segment.y1 - DECK)
      high = Math.max(high, segment.y0, segment.y1)
    }
    for (const w of c.walls) {
      const section = barrier(w, a, ux, uz, length)
      if (!section) continue
      rails.push(section)
      low = Math.min(low, section.y0, section.y1)
      high = Math.max(high, section.y0 + w.height, section.y1 + w.height)
    }
    slices.sort((a, b) => a.start - b.start)
    let covered = 0
    for (const s of slices) {
      if (s.roof) continue
      if (s.start - covered > 1e-6) gaps.push([covered, s.start])
      covered = Math.max(covered, s.end)
    }
    if (1 - covered > 1e-6) gaps.push([covered, 1])
  }
  if (gaps.length) low = Math.min(low, WATER)
  const gap = gaps.reduce((biggest, [s, t]) => Math.max(biggest, (t - s) * length), 0)
  return { length, slices, rails, gaps, gap, low, high, rise: b.y - a.y }
}

/** A single set of evenly-spaced arrows over the visible physical deck. */
export function fallLines(c: Course) {
  const b = c.bounds,
    out: { p: Point; end: Point; grade: number }[] = []
  const step = Math.max(0.31, (b.maxX - b.minX) / 20, (b.maxZ - b.minZ) / 20)
  for (let i = 0; i < 20; i++)
    for (let j = 0; j < 20; j++) {
      const x = b.minX + (i + 0.5) * step,
        z = b.minZ + (j + 0.5) * step
      if (x > b.maxX || z > b.maxZ) continue
      const top = decks(c, x, z)[0]
      if (!top || top.grade < 0.005) continue
      const reach = (0.292 * step) / top.grade
      const p = point(x, top.y + 0.013, z)
      out.push({
        p,
        end: point(x - top.dx * reach, p.y - top.grade * top.grade * reach, z - top.dz * reach),
        grade: top.grade,
      })
    }
  return out
}

export function sample(c: Course, a: Point, b: Point, t: number, prefer?: number) {
  const p = blend(a, b, t),
    layers = decks(c, p.x, p.z)
  const floor = closest(layers, prefer ?? p.y)
  return { layers, floor, p: point(p.x, floor?.y ?? WATER, p.z) }
}
