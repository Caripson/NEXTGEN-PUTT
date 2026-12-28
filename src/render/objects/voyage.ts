import { DynamicDrawUsage, Group } from 'three'
import { WATER } from '../../course/geometry'
import { Breakers } from '../coast'

export interface Voyage {
  size: number
  xRadius: number
  depth: number
  z: number
  x?: number
  beam?: number
  stern?: number
  phase: number
  rate: number
}

/** The hull rolls around its waterline. The prop wash stays at sea level, with
 * an arc calculated from earlier points of the same voyage at tight turns. */
export function sail(
  hull: Group,
  foam: Breakers,
  detail: boolean,
  { size, xRadius, depth, z, phase, rate, stern = 2.08, beam = 0.83, x = 0 }: Voyage,
) {
  const vessel = new Group()
  const breakers = foam.build()
  const group = new Group()
  group.add(vessel)
  vessel.add(hull, breakers)
  vessel.scale.setScalar(size)
  const ribbon = new Breakers()
  const count = detail ? 12 : 7
  for (let n = 0; n < count; n++) for (const side of [-1, 1]) ribbon.patch(0, side, 0, 1.77, 0.67, 0)
  const wake = ribbon.build()
  group.add(wake)
  // Registered in the scene at the origin. Its vertices follow the track.
  wake.frustumCulled = false
  const p = wake.geometry.attributes.position
  if ('setUsage' in p) p.setUsage(DynamicDrawUsage)
  // Slow the boat while it turns. Both pose and foam can be reconstructed
  // from a replay clock without advancing a local animation state.
  const heading = (t: number) => t + 0.246 * Math.sin(2 * t)
  const velocity = (t: number) => rate * (1 + 0.492 * Math.cos(2 * t))
  function update(seconds: number) {
    const clock = phase + seconds * rate
    const a = heading(clock)
    const speed = Math.hypot(xRadius * Math.cos(a), depth * Math.sin(a)) * velocity(clock)
    vessel.position.set(x + xRadius * Math.sin(a), WATER, z + depth * Math.cos(a))
    vessel.rotation.y = Math.atan2(depth * Math.sin(a), xRadius * Math.cos(a))
    hull.position.y = -0.018 + 0.035 * Math.sin(seconds * 1.7 + phase)
    hull.rotation.set(
      0.047 * Math.sin(1.63 * seconds + phase),
      0,
      0.025 * Math.cos(1.5 * seconds + phase),
    )
    breakers.material.opacity = 0.29 + Math.min(0.54, speed * 0.46)
    wake.material.opacity = 0.45 * Math.min(1, speed)
    for (let n = 0; n < count; n++) {
      const u = (n + 0.5) / count
      const earlier = clock - 9 * u * rate
      const t = heading(earlier)
      const dx = xRadius * Math.cos(t),
        dz = -depth * Math.sin(t)
      const length = Math.hypot(dx, dz)
      const c = dx / length,
        s = dz / length
      const cx = x + xRadius * Math.sin(t) - c * size * stern
      const cz = z + depth * Math.cos(t) - s * size * stern
      const span = Math.max(0.31, Math.min(1.03, (length * velocity(earlier) * 9) / count))
      for (let j = 0; j < 8; j++) {
        const side = j < 4 ? -1 : 1
        const local = (j % 2 ? 1 : -1) * span
        const spread =
          side * (beam * size + u * 2.57 - local * 0.236) + (j % 4 < 2 ? 1 : -1) * (0.31 + 0.48 * u)
        p.setXYZ(n * 8 + j, cx + local * c - spread * s, WATER + 0.014, cz + local * s + spread * c)
      }
    }
    p.needsUpdate = true
  }
  update(0)
  return { group, update, vessel, wake }
}
