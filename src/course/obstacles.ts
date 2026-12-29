import { drivePlan } from './motion'
import { isClockwork, orbitRadius, pendulumFrame } from './kinematics'
import { DEG, offset, passageTools, type Part, type Kind, type Point } from './model'

export const isPassage = (kind: Kind) => (passageTools as readonly Kind[]).includes(kind)
export const isRotating = (kind: Kind) => kind === 'rotor' || kind === 'turnstile'
export const isMovingTool = (kind: Kind) =>
  isClockwork(kind) || isRotating(kind) || kind === 'gate' || kind === 'slider'
export const hasCustomBody = (kind: Kind) => isPassage(kind) || kind === 'wedge' || kind === 'bumper'

/** x and z are expressed locally looking through the arch. Width and height
 * specify free space between the jambs and peak headroom on the centreline. */
export function passage(p: Part) {
  const radius = Math.min(p.length! * 0.49, Math.max(0.12, Math.min(p.height! * 0.295, 0.56)))
  const side = p.width! / 2 + radius
  const half = p.length! / 2
  const at = (x: number, y: number, z: number) => offset(p, p.yaw, z, x, y)
  const jambs = [-side, side].map((x) => ({ a: at(x, 0, -half + radius), b: at(x, 0, half - radius) }))
  const edge = Math.min(0.09, half * 0.5)
  const h = p.height!,
    width = p.width! * 0.5
  // Flat lintels and the cave share the same strip representation. Angles
  // slope down toward the walls, leaving space for a putt on either side.
  const roof: { x0: number; x1: number; y0: number; y1: number }[] = []
  if (p.kind === 'cave') {
    const rise = Math.min(0.43 * h, 0.83 * width)
    for (const sign of [-1, 1]) {
      let x0 = 0,
        y0 = h
      for (const u of [0.25, 0.513, 0.727, 0.877, 0.972, 1]) {
        const x1 = width * u * sign,
          y1 = h - rise * (1 - Math.sqrt(1 - u * u))
        roof.push({ x0, x1, y0, y1 })
        x0 = x1
        y0 = y1
      }
      roof.push({ x0, x1: side * sign, y0, y1: y0 })
    }
  } else roof.push({ x0: -side, x1: side, y0: h, y1: h })
  return { at, side, radius, half, jambs, edge, roof }
}

export const curb = 0.033
export const vertices = (p: Part) =>
  [
    offset(p, p.yaw, -p.length! / 2, -p.width! / 2),
    offset(p, p.yaw, -p.length! / 2, p.width! / 2),
    offset(p, p.yaw, p.length! / 2),
  ] as const

export function insideWedge(p: Part, pos: Point) {
  const x = pos.x - p.x,
    z = pos.z - p.z,
    si = Math.sin(p.yaw * DEG),
    co = Math.cos(p.yaw * DEG)
  const t = (si * x - co * z) / p.length! + 0.5
  return t >= 0 && t <= 1 && Math.abs(co * x + si * z) <= ((1 - t) * p.width!) / 2
}

export const rotorRadius = 0.078
export const gateRadius = 0.105
export const sliderRadius = 0.104
/** Width is the full excursion of the centre. Length is the moving bar's
 * centre-to-centre span. Model, replay and collisions use the same path. */
export const slidePosition = (p: Part, phase: number) =>
  offset(p, p.yaw, 0, (Math.sin(phase * DEG) * p.width!) / 2)
export const slideVelocity = (p: Part, phase: number) =>
  ((Math.cos(phase * DEG) * p.width!) / 2) * p.speed! * DEG
export function moverRadius(p: Part) {
  switch (p.kind) {
    case 'gate':
      return p.height!
    case 'slider':
      return (p.width! + p.length!) * 0.5 + sliderRadius
    case 'shutters':
      return p.width! * 0.5 + p.length!
    case 'orbit':
      if (p.route) return drivePlan(p.route).reach + orbitRadius(p)
      return Math.max(p.width!, p.length!) * 0.5 + orbitRadius(p)
    case 'pendulum': {
      const { arc, radius, arm } = pendulumFrame(p)
      return Math.sin(arc) * arm + radius
    }
    default:
      return p.length! * 0.5
  }
}
