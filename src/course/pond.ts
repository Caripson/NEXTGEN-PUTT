import { floorAt, patchAt, planeY, WATER, type Course } from './geometry'
import { outline } from './contour'
import { perimeterDistance } from './triangulate'
import { clamp, type Part, type Point } from './model'

/** Painted water belongs to one deck, even underneath a bridge. A fish
 * follows the water while it moves across slopes and overlapping patches. */
export function pondAt(c: Course, q: Point) {
  const { x, y, z } = q
  const face = floorAt(c, x, z, y + 0.37)
  if (face) {
    const level = planeY(face, x, z)
    const patch = Math.abs(level - y) < 0.37 && patchAt(c, x, level, z)
    if (patch && patch.kind === 'water' && patch.drape)
      return { patch, level, dx: face.dx, dz: face.dz, owner: face.owner }
  }
  const patch = patchAt(c, x, y, z)
  if (patch?.kind === 'water' && !patch.drape) return { patch, level: patch.y, dx: 0, dz: 0 }
}

const borders = new WeakMap<Part, Point[]>()
function shore(p: Part, q: Point) {
  let loop = borders.get(p)
  if (!loop) borders.set(p, (loop = outline(p)))
  return perimeterDistance(loop, q)
}

/** Fade down at a bank instead of projecting the whole body onto dry felt.
 * The cutout and the outline of its supporting green can both form a bank. */
export function swimLevel(c: Course, q: Point, length: number) {
  const spot = pondAt(c, q)
  if (!spot) return
  const edge = Math.min(
    shore(spot.patch, q),
    spot.owner?.kind === 'contour' ? shore(spot.owner, q) : Infinity,
  )
  const visibility = clamp((edge / length - 0.086) * 2.65, 0, 1)
  return { ...spot, visibility }
}
export const isRaisedFish = (p: Part) => p.decor === 'koi' && p.y > WATER + 0.038
