import { WATER, type Course } from '../../course/geometry'
import { DEG, offset, type Part } from '../../course/model'
import { baseWidth } from '../../course/objects'
import { Art, place } from '../art'
import { footing, type Root } from '../../course/footing'

export function foundation(c: Course, art: Art, p: Part, roots: Root[]) {
  const base = footing(c, p)
  if (!base) return
  if (typeof base !== 'string') {
    roots.push(base)
    return
  }
  const w = baseWidth(p, base)
  const yaw = p.yaw * DEG
  const depth = p.y - WATER + 0.12
  if (base === 'pier') {
    // A wide pier can extend under the lane. End each pile halfway into
    // the platform so its cap cannot share the playing surface.
    const seat = 0.076
    const pile = depth - seat
    art.put('box', place(p, 0, -seat), w, 0.15, w * 0.79, '#865330', yaw)
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        art.put(
          'rod',
          offset(p, p.yaw, a * w * 0.309, b * w * 0.417, -seat - pile / 2),
          Math.min(w * 0.14, 0.21),
          pile,
          Math.min(w * 0.14, 0.21),
          '#5f3723',
        )
  } else if (base === 'plinth') {
    art.put('block', place(p, 0, -0.58 * depth), w * 0.949, depth * 1.08, w * 0.949, '#ac8a67', yaw)
    art.put('block', place(p, 0, -0.098), w, 0.21, w, '#c59865', yaw)
  }
}
