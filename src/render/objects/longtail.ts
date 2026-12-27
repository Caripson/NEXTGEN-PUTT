import { DynamicDrawUsage, Group } from 'three'
import { WATER } from '../../course/geometry'
import { point } from '../../course/model'
import { Art } from '../art'
import { Breakers } from '../coast'

export function hullArt(detail: boolean) {
  const hull = new Art({ mesh: 'teak', box: 'teak', rod: 'teak' })
  const at = (u: number, y: number, side: number) => point(u * 4.85, y, side)
  const curve = (u: number) => Math.pow(Math.abs(u) * 2, 3) * 0.33
  for (let j = 0; j < 20; j++) {
    const t = j / 20 - 0.5,
      u = (j + 1) / 20 - 0.5
    const cross = (s: number, side: number, y: number) => {
      const w = (0.065 + Math.sin((s + 0.5) * Math.PI) ** 0.72 * 0.47) * side
      return at(s, y + curve(s), w * (0.83 + y * 0.45))
    }
    for (const sig of [-1, 1]) {
      const colors = ['#602e25', '#008384', '#f59b27', '#73372a', '#e6803b']
      for (let i = 0; i < 5; i++) {
        const a = i * 0.102 - 0.069,
          b = a + 0.106
        hull.quad(cross(t, sig, a), cross(u, sig, a), cross(u, sig, b), cross(t, sig, b), colors[i])
      }
      hull.beam(cross(t, sig, 0.45), cross(u, sig, 0.45), 0.061, '#4e2e25')
    }
    hull.quad(cross(t, -1, 0.27), cross(u, -1, 0.27), cross(u, 1, 0.27), cross(t, 1, 0.27), '#5a332b')
  }
  for (const x of [-0.32, -0.1, 0.13]) {
    hull.put('box', at(x, 0.45, 0), 0.24, 0.05, 1, '#cf7440')
  }
  for (const side of [-0.45, 0.45]) {
    hull.beam(at(-0.29, 0.34, side), at(-0.31, 1.22, side), 0.034, '#38242b')
    hull.beam(at(0.07, 0.34, side), at(0.12, 1.22, side), 0.034, '#38242b')
    hull.quad(
      at(-0.36, 1.17, side * 1.34),
      at(0.17, 1.17, side * 1.34),
      at(0.17, 1.36, 0),
      at(-0.36, 1.36, 0),
      '#e64923',
      '#ff9d37',
    )
    hull.beam(at(-0.36, 1.175, side * 1.34), at(0.17, 1.175, side * 1.34), 0.043, '#ffd56e')
  }
  hull.put('box', at(-0.43, 0.68, 0), 0.54, 0.41, 0.42, '#293943', 0, 0, 0.24)
  hull.beam(at(-0.41, 0.7, 0), at(-0.98, -0.21, 0), 0.072, '#332d34')
  hull.beam(at(0.45, 0.39, 0), at(0.58, 1.4, 0), 0.14, '#5a3020', 'box')
  hull.beam(at(0.5, 0.8, 0), at(0.55, 1.17, 0), 0.17, '#e81e33', 'box')
  for (let i = 0; i < 6; i++)
    hull.beam(
      at(0.56, 1.19, i * 0.013),
      at(0.48 - i * 0.024, 0.75 + 0.061 * i, 0.044 * i),
      0.063,
      ['#ff3e42', '#ffc32c', '#12bcaf'][i % 3],
      'box',
    )
  hull.put('taper', at(-0.245, 0.77, 0), 0.35, 0.61, 0.32, '#15455f')
  hull.put('orb', at(-0.24, 1.061, 0), 0.214, 0.243, 0.224, '#9b5031')
  hull.put('cone', at(-0.238, 1.195, 0), 0.49, 0.192, 0.49, '#ffb74f')
  if (detail) {
    // Gunwale ties, canopy ribs, motor housing and the raised shaft of a
    // Thai long-tail. Foam is independent of these moving surfaces.
    for (const sign of [-1, 1]) {
      hull.beam(at(-0.45, 0.93, sign * 0.15), at(-0.26, 0.94, sign * 0.15), 0.058, '#374953')
      hull.beam(at(-0.16, 0.91, sign * 0.12), at(-0.36, 0.896, sign * 0.27), 0.066, '#873a1d')
      hull.beam(at(-0.35, 1.19, sign * 0.55), at(0.16, 1.19, sign * 0.55), 0.024, '#58371f')
      for (let i = 0; i < 4; i++) {
        const u = 0.13 - i * 0.155
        hull.beam(at(u, 1.18, sign * 0.6), at(u, 1.36, 0), 0.026, '#502f21')
        hull.beam(at(u, 0.423, sign * 0.49), at(u + 0.016, 0.32, sign * 0.42), 0.038, '#edc290')
      }
    }
    hull.put('box', at(-0.38, 0.503, 0), 0.41, 0.2, 0.39, '#b53522')
    hull.beam(at(-0.433, 0.89, 0), at(-0.593, 1.03, 0), 0.092, '#3f3831')
  }
  return hull
}

interface Voyage {
  size: number
  xRadius: number
  depth: number
  z: number
  phase: number
  rate: number
}

/** The hull rolls around its waterline. The prop wash stays at sea level, with
 * an arc calculated from earlier points of the same voyage at tight turns. */
export function longtail(detail: boolean, { size, xRadius, depth, z, phase, rate }: Voyage) {
  const vessel = new Group()
  const hull = hullArt(detail).build(false)
  const foam = new Breakers()
  for (const side of [-1, 1]) {
    foam.patch(0.25, side * 0.482, -side * 9, 3.8, 0.57, 0.027)
    foam.patch(-1.59, side * 0.786, -side * 16, 3.11, 0.58, 0.021)
  }
  foam.patch(-4.65, 0, 0, 2.4, 0.61, 0.026)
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
    vessel.position.set(xRadius * Math.sin(a), WATER, z + depth * Math.cos(a))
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
      const cx = xRadius * Math.sin(t) - c * size * 2.08
      const cz = z + depth * Math.cos(t) - s * size * 2.08
      const span = Math.max(0.31, Math.min(1.03, (length * velocity(earlier) * 9) / count))
      for (let j = 0; j < 8; j++) {
        const side = j < 4 ? -1 : 1
        const local = (j % 2 ? 1 : -1) * span
        const spread =
          side * (0.83 * size + u * 2.57 - local * 0.236) + (j % 4 < 2 ? 1 : -1) * (0.31 + 0.48 * u)
        p.setXYZ(n * 8 + j, cx + local * c - spread * s, WATER + 0.014, cz + local * s + spread * c)
      }
    }
    p.needsUpdate = true
  }
  update(0)
  return { group, update, vessel, wake }
}
