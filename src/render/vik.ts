import * as T from 'three'
import { groundShift } from './clearance'
import { WATER, floorAt } from '../course/geometry'
import { point, offset, seeded, type Point } from '../course/model'
import { Art, place, tint, v3 } from './art'
import type { Designer } from './types'

/** Sections of a basalt colonnade, staggered across true hexagonal rows. */
export const vik: Designer = (course, detail) => {
  const land = new Art(),
    mist = new Art(),
    near = new Art(),
    rnd = seeded(6884)
  const group = new T.Group(),
    { minX, maxX, minZ, maxZ } = course.bounds
  const ice = '#82939e'
  function stacks(p: Point, r: number, h: number, n: number) {
    const w = (2 * r) / n
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++) {
        const x = w * 0.87 * (i + (j % 2) * 0.5),
          z = w * 0.75 * j,
          d = Math.hypot(x, z) / r
        if (d > 1 || rnd() < 0.06) continue
        const height = (0.05 + (1 - d) * 0.91) * (0.46 + rnd() * 0.84) * h
        const q = place(p, x, height * 0.5 - 0.27, z)
        const yaw = (i % 2) * 0.03
        land.put('hex', q, w, height + 0.72, w, tint('#343d49', 0.52 + 0.86 * rnd()), yaw)
        land.put(
          'hex',
          place(q, 0, height * 0.5 + 0.35),
          w * 0.979,
          0.076,
          w * 0.979,
          tint(ice, 0.35 + rnd() * 0.41),
          yaw,
        )
      }
  }
  const sparse = detail === 'low'
  stacks(point(minX - 7.82, WATER, -5.7), 7.3, 10.43, sparse ? 10 : 17)
  stacks(point(maxX + 6.34, WATER, -9), 5.85, 7.53, sparse ? 10 : 15)
  for (const [x, z, r, h] of [
    [-13, -15, 4.1, 13],
    [-5.7, -23, 3.5, 17],
    [2.43, -18, 2.64, 9],
    [10, -28, 5.6, 14],
    [18, -44, 8.35, 19],
  ]) {
    stacks(point(x, WATER, minZ + z), r, h, sparse ? 5 : 9)
    for (let i = 0; i < 28; i++) {
      const p = offset(point(x, WATER + 0.097, minZ + z), i * 13, r + 0.3 + rnd() * 0.9)
      mist.put('leaf', p, 0.9 + rnd() * 0.91, 0.15, 0.65, '#d5e0dc', i * 0.223)
    }
  }
  for (let i = 0; i < 2; i++) {
    const z = i === 0 ? maxZ + 2 : minZ - 1.49
    land.put('orb', point(0, -1.87 + groundShift(course, -1.87 + 2.96 / 2), z), 24, 2.96, 12, '#35343c')
    for (let j = 0; j < 95; j++) {
      const x = rnd() * 20 - 10
      const a = point(x, WATER + 0.25, z + (i === 0 ? -1 : 1) * (3.1 + rnd() * 2.9))
      land.put('stone', a, 1.47, 0.73, 0.92, tint('#41404a', 0.28 + 1.25 * rnd()), j)
      if (j % 2) mist.put('leaf', place(a, 0, -0.13, -1), 1.45, 0.15, 0.8, '#e1e9e9', j)
    }
  }
  // The sheltered chicane passes between the two spurs.
  for (const strip of course.strips) {
    if (strip.owner.shelter !== 1) continue
    for (let i = 0; i < strip.sections.length; i += 2) {
      const { right, left, yaw } = strip.sections[i]
      for (const s of [-1, 1]) {
        const q = offset(s === 1 ? right : left, yaw, 0, s * 0.48)
        if (floorAt(course, q.x, q.z) || Math.abs(q.x) < 1.02) continue
        const h = 1.39 + 0.74 * rnd() + 1.03 * Math.sin(i * 0.22)
        near.put(
          'hex',
          place(q, 0, -1 + h * 0.5),
          0.72,
          h,
          0.72,
          tint('#3d4452', 0.59 + 0.87 * rnd()),
          0.04 * i,
        )
        near.put('hex', place(q, 0, h - 1), 0.7, 0.064, 0.7, tint(ice, 0.35 + 0.42 * rnd()), 0.04 * i)
      }
    }
  }
  const flags: T.Group[] = []
  for (let i = 0; i < 4; i++) {
    const q = point(minX - 0.22, 0, -3.2 - i * 3)
    const flag = new Art()
    near.put('rod', place(q, 0, 0.59), 0.041, 3.91, 0.041, '#cbc7b5')
    for (let j = 0; j < 3; j++) {
      const h = 0.29 * (1 - j / 3),
        r = 0.453 * j
      flag.quad(
        point(r, h),
        point(r + 0.453, h - 0.097, 0.072),
        point(r + 0.453, -h + 0.097, 0.072),
        point(r, -h),
        j % 2 ? '#fffbd9' : '#ff623f',
      )
    }
    const bar = flag.build()
    bar.position.copy(v3(place(q, 0, 2.13)))
    flags.push(bar)
  }
  const foam = mist.build(false, false)
  group.add(land.build(false), near.build(), foam, ...flags)
  return {
    group,
    update(t) {
      const sec = t.reduced ? 0 : t.seconds
      flags.forEach((f, i) => {
        f.rotation.y = Math.atan2(-t.wind.z, t.wind.x) + 0.115 * Math.sin(sec * 5 + i)
        f.rotation.z = 0.074 * Math.sin(sec * 9 + i) - 0.19 / (1 + t.wind.speed)
      })
      foam.position.z = 0.42 * Math.sin(sec * 2.08)
      foam.position.y = 0.058 * Math.sin(sec * 3.79)
    },
  }
}
