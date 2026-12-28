import { drivePlan, followRoute } from './motion'
import { DEG, clamp, offset, point, type Kind, type Part, type Point } from './model'

export const isClockwork = (kind: Kind) =>
  kind === 'orbit' || kind === 'pendulum' || kind === 'shutters'

/** In the local cross-section, right is positive and forward is the
 * zero-heading direction. All driver phases are degrees, rates degrees/s. */
const vector = (p: Part, across: number, along = 0, up = 0) => offset(point(), p.yaw, along, across, up)
export interface MovingBar {
  a: Point
  b: Point
  radius: number
  velocity: Point
}
export function leaves(p: Part, phase: number) {
  const rate = p.speed! * DEG,
    a = phase * DEG
  const gap = p.width! * (1 - Math.cos(a)) * 0.25
  const radius = Math.min(0.072, p.length! * 0.28)
  const speed = p.width! * Math.sin(a) * rate * 0.25
  const leaf = (sign: number): MovingBar => ({
    a: offset(p, p.yaw, 0, sign * (gap + radius)),
    b: offset(p, p.yaw, 0, sign * (gap + p.length! - radius)),
    radius,
    velocity: vector(p, sign * speed),
  })
  return [leaf(-1), leaf(1)] as const
}

export const orbitRadius = (p: Part) => clamp(p.height! * 0.673, 0.075, 0.36)
export function orbit(p: Part, phase: number): MovingBar {
  if (p.route) {
    const { at, velocity } = followRoute(p, phase)
    return { a: at, b: at, radius: orbitRadius(p), velocity }
  }
  const rate = p.speed! * DEG,
    a = phase * DEG
  const rx = p.width! * 0.5,
    rz = p.length! * 0.5
  const centre = offset(p, p.yaw, rz * Math.cos(a), rx * Math.sin(a))
  return {
    a: centre,
    b: centre,
    radius: orbitRadius(p),
    velocity: vector(p, rx * rate * Math.cos(a), -rz * rate * Math.sin(a)),
  }
}

/** Angle zero is straight down. The inside of the two pillars defines
 * the maximum usable width. The centre of the bob clears the deck by
 * its radius and the tip never strikes a post. */
export function pendulumFrame(p: Part) {
  const h = p.height!,
    width = p.width!
  const radius = Math.min(0.236, width * 0.113, h * 0.189)
  const post = Math.min(0.096, width * 0.086, h * 0.081)
  const rod = Math.min(0.026, radius * 0.171)
  const arm = h - radius - Math.min(0.008, h * 0.036)
  const arc = Math.asin(Math.min(0.911, (width * 0.5 - radius - 0.22 * post) / arm))
  return { radius, post, rod, arm, arc }
}
export function pendulum(p: Part, phase: number) {
  const frame = pendulumFrame(p)
  const { arc, arm } = frame
  const angle = arc * Math.sin(phase * DEG)
  const angular = arc * p.speed! * DEG * Math.cos(phase * DEG)
  const dx = arm * Math.sin(angle),
    drop = arm * Math.cos(angle)
  const axle = offset(p, p.yaw, 0, 0, p.height!)
  const centre = offset(axle, p.yaw, 0, dx, -drop)
  const velocity = vector(p, angular * drop, 0, angular * dx)
  return { ...frame, axle, centre, angle, velocity }
}

export function maximumDriveArm(p: Part) {
  switch (p.kind) {
    case 'shutters':
      return p.width! * 0.25
    case 'orbit':
      if (p.route) return drivePlan(p.route).arm
      return Math.max(p.width!, p.length!) * 0.5
    case 'slider':
      return p.width! * 0.5
    case 'pendulum': {
      const { arc, arm } = pendulumFrame(p)
      return arc * arm
    }
    case 'gate':
      return p.height!
    default:
      return p.length! * 0.5
  }
}

/** Exact signed distance to the union of a swinging ball and its round
 * suspension rod. The attachment point is fixed and speed varies linearly
 * along that rod. Shared by the solver and the time ruler in Studio. */
export function pendulumSurface(p: Part, phase: number, b: Point) {
  const { axle, centre, arm, rod, radius, velocity } = pendulum(p, phase)
  const dx = centre.x - axle.x,
    dy = centre.y - axle.y,
    dz = centre.z - axle.z
  const u = clamp(((b.x - axle.x) * dx + (b.y - axle.y) * dy + (b.z - axle.z) * dz) / (arm * arm), 0, 1)
  const d = Math.hypot(b.x - centre.x, b.y - centre.y, b.z - centre.z) - radius
  const x = axle.x + u * dx,
    y = axle.y + u * dy,
    z = axle.z + u * dz
  const toRod = Math.hypot(b.x - x, b.y - y, b.z - z) - rod
  return d <= toRod
    ? { centre, radius, velocity, distance: d }
    : {
        centre: point(x, y, z),
        radius: rod,
        velocity: point(velocity.x * u, velocity.y * u, velocity.z * u),
        distance: toRod,
      }
}
