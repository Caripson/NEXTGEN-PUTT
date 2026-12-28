import type { Course, Face } from '../../course/geometry'
import type { Surface } from '../../course/model'

const palette: Record<Surface, string> = {
  felt: '#448955',
  wood: '#bb875f',
  stone: '#b5b4aa',
  sand: '#eecc86',
  rough: '#749243',
}

/** Shared by the deck, the short fibres, and diffuse bounce on the ball. */
export function groundColour(c: Course, face: Face, patch?: string) {
  if (face.roof) return palette.stone
  if (patch === 'sand') return palette.sand
  return face.owner.color ?? (face.surface === 'felt' ? c.hole.conditions.turf : palette[face.surface])
}
