import { planeY, type Course, type Face } from '../../course/geometry'
import { blend, type Part, type Point } from '../../course/model'
import { isPassage } from '../../course/obstacles'

interface Panel {
  face: Face
  a: Point
  b: Point
  c: Point
}
interface Bounds {
  left: number
  right: number
  back: number
  front: number
}
interface Piece extends Bounds {
  face: Face
}
const tolerance = 1e-7
const overlaps = (a: Bounds, b: Bounds) =>
  a.right > b.left + tolerance &&
  b.right > a.left + tolerance &&
  a.front > b.back + tolerance &&
  b.front > a.back + tolerance

const cross = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)

/** Subtract one triangle from a convex polygon. Save the part outside
 * each edge, and pass only its inside to the next half-space. A mere
 * contact must not fragment the adjoining lane. */
function subtract(polygon: Point[], cover: Face) {
  const edges = [cover.a, cover.b, cover.c]
  const sign = Math.sign(cross(cover.a, cover.b, cover.c))
  const result: Point[][] = []
  let inside = polygon
  for (let i = 0; i < 3; i++) {
    const a = edges[i],
      b = edges[(i + 1) % 3]
    const below: Point[] = [],
      above: Point[] = []
    for (let j = 0; j < inside.length; j++) {
      const p = inside[j],
        q = inside[(j + 1) % inside.length]
      const u = cross(a, b, p) * sign,
        v = cross(a, b, q) * sign
      if (u >= -tolerance) above.push(p)
      if (u <= tolerance) below.push(p)
      if ((u > tolerance && v < -tolerance) || (u < -tolerance && v > tolerance)) {
        const cut = blend(p, q, u / (u - v))
        above.push(cut)
        below.push(cut)
      }
    }
    if (above.length < 3) return [polygon]
    if (below.length >= 3) result.push(below)
    inside = above
  }
  return result
}

/** A straight can extend into a round green. The collision solver gives
 * the first deck priority at equal height. Draw that same surface exactly
 * once, on both sides. Retain the original faces for physics, painting
 * and collision queries. Distinct floors of a bridge never mask each other. */
export function exposedDeck(course: Course) {
  const groups = new Map<Part, Bounds & { pieces: Piece[] }>()
  for (const face of course.faces) {
    const { a, b, c, owner } = face
    if (face.roof && isPassage(owner.kind)) continue
    const piece = {
      face,
      left: Math.min(a.x, b.x, c.x),
      right: Math.max(a.x, b.x, c.x),
      back: Math.min(a.z, b.z, c.z),
      front: Math.max(a.z, b.z, c.z),
    }
    const group = groups.get(owner)
    if (!group) groups.set(owner, { ...piece, pieces: [piece] })
    else {
      group.pieces.push(piece)
      group.left = Math.min(group.left, piece.left)
      group.right = Math.max(group.right, piece.right)
      group.back = Math.min(group.back, piece.back)
      group.front = Math.max(group.front, piece.front)
    }
  }
  const panels: Panel[] = []
  const earlier: (Bounds & { pieces: Piece[] })[] = []
  for (const group of groups.values()) {
    const candidates = earlier.filter((other) => overlaps(group, other))
    for (const piece of group.pieces) {
      const { face } = piece
      const { a, b, c } = face
      if (!candidates.length) {
        panels.push({ face, a, b, c })
        continue
      }
      let polygons = [[a, b, c]]
      for (const other of candidates) {
        if (!polygons.length || !overlaps(piece, other)) continue
        for (const cut of other.pieces) {
          if (!polygons.length) break
          const f = cut.face
          if (
            !overlaps(piece, cut) ||
            Math.abs(f.dx - face.dx) > tolerance ||
            Math.abs(f.dz - face.dz) > tolerance ||
            Math.abs(planeY(f, a.x, a.z) - a.y) > tolerance
          )
            continue
          polygons = polygons.flatMap((poly) => subtract(poly, f))
        }
      }
      for (const poly of polygons)
        for (let i = 1; i + 1 < poly.length; i++) {
          if (Math.abs(cross(poly[0], poly[i], poly[i + 1])) < 1e-9) continue
          panels.push({ face, a: poly[0], b: poly[i], c: poly[i + 1] })
        }
    }
    earlier.push(group)
  }
  return panels
}

/** One side wall per exposed interval. At a T junction one long edge
 * meets just part of another, so cancelling pairs of identical endpoints
 * leaves duplicate fascias. Sweep along each 3D line, counting which side
 * has a deck. This works for either winding and for a sloping approach. */
export function deckBoundary(panels: readonly Panel[]) {
  type Corner = { p: Point; delta: number }
  const lines = new Map<string, Map<number, Corner>>()
  const snap = (n: number) => Math.round(n * 100000)
  function edge(a: Point, b: Point, side: number) {
    const dx = b.x - a.x,
      dz = b.z - a.z
    const alongX = Math.abs(dx) >= Math.abs(dz)
    const length = alongX ? dx : dz
    if (Math.abs(length) < 1e-7) return
    const u = alongX ? a.x : a.z
    const heading = (alongX ? dz : dx) / length,
      grade = (b.y - a.y) / length
    const base = (alongX ? a.z : a.x) - u * heading
    const key = [alongX ? 1 : 0, snap(heading), snap(grade), snap(base), snap(a.y - u * grade)].join(
      '/',
    )
    const line = lines.get(key) ?? new Map<number, Corner>()
    if (!line.size) lines.set(key, line)
    const change = (x: number, p: Point, delta: number) => {
      const index = snap(x)
      const event = line.get(index)
      if (event) event.delta += delta
      else line.set(index, { p, delta })
    }
    change(u, a, side)
    change(u + length, b, -side)
  }
  for (const { a, b, c } of panels) {
    const side = Math.sign(cross(a, b, c))
    edge(a, b, side)
    edge(b, c, side)
    edge(c, a, side)
  }
  const boundary: [Point, Point][] = []
  for (const line of lines.values()) {
    const points = [...line].filter(([, e]) => e.delta).sort(([u], [v]) => u - v)
    let side = 0
    for (let i = 0; i < points.length - 1; i++) {
      const { p, delta } = points[i][1]
      side += delta
      if (side) {
        const q = points[i + 1][1].p
        boundary.push(side > 0 ? [p, q] : [q, p])
      }
    }
  }
  return boundary
}
