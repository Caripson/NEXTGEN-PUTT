/** Constrained triangulation of a single, simple boundary in the XZ plane.
 * Keep boundary indices, in particular both ends of a rail or an opening.
 * No browser or drawing dependencies. Also used for the Studio preview. */
export interface XZ {
  x: number
  z: number
}
export type Tri = [number, number, number]
const eps = 1e-10
const side = (a: XZ, b: XZ, c: XZ) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)
export function area(poly: readonly XZ[]) {
  let sum = 0
  for (let i = 1; i < poly.length - 1; i++) sum += side(poly[0], poly[i], poly[i + 1])
  return sum * 0.5
}
export function lineDistance2(p: XZ, a: XZ, b: XZ) {
  const u = b.x - a.x,
    v = b.z - a.z
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * u + (p.z - a.z) * v) / (u * u + v * v || 1)))
  const dx = p.x - a.x - u * t,
    dz = p.z - a.z - v * t
  return dx * dx + dz * dz
}
export function perimeterDistance(poly: readonly XZ[], p: XZ) {
  let d = Infinity
  for (let i = 0; i < poly.length; i++)
    d = Math.min(d, lineDistance2(p, poly[i], poly[(i + 1) % poly.length]))
  return Math.sqrt(d)
}
function intersect(a: XZ, b: XZ, c: XZ, d: XZ) {
  const opposite = (a: number, b: number) => (a > eps && b < -eps) || (b > eps && a < -eps)
  if (opposite(side(a, b, c), side(a, b, d)) && opposite(side(c, d, a), side(c, d, b))) return true
  return (
    lineDistance2(c, a, b) < eps ||
    lineDistance2(d, a, b) < eps ||
    lineDistance2(a, c, d) < eps ||
    lineDistance2(b, c, d) < eps
  )
}
export function simple(poly: readonly XZ[]) {
  const n = poly.length
  if (n < 3 || Math.abs(area(poly)) < 1e-6) return false
  for (let i = 0; i < n; i++) {
    const a = poly[i],
      b = poly[(i + 1) % n],
      c = poly[(i + 2) % n]
    if (lineDistance2(a, b, c) < eps || lineDistance2(c, a, b) < eps) return false
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue
      if (intersect(a, b, poly[j], poly[(j + 1) % n])) return false
    }
  }
  return true
}
export function inside(poly: readonly XZ[], x: number, z: number) {
  let hit = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j],
      b = poly[i]
    if (a.z > z !== b.z > z && x < a.x + ((z - a.z) * (b.x - a.x)) / (b.z - a.z)) hit = !hit
    if (lineDistance2({ x, z }, a, b) < 1e-16) return true
  }
  return hit
}
const inTriangle = (p: XZ, a: XZ, b: XZ, c: XZ) =>
  side(a, b, p) >= -eps && side(b, c, p) >= -eps && side(c, a, p) >= -eps

/** Ear clipping preserves concavities. Vertices on the diagonal count as
 * occupied so adjacent collinear edges remain separate and attachable. */
export function triangulate(poly: readonly XZ[]): Tri[] {
  if (!simple(poly)) return []
  const active = poly.map((_, i) => i)
  if (area(poly) < 0) active.reverse()
  const out: Tri[] = []
  while (active.length > 2) {
    const n = active.length
    for (let i = 0; i < n; i++) {
      const a = active[(i + n - 1) % n],
        b = active[i],
        c = active[(i + 1) % n]
      if (side(poly[a], poly[b], poly[c]) <= eps) continue
      if (
        active.some(
          (k) => k !== a && k !== b && k !== c && inTriangle(poly[k], poly[a], poly[b], poly[c]),
        )
      )
        continue
      out.push([a, b, c])
      active.splice(i, 1)
      break
    }
    if (n === active.length) return []
  }
  return out
}

/** Split the containing triangle or both sides of a shared edge. */
function insert(points: readonly XZ[], tris: Tri[], i: number) {
  const p = points[i]
  for (let j = 0; j < i; j++) {
    const q = points[j]
    if ((p.x - q.x) ** 2 + (p.z - q.z) ** 2 < 1e-8) return
  }
  for (let t = tris.length - 1; t >= 0; t--) {
    const [a, b, c] = tris[t]
    if (!inTriangle(p, points[a], points[b], points[c])) continue
    tris.splice(t, 1)
    if (side(points[a], points[b], p) > eps) tris.push([a, b, i])
    if (side(points[b], points[c], p) > eps) tris.push([b, c, i])
    if (side(points[c], points[a], p) > eps) tris.push([c, a, i])
  }
}
// Flip only an interior diagonal of a strictly convex pair whose opposite
// angles exceed 180 degrees. A tolerance prevents flips between cocircular
// samples on the same height ring.
function improve(a: XZ, b: XZ, c: XZ, d: XZ) {
  if (side(c, d, b) <= eps || side(d, c, a) <= eps) return false
  const x1 = a.x - d.x,
    z1 = a.z - d.z,
    x2 = b.x - d.x,
    z2 = b.z - d.z,
    x3 = c.x - d.x,
    z3 = c.z - d.z
  const e =
    (x1 * x1 + z1 * z1) * (x2 * z3 - z2 * x3) +
    (x2 * x2 + z2 * z2) * (x3 * z1 - z3 * x1) +
    (x3 * x3 + z3 * z3) * (x1 * z2 - z1 * x2)
  return e > eps
}
export function meshInterior(points: readonly XZ[], boundary: number) {
  const tris = triangulate(points.slice(0, boundary))
  if (!tris.length) return tris
  for (let i = boundary; i < points.length; i++) insert(points, tris, i)
  for (let pass = 0; pass < 40; pass++) {
    const pending = new Map<number, number>()
    const used = new Set<number>()
    for (let i = 0; i < tris.length; i++) {
      const q = tris[i]
      for (let j = 0; j < 3; j++) {
        const a = q[j],
          b = q[(j + 1) % 3],
          c = q[(j + 2) % 3]
        const other = pending.get(b * points.length + a)
        if (other === undefined) {
          pending.set(a * points.length + b, i)
          continue
        }
        if (used.has(other)) continue
        const d = tris[other].find((k) => k !== a && k !== b)!
        if (!improve(points[a], points[b], points[c], points[d])) continue
        tris[i] = [c, d, b]
        tris[other] = [d, c, a]
        used.add(i)
        used.add(other)
        break
      }
    }
    if (!used.size) break
  }
  return tris
}
