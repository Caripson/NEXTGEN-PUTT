import { WATER, floorAt, type Course } from '../../course/geometry'
import { DEG, offset, type Part } from '../../course/model'
import { objects } from '../../course/objects'
import { Art, place } from '../art'

/** Automatically seat new trees and buildings beside a raised lane. Older
 * files keep the author's original anchors until a base is explicitly chosen. */
export function foundation(c: Course, art: Art, p: Part) {
  const kind = p.decor
  if (!kind || !p.mount || p.mount === 'none' || p.y <= WATER + 0.015) return
  const def = objects[kind]
  let base = p.mount
  if (base === 'auto') {
    if (def.floating || floorAt(c, p.x, p.z, p.y + 0.02) || kind === 'lantern') return
    base =
      def.group === 'details' || def.group === 'waterfront' || kind === 'redHouse'
        ? 'pier'
        : def.group === 'buildings'
          ? 'plinth'
          : 'sand'
  }
  const h = p.height ?? def.height
  let r = h * def.radius
  if (def.group === 'nature' && !['reeds', 'flowers', 'agave', 'fern', 'hedge'].includes(kind))
    r = Math.min(r, h * 0.235)
  const w = Math.max(0.24, r * 2.08)
  const yaw = p.yaw * DEG
  const depth = p.y - WATER + 0.12
  if (base === 'pier') {
    art.put('box', place(p, 0, -0.076), w, 0.15, w * 0.79, '#865330', yaw)
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        art.put(
          'rod',
          offset(p, p.yaw, a * w * 0.309, b * w * 0.417, -depth / 2),
          Math.min(w * 0.14, 0.21),
          depth,
          Math.min(w * 0.14, 0.21),
          '#5f3723',
        )
  } else if (base === 'plinth') {
    art.put('block', place(p, 0, -0.58 * depth), w * 0.949, depth * 1.08, w * 0.949, '#ac8a67', yaw)
    art.put('block', place(p, 0, -0.098), w, 0.21, w, '#c59865', yaw)
  } else {
    art.put('orb', place(p, 0, -depth * 0.79), w * 1.41, depth * 1.57, w * 1.53, '#e1ba7a', yaw)
    for (let i = 0; i < 9; i++) {
      const k = i % 3 ? 0.26 : 0.356
      art.put(
        'clod',
        offset(p, p.yaw + i * 40, r * 0.97, 0, -depth * 0.38),
        w * k,
        depth * 0.53,
        w * k,
        '#987f65',
        i,
      )
    }
  }
}
