import { DEG, offset, point, type Point } from '../course/model'
import type { Course } from '../course/geometry'
import { objects, visitDecoration } from '../course/objects'

export interface Composition {
  angle: number
  distance: number
  x: number
  y: number
}
function points(c: Course) {
  const values = new Set<Point>()
  for (const f of c.faces) {
    values.add(f.a)
    values.add(f.b)
    values.add(f.c)
  }
  for (const p of c.hole.parts) if (p.kind === 'island') visitDecoration(p, (q) => values.add(q))
  values.add(c.tee)
  values.add(c.cup)
  values.add(point(c.cup.x, c.cup.y + 2, c.cup.z))
  return [...values]
}

/** Approximate the silhouette of the obstacle between a landmark and the
 * eye. Favour a clear flag and tee without moving or hiding scenery. */
function blocked(c: Course, eye: Point, at: Point) {
  let cost = 0
  const dx = eye.x - at.x,
    dz = eye.z - at.z
  const length = Math.max(0.001, dx * dx + dz * dz)
  for (const p of c.hole.parts) {
    if (p.kind !== 'decor' || !p.decor) continue
    const t = ((p.x - at.x) * dx + (p.z - at.z) * dz) / length
    if (t < 0 || t > 1) continue
    const spec = objects[p.decor],
      height = p.height ?? spec.height
    const y = at.y + t * (eye.y - at.y)
    if (y > p.y + height + 0.28 || y < p.y - 0.18) continue
    const dist = Math.hypot(p.x - at.x - t * dx, p.z - at.z - t * dz)
    const radius = height * spec.radius + 0.27
    if (dist < radius) cost += 0.7 + 0.6 * (1 - dist / radius)
  }
  return cost
}

/** Fit all projected vertices inside the visible CSS rectangle. Shift
 * the lens after projecting, so the outside of an L-shaped bend and the
 * near launch deck receive equal margins despite perspective. */
export function compose(
  c: Course,
  focus: Point,
  elevation: number,
  fov: number,
  viewport: { width: number; height: number },
  area: { width: number; height: number },
  preferred: number,
  auto: boolean,
): Composition {
  const vertices = points(c)
  const sin = Math.sin(elevation),
    cos = Math.cos(elevation)
  const sx = (0.5 * viewport.height) / Math.tan((fov * DEG) / 2)
  const w = Math.max(1, area.width * 0.924),
    h = Math.max(1, area.height * 0.898)
  const horizontal = new Float64Array(vertices.length)
  const vertical = new Float64Array(vertices.length)
  const depths = new Float64Array(vertices.length)
  function frame(angle: number) {
    const u = Math.sin(angle * DEG),
      v = Math.cos(angle * DEG)
    let near = 2
    for (let i = 0; i < vertices.length; i++) {
      const p = vertices[i],
        x = p.x - focus.x,
        z = p.z - focus.z,
        y = p.y - focus.y
      const f = u * x - v * z
      horizontal[i] = sx * (v * x + u * z)
      vertical[i] = -sx * (f * sin + y * cos)
      depths[i] = f * cos - y * sin
      near = Math.max(near, 0.2 - depths[i])
    }
    function bounds(d: number) {
      let x0 = Infinity,
        x1 = -Infinity,
        y0 = Infinity,
        y1 = -Infinity
      for (let i = 0; i < horizontal.length; i++) {
        const s = 1 / (d + depths[i]),
          x = horizontal[i] * s,
          y = vertical[i] * s
        x0 = Math.min(x, x0)
        x1 = Math.max(x, x1)
        y0 = Math.min(y, y0)
        y1 = Math.max(y, y1)
      }
      return {
        x: ((x1 + x0) * 0.5) / viewport.width,
        y: ((y1 + y0) * 0.5) / viewport.height,
        width: (x1 - x0) / w,
        height: (y1 - y0) / h,
      }
    }
    let far = near + 10
    for (let i = 0; i < 8; i++) {
      const b = bounds(far)
      if (Math.max(b.width, b.height) <= 1) break
      far *= 2
    }
    for (let i = 0; i < 12; i++) {
      const mid = (near + far) / 2,
        b = bounds(mid)
      if (Math.max(b.width, b.height) > 1) near = mid
      else far = mid
    }
    const b = bounds(far)
    const eye = offset(focus, angle, -far * cos, 0, far * sin)
    const flag = point(c.cup.x, c.cup.y + 1.63, c.cup.z)
    const cost = blocked(c, eye, flag) + blocked(c, eye, c.cup) * 0.86 + blocked(c, eye, c.tee) * 1.25
    const score = Math.min(b.width, b.height) * 0.88 - Math.abs(angle - preferred) * 0.0022 - cost
    return { angle, distance: far, x: b.x, y: b.y, score }
  }
  let best = frame(preferred)
  if (auto)
    for (let angle = -72; angle <= 72; angle += 8) {
      const option = frame(angle)
      if (option.score > best.score) best = option
    }
  return best
}
