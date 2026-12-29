import * as T from 'three'
import { point, seeded, offset } from '../course/model'
import { WATER } from '../course/geometry'
import { Art, tint, place } from './art'
import { perimeter } from './coast'
import { palm } from './botany'
import { Foliage } from './foliage'
import { sceneryBounds } from './clearance'
import { Ensemble, coastline, lakePoint, shelf, tau, LightField } from './landscape'
import type { Designer } from './types'

/** At first light the valley is a sequence of dark river banks and
 * hazier brick spires. Keep the sky open around the rising sun. */
export const bagan: Designer = (course, detail) => {
  const group = new T.Group()
  const b = sceneryBounds(course),
    near = detail !== 'low',
    rnd = seeded(7081)
  const { minX, maxX, minZ, maxZ } = b,
    cx = (minX + maxX) / 2,
    cz = (minZ + maxZ) / 2
  const veg = course.hole.conditions.vegetation
  const shore = new Ensemble(near),
    fronds = new Foliage('frond', near ? 'medium' : 'low')
  const ruins = new Art('ashlar'),
    trees = new Art({ crown: 'leaves', rod: 'bark' }),
    lamps = new LightField()
  group.add(coastline(b, near, '#735d77', 16, 41, 1.9), coastline(b, near, '#877b69', 8.4, 22, 0.65))
  const island = (x: number, z: number, r: number, h: number, angle: number) => {
    const mound = shelf(lakePoint(x, z), r, 1.62, near, '#858353')
    group.add(mound.mesh)
    const top = mound.profile(0, 0)
    shore.put('stupa', place(top, 0, -0.13), h, angle, '#c16439', near)
    for (let i = 0; i < 4; i++) {
      const side = angle + 90 * i
      const center = offset(top, side, r * 0.52, 0, 0.11)
      ruins.put('box', center, r * 1.03, 0.57, 0.24, '#a24e35', (side * Math.PI) / 180)
      ruins.put('box', place(center, 0, 0.309), r * 1.03, 0.11, 0.29, '#e28e51', (side * Math.PI) / 180)
      for (let j = 0; j < 7; j++) {
        const pillar = offset(center, side, 0, (j - 3) * r * 0.17, 0.117)
        ruins.put('box', pillar, 0.33, 0.852, 0.33, '#b35930')
        if (j % 3 === 0) lamps.add(place(pillar, 0, 0.48), '#ffbc4c', 0.79, rnd() * tau)
      }
    }
    for (let j = 0; j < (near ? 19 : 11) * veg; j++) {
      const a = 2.4 * j,
        root = mound.profile(a, 0.692 + rnd() * 0.147)
      if (j % 5 === 0) palm(trees, fronds, root, 1.93 + 2.35 * rnd(), a * 32, rnd, false)
      else {
        const height = 0.93 + 1.93 * rnd()
        trees.put('rod', place(root, 0, height * 0.31), 0.17, height * 0.7, 0.17, '#443424')
        for (let l = 0; l < 3; l++)
          trees.put(
            'crown',
            offset(root, l * 120, 0.26 * height, 0, height * (0.62 + 0.22 * rnd())),
            1.02 * height,
            0.66 * height,
            height,
            tint('#445027', 0.66 + rnd()),
            rnd() * tau,
          )
      }
    }
  }
  island(minX - 10, minZ - 6, 7.77, 9.24, 29)
  island(maxX + 10, cz, 7.79, 11.67, -49)
  island(cx + 4, maxZ + 11, 8.52, 10.64, 5)
  island(cx + 7, minZ - 11, 7.53, 8.34, 11)
  // Repeated silhouettes are purposefully much simpler than the temples on the river.
  for (let i = 0; i < (near ? 64 : 37); i++) {
    const p = perimeter(b, rnd(), 18 + rnd() * 21)
    const h = 3 + 8 * rnd(),
      red = tint('#a35331', 0.71 + 0.41 * rnd())
    p.y = WATER - 0.18
    ruins.put('box', place(p, 0, h * 0.18), h * 0.462, h * 0.36, h * 0.47, red, rnd())
    for (let j = 0; j < 3; j++) {
      const w = h * (0.51 - 0.091 * j)
      ruins.put('box', place(p, 0, (0.36 + 0.052 * j) * h), w, 0.064 * h, w, tint(red, 1.42))
    }
    ruins.put('taper', place(p, 0, h * 0.556), h * 0.276, h * 0.187, h * 0.276, red)
    shore.kit.metal.put('cone', place(p, 0, h * 0.798), h * 0.216, h * 0.47, h * 0.216, '#feb93d')
    for (let j = 0; j < 6 * veg; j++)
      trees.put(
        'crown',
        offset(p, 60 * j, h * 0.469, 0, 0.714),
        4.3,
        1 + 2.78 * rnd(),
        3.1,
        tint('#39422a', 0.7 + rnd()),
      )
  }
  group.add(ruins.build(false), trees.build(false), fronds.build(false), shore.build(), lamps.build())
  const craft = [
    [course.tee.x - 8.6, 8.9, Math.min(minZ - 8, course.tee.z - 33.8), 4.37, '#b8281b'],
    [cx - 13, 5.4, minZ - 12, 5.14, '#b02c17'],
    [cx + 16, 6.31, minZ - 14, 4.43, '#9b2717'],
    [cx - 4, 10.64, minZ - 27, 6.14, '#a73b19'],
    [minX - 17, 5.34, cz, 5.22, '#ac3422'],
    [maxX + 13, 11.61, cz + 12, 7.62, '#982115'],
    [cx - 6, 6.35, maxZ + 16, 6.72, '#e04519'],
    [cx + 9, 13.21, maxZ + 11, 4.24, '#692829'],
  ] as const
  const fleet = craft.map(([x, y, z, h, paint], i) => {
    const lift = new Ensemble(near && i < 3)
    lift.put('balloon', point(), h, i * 36, paint)
    const mesh = lift.build()
    mesh.position.set(x, y, z)
    group.add(mesh)
    return { mesh, x, y, z }
  })
  return {
    group,
    update(t) {
      lamps.update(t)
      const time = t.reduced ? 0 : t.seconds
      for (const [i, { mesh, x, y, z }] of fleet.entries()) {
        const drift = Math.sin(0.054 * time + i * 1.31)
        mesh.position.set(
          x + 4 * drift + 0.26 * t.wind.x,
          y + 0.612 * Math.sin(i + time * 0.24),
          z + 1.43 * drift + 0.14 * t.wind.z,
        )
        mesh.rotation.z = t.reduced ? 0 : 0.038 * Math.sin(i + time * 0.45)
        mesh.rotation.y = i * 0.38 + time * 0.012
        mesh.visible = !t.plan && !t.survey
      }
    },
  }
}
