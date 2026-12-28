import { blend, type Point } from '../../course/model'

/** Clip on the CPU before the outline distance test in the fragment shader.
 * A 20 cm brush mark on a long deck should only shade its own neighbourhood.
 * Interpolation stays on the actual triangle, including at the diagonal. */
export function patchWindow(corners: Point[]) {
  const x = corners.map((v) => v.x),
    z = corners.map((v) => v.z)
  const minX = Math.min(...x),
    maxX = Math.max(...x),
    minZ = Math.min(...z),
    maxZ = Math.max(...z)
  function trim(poly: Point[], key: 'x' | 'z', edge: number, sign: number) {
    const output: Point[] = []
    let a = poly.at(-1)!
    for (const b of poly) {
      const d = (a[key] - edge) * sign,
        f = (b[key] - edge) * sign
      if (d * f < 0) output.push(blend(a, b, d / (d - f)))
      if (f >= 0) output.push(b)
      a = b
    }
    return output
  }
  return (a: Point, b: Point, c: Point) => {
    const x0 = Math.min(a.x, b.x, c.x),
      x1 = Math.max(a.x, b.x, c.x)
    const z0 = Math.min(a.z, b.z, c.z),
      z1 = Math.max(a.z, b.z, c.z)
    if (x0 >= maxX || x1 <= minX || z0 >= maxZ || z1 <= minZ) return
    let poly = [a, b, c]
    if (x0 < minX) poly = trim(poly, 'x', minX, 1)
    if (x1 > maxX) poly = trim(poly, 'x', maxX, -1)
    if (z0 < minZ) poly = trim(poly, 'z', minZ, 1)
    if (z1 > maxZ) poly = trim(poly, 'z', maxZ, -1)
    return poly.length > 2 ? poly : undefined
  }
}
