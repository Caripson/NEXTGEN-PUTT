import { weatherFor } from '../../course/weather'
import * as T from 'three'
import { finishOf, outline } from '../../course/contour'
import { R, type Course } from '../../course/geometry'
import type { Point } from '../../course/model'
import { area } from '../../course/triangulate'
import { terraces } from '../clearance'

/** One auxiliary mirror per hole, even for an imported course with many
 * painted pools and decks. Prefer water over timber, then the largest flat
 * reflecting area. Uneven ground fades to its material's own sky response. */
export function reflectingSurface(c: Course, wet = weatherFor(c.hole.conditions) === 'rain') {
  const weights = new Map<number, number>()
  const flat = new Set<number>()
  // A thin film on short pile only needs a reflection pass in the
  // presence of bright neon. Dry felt, rough and sand stay diffuse.
  const neon =
    wet &&
    (c.hole.parts.some((p) => p.kind === 'decor' && p.decor === 'neonSign') ||
      [...terraces(c).values()].some((sides) => sides.length))
  const add = (y: number, weight: number) => {
    const plane = Math.round(y * 100) / 100
    weights.set(plane, (weights.get(plane) ?? 0) + weight)
  }
  let pool = false
  const patches: { loop: ReturnType<typeof outline>; y: number }[] = []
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
    patches.push({ loop, y: support?.y ?? p.y })
    flat.add(Math.round((support?.y ?? p.y) * 100) / 100)
  }
  for (const { a, b, c: third, roof, surface } of c.faces) {
    if (roof || (!wet && surface !== 'wood')) continue
    const rise = Math.max(Math.abs(b.y - a.y), Math.abs(third.y - a.y))
    if (rise > 0.04) continue
    // A ramp consists of many short triangles. Use its ends to grow
    // the footprint, never to create a mirror at each intermediate height.
    if (neon && rise < 0.0005) flat.add(Math.round(a.y * 100) / 100)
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
  function footprint(level: number) {
    const extent = new T.Box2()
    const at = new T.Vector2()
    for (const { a, b, c: third, roof, surface } of c.faces) {
      if (
        roof ||
        (surface !== 'wood' && !(wet && surface === 'stone') && !(neon && surface === 'felt'))
      )
        continue
      if (Math.min(a.y, b.y, third.y) > level + 0.18 || Math.max(a.y, b.y, third.y) < level - 0.18)
        continue
      extent.expandByPoint(at.set(a.x, a.z))
      extent.expandByPoint(at.set(b.x, b.z))
      extent.expandByPoint(at.set(third.x, third.z))
    }
    for (const { loop, y } of patches)
      if (Math.abs(y - level) < 0.18) for (const { x, z } of loop) extent.expandByPoint(at.set(x, z))
    return extent
  }
  const extent = level === undefined ? new T.Box2() : footprint(level)
  // Keep the normal single-plane fast path for dry decks and ponds.
  // Multi-storey neon courses have several wet terraces. Reuse a single
  // target and select a nearby horizontal surface at ball height.
  const decks = new Map<number, T.Box2>()
  if (neon && flat.size > 1) {
    // Limit the per-frame walk even on a heavily sculpted import.
    for (const [y] of [...weights]
      .filter(([plane]) => flat.has(plane))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)) {
      const bounds = y === level ? extent : footprint(y)
      if (!bounds.isEmpty()) decks.set(y, bounds)
    }
  }
  return { level, pool, wet, extent, decks }
}

// A jump must not switch off the departure terrace simply because the
// ball is in the air. Choose by distance to the finite deck, not height alone.
export function nearestDeck(decks: ReadonlyMap<number, T.Box2>, ball: Point) {
  let best = Infinity,
    level: number | undefined
  for (const [y, bounds] of decks) {
    const dx = Math.max(0, bounds.min.x - ball.x, ball.x - bounds.max.x)
    const dz = Math.max(0, bounds.min.y - ball.z, ball.z - bounds.max.y)
    const d2 = dx * dx + dz * dz + (ball.y - R - y) ** 2
    if (d2 < best) {
      best = d2
      level = y
    }
  }
  return level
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
