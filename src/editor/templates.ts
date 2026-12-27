import { defaults, newId, part, type Hole } from '../course/model'
import { emptyHole } from './draft'
import { trackSection } from '../course/geometry'

export const starterShapes = ['line', 'bend', 'jump', 'u'] as const
export type Starter = (typeof starterShapes)[number]
export function template(name: string, type: Starter): Hole {
  const h = emptyHole(name)
  h.conditions = { ...defaults('tylosand'), wind: 0 }
  const tee = part('tee', newId())
  const start = { ...part('straight', newId(), 0, 1.3), walls: 7, length: 5.8 }
  h.parts.push(tee, start)
  if (type === 'line') {
    h.parts.push(
      { ...part('straight', newId(), 0, -4.5), length: 4.5, walls: 11 },
      part('cup', newId(), 0, -7.6),
    )
  } else if (type === 'jump') {
    h.conditions = defaults('krabi')
    const ramp = { ...part('ramp', newId(), 0, -4.5), width: 2.4 }
    h.parts.push(
      ramp,
      { ...part('landing', newId(), 0, -8), width: 3.4, length: 5, walls: 11 },
      part('cup', newId(), 0, -11.8),
    )
  } else {
    const curve = {
      ...part('curve', newId(), 0, -4.5),
      turn: type === 'bend' ? 90 : 180,
      length: Math.PI * (type === 'bend' ? 1.4 : 2.8),
    }
    const { center, yaw } = trackSection(curve, 1)
    const end = {
      ...part('straight', newId(), center.x, center.z, 0, yaw),
      length: type === 'u' ? 8 : 4.6,
      walls: 11,
    }
    const pin = trackSection(end, 0.84)
    h.parts.push(curve, end, part('cup', newId(), pin.center.x, pin.center.z))
  }
  return h
}
