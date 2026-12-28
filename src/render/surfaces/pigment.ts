import type { Course, Face } from '../../course/geometry'
import type { Part } from '../../course/model'
import { pigments, type Finish } from '../../course/finishes'
import { finishOf } from '../../course/contour'

export function colour(c: Course, material: Finish, owner: Part) {
  return owner.color ?? (material === 'felt' ? c.hole.conditions.turf : pigments[material])
}
/** Shared by the deck, the short fibres, and diffuse bounce on the ball. */
export function groundColour(c: Course, face: Face, patch?: Part) {
  if (face.roof) return pigments.stone
  const material = finishOf(patch)
  return material && patch ? colour(c, material, patch) : colour(c, face.surface, face.owner)
}
