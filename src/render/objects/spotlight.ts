import { projector } from '../../course/beam'
import { objectTints } from '../../course/objects'
import { v3, tint } from '../art'
import type { Model } from './kit'

/** Hinged hood and lens share the beam's optical axis, including its
 * vertical aim. The post remains plumb when the player drags the target. */
export function spotlight(m: Model) {
  const { p, at, h, solid, metal, beam, detail, filament } = m
  const { head, target, settings } = projector(p)
  const direction = v3(target).sub(v3(head)).normalize()
  const atLens = (t: number) => v3(head).addScaledVector(direction, t * h)
  const base = '#1a2e3b',
    brass = '#dc9854'
  solid(metal, 'round', 0, 0.031, 0, 0.295, 0.062, 0.295, base)
  solid(metal, 'round', 0, 0.072, 0, 0.163, 0.028, 0.163, brass)
  solid(metal, 'round', 0, 0.409, 0, 0.064, 0.709, 0.064, '#31505a')
  solid(metal, 'round', 0, 0.727, 0, 0.126, 0.056, 0.126, base)
  for (const s of [-1, 1]) {
    beam(metal, at(0, 0.719, 0), at(0.118 * s, 0.766, 0), 0.026, base, 'box')
    beam(metal, at(0.118 * s, 0.756, 0), at(0.118 * s, 0.883, 0), 0.026, base, 'box')
    beam(metal, at(0.039 * s, 0.875, 0), at(0.145 * s, 0.875, 0), 0.052, brass)
    if (detail)
      for (const z of [-1, 1])
        solid(metal, 'rod', s * 0.082, 0.071, z * 0.082, 0.023, 0.023, 0.023, '#696771')
  }
  beam(metal, atLens(-0.127), atLens(-0.066), 0.111, '#263643', 'rod')
  beam(metal, atLens(0.08), atLens(-0.088), 0.204, base, 'round')
  beam(metal, atLens(0.056), atLens(0.093), 0.217, brass, 'round')
  if (detail)
    for (let i = 0; i < 5; i++) {
      const z = -0.076 + i * 0.023
      beam(metal, atLens(z), atLens(z + 0.008), 0.221, '#415565', 'round')
    }
  const pigment = tint(p.color ?? objectTints.spotlight!, Math.min(settings.intensity, 1.53))
  beam(filament, atLens(0.092), atLens(0.097), 0.19, pigment, 'round')
}
