import * as T from 'three'
import { finishOf, outline } from '../../course/contour'
import type { Course } from '../../course/geometry'
import { area } from '../../course/triangulate'

/** One auxiliary mirror per hole, even for an imported course with many
 * painted pools and decks. Prefer water over timber, then the largest flat
 * reflecting area. Uneven ground fades to its material's own sky response. */
export function reflectingSurface(c: Course, wet = c.hole.conditions.weather === 'rain') {
  const weights = new Map<number, number>()
  const add = (y: number, weight: number) => {
    const plane = Math.round(y * 100) / 100
    weights.set(plane, (weights.get(plane) ?? 0) + weight)
  }
  let pool = false
  const patches = []
  for (const p of c.hole.parts) {
    const finish = finishOf(p)
    if (finish !== 'water' && finish !== 'wood' && !(wet && finish === 'stone')) continue
    const support = c.coatings.get(p.id)
    if (p.drape && !support) continue
    if (finish === 'water') pool = true
    const loop = outline(p)
    // Use the area of the actual brush stroke, without the empty corners of
    // its bounding rectangle. Mesh and physics can share a sloping support.
    add(
      support?.y ?? p.y,
      Math.abs(area(loop)) * (finish === 'water' ? 18 : finish === 'wood' ? 1 : 0.27),
    )
    patches.push(loop)
  }
  for (const { a, b, c: third, roof, surface } of c.faces) {
    if (roof || (!wet && surface !== 'wood')) continue
    if (Math.max(Math.abs(b.y - a.y), Math.abs(third.y - a.y)) > 0.04) continue
    const size = Math.abs((b.x - a.x) * (third.z - a.z) - (b.z - a.z) * (third.x - a.x)) * 0.5
    add(a.y, size * (surface === 'wood' ? 1 : 0.27))
  }
  let level: number | undefined
  let best = 0
  for (const [y, size] of weights)
    if (size > best) {
      level = y
      best = size
    }

  // Include all triangles that can sample this plane, even the sloped
  // approaches where the shader blends gently to the material response.
  const extent = new T.Box2()
  const at = new T.Vector2()
  if (level !== undefined) {
    for (const { a, b, c: third, roof, surface } of c.faces) {
      if (roof || (surface !== 'wood' && !(wet && surface === 'stone'))) continue
      if (Math.min(a.y, b.y, third.y) > level + 0.18 || Math.max(a.y, b.y, third.y) < level - 0.18)
        continue
      extent.expandByPoint(at.set(a.x, a.z))
      extent.expandByPoint(at.set(b.x, b.z))
      extent.expandByPoint(at.set(third.x, third.z))
    }
    for (const loop of patches) for (const { x, z } of loop) extent.expandByPoint(at.set(x, z))
  }
  return { level, pool, wet, extent }
}

/** Limit the mirror pass to texels its consumers can reach. Projection and
 * scissor refer to the same image, including while it is reused. Keep space
 * for normal-map ripple (0.3 × .146 UV), the five-tap blur and filtering. */
export class Footprint {
  private corners = Array.from({ length: 4 }, () => new T.Vector4())
  private cut = new T.Vector4()
  project(rect: T.Vector4, bounds: T.Box2, level: number, m: T.Matrix4, width: number, height: number) {
    if (bounds.isEmpty()) return false
    const { min, max } = bounds
    const p = this.corners
    p[0].set(min.x, level, min.y, 1).applyMatrix4(m)
    p[1].set(max.x, level, min.y, 1).applyMatrix4(m)
    p[2].set(max.x, level, max.y, 1).applyMatrix4(m)
    p[3].set(min.x, level, max.y, 1).applyMatrix4(m)
    let left = Infinity,
      right = -Infinity,
      bottom = Infinity,
      top = -Infinity
    function include(v: T.Vector4) {
      const x = width * (0.5 + (0.5 * v.x) / v.w)
      const y = height * (0.5 + (0.5 * v.y) / v.w)
      left = Math.min(left, x)
      right = Math.max(right, x)
      bottom = Math.min(bottom, y)
      top = Math.max(top, y)
    }
    // Clip the projected rectangle against the eye before dividing by w.
    // Behind-camera corners can otherwise fold into the visible half.
    const near = 0.009
    for (let i = 0; i < 4; i++) {
      const a = p[i],
        b = p[(i + 1) % 4]
      if (a.w >= near) include(a)
      if (a.w >= near !== b.w >= near) include(this.cut.lerpVectors(a, b, (near - a.w) / (b.w - a.w)))
    }
    const padX = 0.045 * width + 10,
      padY = 0.045 * height + 10
    left = Math.max(0, Math.floor(left - padX))
    right = Math.min(width, Math.ceil(right + padX))
    bottom = Math.max(0, Math.floor(bottom - padY))
    top = Math.min(height, Math.ceil(top + padY))
    if (left >= right || bottom >= top) return false
    rect.set(left, bottom, right - left, top - bottom)
    return true
  }
}
