import { DEG, type Part } from './model'
import { objects } from './objects'
import { drivePoint, followRoute, routeYaw } from './motion'

export const isAnimal = (p: Part) =>
  p.kind === 'decor' && (p.decor === 'koi' || p.decor === 'butterfly')
export const canRoute = (p: Part) => p.kind === 'orbit' || isAnimal(p)
export const cruise = (p: Part) => (p.decor === 'butterfly' ? 60 : 36)
export const animalHeight = (p: Part) => objects[p.decor ?? 'koi'].height
export const animalRadius = (p: Part) => 0.56 * (p.height ?? animalHeight(p))

/** Position on the surface underneath a butterfly or above a fish. Neither
 * ever belongs to the moving collision list. Overrides use local metres. */
export function animalPose(p: Part, seconds: number) {
  const speed = p.speed ?? cruise(p)
  const phase = (p.phase ?? 0) + seconds * speed
  const facing = (yaw: number) => p.yaw + (p.mirror ? -yaw : yaw) + (speed < 0 ? 180 : 0)
  if (p.route)
    return {
      at: followRoute(p, phase).at,
      yaw: facing(routeYaw(p.route, phase)),
    }
  const butterfly = p.decor === 'butterfly'
  const rx = butterfly ? 0.62 : 0.49
  const rz = butterfly ? 0.56 : 1.04
  const a = phase * DEG
  const x = rx * Math.sin(a),
    z = -rz * Math.cos(a)
  return {
    at: drivePoint(p, { x, z }),
    yaw: facing(Math.atan2(rx * Math.cos(a), -rz * Math.sin(a)) / DEG),
  }
}
export function animalPath(p: Part) {
  const period = 360 / (p.speed || cruise(p))
  return Array.from(
    { length: 61 },
    (_, i) => animalPose({ ...p, speed: p.speed || cruise(p) }, (period * i) / 60).at,
  )
}
export const hover = (p: Part) =>
  p.decor === 'butterfly' ? 0.36 + (p.height ?? animalHeight(p)) * 1.12 : 0
