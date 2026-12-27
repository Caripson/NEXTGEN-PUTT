import { DECK, type Course } from '../course/geometry'
import { designBounds } from '../course/objects'
import type { Part } from '../course/model'

/** Generated beaches must stay below even the lowest playable surface.
 * Ignore decorative anchors such as palms rooted at the waterline. */
export function groundShift(c: Course, top: number) {
  let lowest = Infinity
  for (const f of c.faces) if (!f.roof) lowest = Math.min(lowest, f.a.y, f.b.y, f.c.y)
  return Math.min(0, lowest - DECK - 0.02 - top)
}

/** The skyline generates towers under axis-aligned rooftop straights. Err
 * towards an unsupported bridge if a lower playable triangle spans the site. */
export function clearFoundation(c: Course, p: Part) {
  if (p.yaw !== 0 || !p.width || !p.length) return false
  const x = p.x,
    half = p.width * 0.5
  const front = p.z - p.length
  for (const { a, b, c: d, owner } of c.faces) {
    if (owner.id === p.id || Math.min(a.y, b.y, d.y) > p.y - DECK) continue
    if (Math.max(a.x, b.x, d.x) <= x - half || Math.min(a.x, b.x, d.x) >= x + half) continue
    if (Math.max(a.z, b.z, d.z) <= front || Math.min(a.z, b.z, d.z) >= p.z) continue
    return false
  }
  return true
}

/** Leave space for the author's islands and monuments without changing
 * collision bounds or the play camera's zoom. */
export function sceneryBounds(c: Course) {
  return designBounds(c, true)
}
