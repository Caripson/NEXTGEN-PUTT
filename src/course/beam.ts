import { clamp, direction, distance, offset, point, type Part, type Point } from './model'
import { objects } from './objects'

export const standardBeam = { distance: 2.1, rise: 0, radius: 1.55, intensity: 1 }
export type Beam = typeof standardBeam
export const beamLimits: Record<keyof Beam, [number, number]> = {
  distance: [0.05, 24],
  rise: [-12, 12],
  radius: [0.12, 12],
  intensity: [0, 3],
}
export const projector = (p: Part) => {
  const settings = p.lamp ?? standardBeam
  const head = point(p.x, p.y + (p.height ?? objects.spotlight.height) * 0.875, p.z)
  const target = offset(p, p.yaw, settings.distance, 0, settings.rise)
  return { head, target, settings }
}

/** Save a direction and a relative throw so a preset moves and mirrors as
 * one unit. The target sits on the chosen deck even if the lamp is higher. */
export function train(p: Part, target: Point): Partial<Part> {
  const horizontal = distance(p, target)
  const bound = (key: keyof Beam, x: number) => clamp(Math.round(x * 1000) / 1000, ...beamLimits[key])
  return {
    yaw: horizontal < 1e-5 ? p.yaw : Math.round(direction(p, target) * 1000) / 1000,
    lamp: {
      ...(p.lamp ?? standardBeam),
      distance: bound('distance', horizontal),
      rise: bound('rise', target.y - p.y),
    },
  }
}
