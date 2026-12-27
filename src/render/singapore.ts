import * as T from 'three'
import { clearFoundation } from './clearance'
import { WATER } from '../course/geometry'
import { point, seeded, type Point } from '../course/model'
import { Art, glow, place, radialTexture, tint } from './art'
import { clump } from './props'
import type { Designer } from './types'

/** Painted ribbons of office lights are instanced along each facade. */
export const singapore: Designer = (course, detail) => {
  const group = new T.Group(),
    city = new Art(),
    lights = new Art(),
    roof = new Art(),
    rnd = seeded(70023)
  const { minX, maxX, minZ, maxZ } = course.bounds
  const veg = course.hole.conditions.vegetation
  const high = detail !== 'low'
  function tower(p: Point, h: number, w: number, d: number, close = false) {
    const dark = tint(
      ['#1a2954', '#343668', '#332b52', '#1a4460'][Math.floor(rnd() * 4)],
      0.57 + rnd() * 0.79,
    )
    const neon = ['#fc7ca7', '#52ecf2', '#75c5fa', '#ffc564'][Math.floor(rnd() * 4)]
    city.put('box', place(p, 0, h * 0.5), w, h, d, dark)
    const top = place(p, 0, h - 0.3)
    const spacing = close ? 0.43 : high ? 0.77 : 1.04
    for (const s of [-1, 1]) {
      const across = 4
      for (let j = 1; j < h / spacing - 0.5; j++) {
        const color = rnd() > 0.55 ? '#fcd39c' : '#79e5fc'
        for (let i = 0; i < across; i++) {
          const u = (i + 0.5) / across - 0.5
          if (rnd() > 0.5)
            lights.put(
              'box',
              place(p, w * u, j * spacing, s * d * 0.5),
              w * 0.194,
              spacing * 0.36,
              0.035,
              tint(color, 0.26 + rnd() * 0.74),
            )
          if (rnd() > 0.55)
            lights.put(
              'box',
              place(p, s * w * 0.5, j * spacing, d * u),
              0.031,
              spacing * 0.36,
              d * 0.193,
              tint(color, 0.19 + rnd() * 0.81),
            )
        }
      }
      city.put('box', place(p, s * (w * 0.5 - 0.09), h * 0.5), 0.18, h, d + 0.18, '#415373')
      if (rnd() > 0.53) lights.put('box', place(p, s * w * 0.5, h * 0.5, d * 0.5), 0.086, h, 0.17, neon)
    }
    lights.put('box', top, w + 0.1, 0.071, d + 0.1, neon)
    if (!close) {
      city.put('box', place(top, 0, 0.68), w * 0.66, 1.18, d * 0.7, dark)
      if (rnd() < 0.48) {
        city.put('rod', place(top, 0, 1.46), 0.067, 2.77, 0.067, '#33344d')
        lights.put('orb', place(top, 0, 2.88), 0.17, 0.17, 0.17, '#ff424e')
      }
    }
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const x = s > 0 ? maxX + 11.43 + rnd() * 14 : minX - 11.12 - rnd() * 12
      tower(point(x, WATER, maxZ + 18 - i * 5.87), 6 + rnd() * 17, 3.54 + rnd() * 3, 3.38 + rnd() * 2)
    }
    for (let i = 0; i < 12; i++) {
      const z = s === 1 ? maxZ + 24 + rnd() * 12 : minZ - 27 - rnd() * 17
      tower(point(5.69 * i - 34, WATER, z), 6 + rnd() * 20, 4.35 + rnd() * 2, 4.7)
    }
  }
  const bay = point(3.49, WATER, minZ - 21)
  for (const s of [-1, 0, 1]) {
    const p = place(bay, s * 5.1)
    tower(p, 11.67, 3.84, 4.71)
    city.put('box', place(p, 0, 5.82, -2.14), 4.09, 12.4, 0.62, '#9b95ad', 0, 0.12)
  }
  city.put('orb', place(bay, 0.86, 12.49), 21.43, 2.26, 6.34, '#6d6c95')
  lights.put('orb', place(bay, 0.86, 12.94), 20.31, 1.32, 6.17, '#ffc079')
  city.put('box', place(bay, 0.46, 13.43), 14.79, 0.58, 4.45, '#224856')
  const near = course.strips.filter(
    (s) => s.owner.kind === 'straight' && !s.owner.rise && s.owner.y > 1,
  )
  for (const { owner: p } of near) {
    if (!clearFoundation(course, p)) continue
    const base = place(p, 0, -p.y + WATER, -p.length! / 2)
    tower(
      base,
      p.y - WATER - 0.16,
      Math.max(0.5, p.width! - 0.18),
      Math.max(0.5, p.length! - 0.19),
      true,
    )
    for (const s of [-1, 1]) {
      const q = place(p, p.width! * 0.5 * s, 0, -p.length! * 0.5)
      lights.put('box', place(q, 0, 0.14), 0.12, 0.032, p.length!, '#65f6f7')
      roof.put('box', place(q, s * 0.31, -0.23), 0.57, 0.49, p.length!, '#313b60')
      for (let j = 0; j < 12 * veg; j++)
        clump(
          roof,
          place(q, s * 0.35, -0.06, p.length! * (rnd() - 0.5)),
          0.44 + rnd() * 0.24,
          rnd,
          '#3b9767',
          8,
        )
    }
  }
  const map = radialTexture([
    [0, '#ffffff'],
    [0.065, '#fff6b8bf'],
    [0.34, '#ffc47f3a'],
    [1, '#ff964600'],
  ])
  for (let i = 0; i < 20; i++) {
    const p = point(-32 + i * 3.58, 1.05, minZ - 9.78)
    lights.put('orb', p, 0.17, 0.138, 0.17, '#ffdc7f')
    group.add(glow(map, p, '#ff826e', 2.45))
  }
  city.put('box', point(0, 0.63, minZ - 10), 74, 0.61, 1.42, '#454857')
  for (let i = 0; i < 9; i++)
    city.put('box', point(i * 8 - 32, -0.24, minZ - 10), 0.5, 2, 0.8, '#393548')
  const cars = new Art()
  for (let i = 0; i < 15; i++) {
    const p = point(rnd() * 41 - 21, 1.18, minZ - 9.64)
    cars.put('box', p, 0.64, 0.154, 0.31, '#deeaff')
    cars.put('box', place(p, -0.64), 0.33, 0.092, 0.29, '#fa2944')
  }
  const traffic = cars.build(false, false),
    bright = lights.build(false, false)
  group.add(city.build(false), bright, traffic, roof.build())
  return {
    group,
    update(t) {
      const sec = t.reduced ? 0 : t.seconds
      traffic.position.x = ((sec * 3.71) % 46) - 22
      bright.traverse((o) => {
        if (o instanceof T.InstancedMesh)
          o.material.color.setScalar((1.17 - 0.52 * t.daylight) * course.hole.conditions.lights)
      })
    },
  }
}
