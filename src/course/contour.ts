import {
  DEG,
  offset,
  part,
  point,
  type Mound,
  type OutlinePoint,
  type Part,
  type Point,
  type Surface,
} from './model'
import { inside, meshInterior, perimeterDistance, triangulate, type XZ } from './triangulate'

export const rectangle: OutlinePoint[] = [
  { x: -0.5, z: 0.5 },
  { x: 0.5, z: 0.5 },
  { x: 0.5, z: -0.5 },
  { x: -0.5, z: -0.5 },
]
export const isPatch = (p: Part) => p.kind === 'inlay' || p.kind === 'sand' || p.kind === 'water'
export const isShape = (p: Part) => p.kind === 'island' || p.kind === 'contour' || isPatch(p)
/** Keep water a hazard, never a rolling material. */
export function finishOf(p?: Part): Surface | 'water' | undefined {
  if (p?.kind === 'inlay') return p.surface ?? 'rough'
  if (p?.kind === 'sand' || p?.kind === 'water') return p.kind
}
export function underfoot(p: Part | undefined, surface: Surface) {
  const coat = finishOf(p)
  return !coat || coat === 'water' ? surface : coat
}
export const knots = (p: Part): OutlinePoint[] =>
  p.outline ?? (p.kind === 'contour' || p.kind === 'island' ? part(p.kind, '').outline! : rectangle)
const width = (p: Part) => p.width ?? (p.kind === 'contour' || p.kind === 'island' ? 5 : 2)
const length = (p: Part) => p.length ?? (p.kind === 'contour' || p.kind === 'island' ? 6 : 2)
const local = (p: Part, q: XZ) => point(width(p) * q.x, 0, length(p) * q.z)
const world = (p: Part, q: Point) => offset(p, p.yaw, -q.z, p.mirror ? -q.x : q.x, q.y)
export const toContourWorld = (p: Part, q: XZ) => world(p, local(p, q))
export function toContourLocal(p: Part, x: number, z: number) {
  const c = Math.cos(p.yaw * DEG),
    d = Math.sin(p.yaw * DEG)
  return {
    x: (((x - p.x) * c + (z - p.z) * d) * (p.mirror ? -1 : 1)) / width(p),
    z: ((z - p.z) * c - (x - p.x) * d) / length(p),
  }
}
export function outline(p: Part) {
  return knots(p).map((q) => toContourWorld(p, q))
}
export function inPatch(p: Part, x: number, z: number) {
  const q = toContourLocal(p, x, z)
  if (Math.abs(q.x) > 0.500000001 || Math.abs(q.z) > 0.500000001) return false
  return !p.outline || inside(p.outline, q.x, q.z)
}
export function validContour(p: Part) {
  if (p.drape !== undefined && !isPatch(p)) return false
  if (
    p.kind === 'island' &&
    (p.decor ||
      p.surface ||
      p.drape !== undefined ||
      (p.mount && !['auto', 'sand', 'moss', 'rock'].includes(p.mount)))
  )
    return false
  if (!(p.outline || p.mounds)) return true
  if (!isShape(p)) return false
  const loop = knots(p)
  if (triangulate(loop).length !== loop.length - 2) return false
  if (p.kind !== 'contour') {
    if (loop.some((q) => q.rail !== undefined)) return false
    if (p.kind !== 'island') return !p.mounds
  }
  return (p.mounds ?? []).every((m) => inside(loop, m.x, m.z) && perimeterDistance(loop, m) > 0.0001)
}

/** The boundary stays level. Keep both the height and the derivative of
 * each mound at zero at its perimeter. Clamp its support when resizing the
 * green. Represent a depression with negative height. */
export function effectiveMound(p: Part, m: Mound, loop = knots(p).map((q) => local(p, q))) {
  const centre = local(p, m)
  const radius = Math.min(m.radius, 0.962 * perimeterDistance(loop, centre))
  const height = Math.sign(m.height) * Math.min(Math.abs(m.height), 0.7 * radius)
  return { centre, radius, height }
}
export function contourMesh(p: Part) {
  const points = knots(p).map((q) => local(p, q))
  const boundary = points.length
  const lumps = (p.mounds ?? [])
    .map((m) => effectiveMound(p, m, points))
    .filter((m) => m.radius > 0.012 && m.height !== 0)
  // Concentric rings place samples at the crest, the steepest slopes and
  // the flat edge of each mound, independent of the overall fairway size.
  for (const { centre, radius } of lumps) {
    points.push(centre)
    for (let i = 1; i <= 5; i++) {
      const n = i * 6
      for (let j = 0; j < n; j++)
        points.push(offset(centre, ((j + (i % 2) * 0.5) * 360) / n, (radius * i) / 5))
    }
  }
  for (let i = boundary; i < points.length; i++) {
    const q = points[i]
    let h = 0
    for (const { centre, radius, height } of lumps) {
      const d = ((q.x - centre.x) ** 2 + (q.z - centre.z) ** 2) / (radius * radius)
      if (d < 1) h += height * (1 - d) ** 2
    }
    q.y = h
  }
  const triangles = meshInterior(points, boundary)
  if (!p.mirror) for (const t of triangles) [t[1], t[2]] = [t[2], t[1]]
  return { points: points.map((q) => world(p, q)), triangles, boundary }
}

/** One pass of corner cutting. A rail never closes part of an opening.
 * Retain a vertex at a change between an open and a closed edge. */
export function soften(points: readonly OutlinePoint[], cut = 0.256) {
  return points.flatMap((p, i) => {
    const prev = points[(i + points.length - 1) % points.length],
      next = points[(i + 1) % points.length]
    if (!!prev.rail !== !!p.rail) return [p]
    return [prev, next].map((q) => ({
      ...p,
      x: (1 - cut) * p.x + cut * q.x,
      z: (1 - cut) * p.z + cut * q.z,
    }))
  })
}

/** Normalize a hand-drawn perimeter to the part's local rectangle. */
export function unitOutline(points: readonly XZ[]): OutlinePoint[] {
  const x = points.map((q) => q.x),
    z = points.map((q) => q.z)
  const left = Math.min(...x),
    top = Math.min(...z)
  const w = Math.max(...x) - left || 1,
    h = Math.max(...z) - top || 1
  return points.map((p) => ({ x: (p.x - left) / w - 0.5, z: (p.z - top) / h - 0.5 }))
}
