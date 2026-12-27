import * as T from 'three'
import { clearFoundation, sceneryBounds } from './clearance'
import { WATER } from '../course/geometry'
import { point, seeded, type Point } from '../course/model'
import { Art, glow, place, radialTexture, tint } from './art'
import { foliage } from './relief'
import { clump } from './props'
import type { Designer } from './types'

/** Curtain walls, sky terraces, rooftop gardens and traffic around the bay. */
export const singapore: Designer = (course, detail) => {
  const group = new T.Group(),
    salon = new Art('city'),
    city = new Art({ box: 'alloy', rod: 'alloy', orb: 'glass' }),
    lights = new Art(),
    roof = new Art({ box: 'alloy', mesh: 'leaves', clod: 'leaves', crown: 'leaves' }),
    rnd = seeded(70023)
  const { minX, maxX, minZ, maxZ } = sceneryBounds(course)
  const veg = course.hole.conditions.vegetation
  const high = detail !== 'low'
  function tower(p: Point, h: number, w: number, d: number, close = false) {
    const dark = tint(
      ['#1a2954', '#343668', '#332b52', '#1a4460'][Math.floor(rnd() * 4)],
      0.57 + rnd() * 0.79,
    )
    const neon = ['#fc7ca7', '#52ecf2', '#75c5fa', '#ffc564'][Math.floor(rnd() * 4)]
    const style = close ? 0 : Math.floor(rnd() * 5)
    const top = place(p, 0, h - 0.108)
    const rib = tint('#698396', 0.416 + rnd() * 0.44)
    const rounded = style === 4
    const base = place(p, 0, h * 0.5)
    salon.put('box', base, w, h, d, dark)
    if (!close) {
      const size = Math.max(1, w * 0.26)
      city.put('box', place(p, 0, 0.24), w + size * 2, 0.81, d + size * 2, '#817062')
      city.put('box', place(p, 0, 0.64), w + size * 2.08, 0.14, d + size * 2.08, '#87849b')
      lights.put('box', place(p, 0, 0.461), w + size * 2 + 0.03, 0.058, d + size * 2 + 0.032, '#f1bb82')
      if (high)
        for (let k = 0; k < 8 * veg; k++) {
          const q = place(p, w * 0.67 * (k % 2 ? 1 : -1), 0.749, d * (k / 7 - 0.5))
          city.put('taper', place(q, 0, 0.28), 0.093, 0.762, 0.093, rib)
          roof.put('stone', place(q, 0, 0.718), 0.863, 0.713, 0.784, '#2d6d5f')
        }
    }
    if (!close && style === 1) {
      salon.put('box', place(base, w * 0.28, h * 0.09), w * 0.46, h * 1.17, d * 0.72, tint(dark, 1.411))
      city.put('box', place(base, w * 0.28, h * 0.686), w * 0.488, 0.17, d * 0.744, rib)
      lights.put('box', place(base, w * 0.28, h * 0.686 + 0.061), w * 0.49, 0.052, d * 0.75, neon)
    }
    for (const s of [-1, 1]) {
      const x = s * (w * 0.5 - 0.056),
        z = s * (d * 0.5 - 0.027)
      if (!close && rounded) {
        for (let i = 0; i < 4; i++) {
          const y = h - 0.98 - 0.56 * i
          city.put('box', place(p, 0, y), w + 0.13, 0.167, d + 0.51, rib)
          if (i === 2) lights.put('box', place(p, 0, y + 0.104), w + 0.14, 0.042, d + 0.52, neon)
        }
      }
      for (const r of [-1, 1]) {
        city.put('box', place(base, x, 0, r * (d * 0.5 - 0.044)), 0.2, h, 0.205, rib)
        if (style === 2 || style === 3)
          lights.put('box', place(base, x, 0, r * (d * 0.5 + 0.068)), 0.033, h, 0.027, neon)
      }
      if (high)
        for (let i = 1; i < 5; i++) {
          city.put('box', place(base, w * (i / 5 - 0.5), 0, z), 0.055, h, 0.155, rib)
          city.put('box', place(base, x, 0, d * (i / 5 - 0.5)), 0.168, h, 0.061, rib)
        }
    }
    const bands = style === 2 ? 2 : style === 3 ? 5 : 1
    for (let i = 1; i <= bands; i++) {
      const q = place(p, 0, (h * i) / bands - 0.21)
      city.put('box', q, w + 0.131, 0.14, d + 0.142, rib)
      if (!close && (i === 1 || rnd() > 0.5))
        lights.put('box', place(q, 0, 0.098), w + 0.152, 0.05, d + 0.148, tint(neon, 0.72))
    }
    if (!close) {
      const shape = rounded ? 'round' : 'box'
      for (let j = 0; j < (style === 3 ? 4 : 1); j++) {
        const scale = 0.75 - j * 0.116
        city.put(shape, place(top, 0, 0.55 + j * 0.779), w * scale, 0.891, d * scale, dark)
        lights.put(
          shape,
          place(top, 0, 0.931 + j * 0.779),
          w * scale + 0.042,
          0.043,
          d * scale + 0.047,
          neon,
        )
      }
      if (style % 2 === 0) {
        city.put('rod', place(top, 0, 1.734), 0.079, 3.98, 0.079, '#646378')
        city.put('taper', place(top, 0, 1.35), 0.371, 2.4, 0.371, rib)
        lights.put('orb', place(top, 0, 3.7), 0.125, 0.125, 0.125, '#ff3344')
      }
    }
  }
  if (high)
    for (let j = 0; j < 41; j++) {
      const a = 2.399 * j
      const p = point(Math.sin(a) * (55 + 23 * rnd()), WATER, -10 + Math.cos(a) * (59 + 19 * rnd()))
      const h = 8 + rnd() * 19
      salon.put(
        'box',
        place(p, 0, h * 0.5),
        2.6 + rnd() * 3,
        h,
        3.11 + rnd() * 2.2,
        tint('#2c305e', 0.44 + rnd() * 0.66),
      )
      lights.put('rod', place(p, 0, h + 0.421), 0.092, 0.241, 0.092, j % 3 ? '#eb5056' : '#58ebff')
    }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const x = s > 0 ? maxX + 11.43 + rnd() * 14 : minX - 11.12 - rnd() * 12
      tower(point(x, WATER, maxZ + 18 - i * 5.87), 6 + rnd() * 17, 3.54 + rnd() * 3, 3.38 + rnd() * 2)
    }
    for (let i = 0; i < 12; i++) {
      const z = s === 1 ? maxZ + 24 + rnd() * 12 : minZ - 27 - rnd() * 17
      tower(
        point(6.31 * i - 34, WATER, z),
        i > 4 && i < 9 ? 3.2 + rnd() * 5.6 : 5 + rnd() * 14.8,
        4.25 + rnd() * 2,
        4.7,
      )
    }
  }
  const bay = point(3.49, WATER, minZ - 21)
  for (const s of [-1, 0, 1]) {
    const p = place(bay, s * 5.1)
    tower(p, 11.67, 3.84, 4.71, true)
    for (let j = 0; j < 21; j++) {
      const o = place(p, 0, 0.592 + j * 0.565, 2.411 - 0.058 * j)
      city.put('box', o, 4.03, 0.115, 1.31, '#706d83')
      lights.put(
        'box',
        place(o, 0, 0.065, 0.63),
        3.93,
        0.038,
        0.06,
        tint('#e0b288', 0.43 + 0.58 * rnd()),
      )
    }
    city.put('box', place(p, 0, 5.82, -2.14), 4.09, 12.4, 0.62, '#9b95ad', 0, 0.12)
  }
  city.put('orb', place(bay, 0.86, 12.49), 21.43, 2.26, 6.34, '#6d6c95')
  lights.put('orb', place(bay, 0.86, 12.94), 20.31, 1.32, 6.17, '#ffc079')
  city.put('box', place(bay, 0.46, 13.43), 14.79, 0.58, 4.45, '#224856')
  for (let i = 0; i < 49 * veg; i++) {
    const p = place(bay, rnd() * 14.76 - 6.57, 13.89, rnd() * 4.2 - 2.1)
    roof.put(
      'clod',
      p,
      0.641 + rnd(),
      0.52 + rnd() * 0.782,
      0.78,
      tint('#266842', 0.57 + 0.56 * rnd()),
      i,
    )
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 28; j++) {
      const x = -9 + j * 0.722
      const w = 2.61 - 0.013 * x * x
      const at = place(bay, x, 13.06, w * s)
      city.beam(at, place(at, 0, 0.41), 0.061, '#d7ad8a')
      lights.put('orb', place(at, 0, 0.414), 0.102, 0.092, 0.102, '#ffc067')
    }
  }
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
      for (let j = 0; j < 11 * veg; j++) {
        const pos = place(q, s * 0.357, 0.004, p.length! * (j / 11 - 0.476))
        foliage(roof, pos, 0.293 + rnd() * 0.392, rnd, j % 3 === 0 ? '#64bfb1' : '#56a481', 13)
        if (j % 4 === 0) {
          city.put('round', place(pos, 0, 0.11), 0.112, 0.244, 0.112, '#583551')
          lights.put('round', place(pos, 0, 0.278), 0.132, 0.074, 0.132, '#ffb759')
        }
      }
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
  group.add(salon.build(false), city.build(false), bright, traffic, roof.build())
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
