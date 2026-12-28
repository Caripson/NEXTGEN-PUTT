import * as T from 'three'
import { Relief } from './relief'
import { Breakers, landscapeGrid } from './coast'
import { groundShift, sceneryBounds } from './clearance'
import { WATER, floorAt } from '../course/geometry'
import { point, offset, seeded, clamp, type Point } from '../course/model'
import { Art, place, tint, v3 } from './art'
import type { Designer } from './types'

/** Sections of a basalt colonnade, staggered across true hexagonal rows. */
export const vik: Designer = (course, detail) => {
  const land = new Art({ hex: 'basalt', clod: 'rock', block: 'basalt', stone: 'rock', orb: 'sand' }),
    mist = new Breakers(),
    ridge = new Relief(detail),
    near = new Art({ hex: 'basalt', rod: 'alloy', clod: 'rock' }),
    rnd = seeded(6884)
  const group = new T.Group(),
    { minX, maxX, minZ, maxZ } = sceneryBounds(course)
  const ice = '#a4b8bf'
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
        land.put('hex', q, w, height + 0.72, w, tint('#596472', 0.52 + 0.86 * rnd()), yaw)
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
    const base = point(x, WATER - 0.21, minZ + z)
    ridge.peak('crag', base, r * 0.97, h * 0.912, rnd, 0, false)
    stacks(base, r * 1.13, h * 0.31, sparse ? 4 : 8)
    for (let i = 0; i < 28; i++) {
      const p = offset(point(x, WATER + 0.097, minZ + z), i * 13, r + 0.3 + rnd() * 0.9)
      mist.patch(p.x, p.z, i * 13, 1.9 + rnd() * 3.32, 1 + rnd() * 2.9)
    }
  }
  for (let i = 0; i < 11; i++) {
    const s = i % 2 ? -1 : 1
    const base = point(
      (s < 0 ? minX : maxX) + s * (21 + rnd() * 18),
      WATER - 0.947,
      minZ - 21 + i * 4.85,
    )
    ridge.peak('crag', base, 12.41 + rnd() * 4.45, 12 + rnd() * 18, rnd, 0, i % 3 !== 0)
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < (sparse ? 45 : 109); i++) {
      const origin = point((s < 0 ? minX : maxX) + s * (0.6 + rnd() * 2.68), WATER, -18 + rnd() * 23)
      const w = 0.34 + rnd() * 0.895
      near.put(
        'clod',
        origin,
        w * 1.34,
        w * 1.1,
        w,
        tint('#393b44', 0.38 + 1.26 * rnd()),
        rnd() * 3,
        rnd() * 0.34,
      )
      if (i % 4 === 0) mist.patch(origin.x, origin.z, 0, w * 2.71, w * 3.94)
    }
  }
  const shift = groundShift(course, -0.233)
  for (let i = 0; i < 2; i++) {
    const z = i === 0 ? maxZ + 2 : minZ - 1.49
    const strand = volcanicBeach(z, i, shift, sparse, land)
    group.add(strand)
    for (let j = 0; j < 95; j++) {
      const x = rnd() * 20 - 10
      const a = point(x, WATER + 0.25, z + (i === 0 ? -1 : 1) * (3.1 + rnd() * 2.9))
      land.put(sparse ? 'stone' : 'clod', a, 1.47, 0.73, 0.92, tint('#41404a', 0.28 + 1.25 * rnd()), j)
      if (j % 2) mist.patch(a.x, a.z - 1, j * 3, 3.54, 1.52)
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
          tint('#606e7d', 0.59 + 0.87 * rnd()),
          0.04 * i,
        )
        near.put('hex', place(q, 0, h - 1), 0.7, 0.064, 0.7, tint(ice, 0.35 + 0.42 * rnd()), 0.04 * i)
      }
    }
  }
  const flags: T.Group[] = []
  for (let i = 0; i < 4; i++) {
    const q = point(minX - 0.22, 0, -3.2 - i * 3)
    const flag = new Art('cloth')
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
  const foam = mist.build()
  group.add(ridge.build(), land.build(false), near.build(), foam, ...flags)
  return {
    group,
    update(t) {
      const sec = t.reduced ? 0 : t.seconds
      flags.forEach((f, i) => {
        f.rotation.y = Math.atan2(-t.wind.z, t.wind.x) + 0.115 * Math.sin(sec * 5 + i)
        f.rotation.z = 0.074 * Math.sin(sec * 9 + i) - 0.19 / (1 + t.wind.speed)
      })
      foam.position.z = 0.42 * Math.sin(sec * 2.08)
      foam.position.y = 0.028 * Math.sin(sec * 3.79)
    },
  }
}

/** A Black Sand cove. Tidal runnels cut into two fans of wet ash, with
 * rounded volcanic shingle highest along the former high-water line. */
function volcanicBeach(z: number, end: number, shift: number, sparse: boolean, rocks: Art) {
  const sample = (u: number, v: number) => {
    const x = (u - 0.5) * 24,
      d = (v - 0.5) * 13
    const a = Math.atan2(x, d),
      phase = end * 1.897
    const riffle = Math.sin(3.21 * x + 0.67 * d) + Math.cos(2.84 * d - 1.42 * x)
    const reach =
      1 -
      0.12 * Math.sin(5 * a + phase) -
      0.065 * Math.cos(9 * a - phase) +
      0.033 * Math.sin(14 * a + 0.57 * phase)
    const r =
      Math.hypot(x / 9.81, (d - 0.52 * Math.sin(x * 0.71 + phase)) / 4.3) / reach + riffle * 0.013
    const berm =
      0.066 * Math.cos(x * 1.163 - d * 0.56 + phase) +
      0.031 * Math.cos(2.42 * x + 1.23 * d) +
      0.014 * riffle
    const channel = 0.14 * Math.exp(-((x - 2.67 * Math.sin(0.63 * d + phase)) ** 2) * 0.49)
    const h = -0.38 + berm - channel - 0.74 * r ** 2.91
    return point(x, Math.max(-1.37, h) + shift, z + d)
  }
  const random = seeded(end + 712)
  for (let i = 0; i < (sparse ? 189 : 1300); i++) {
    const p = sample(random(), random())
    if (p.y < WATER - 0.09 || (p.y > -0.6 && random() > 0.29)) continue
    const l = 0.044 + 0.259 * random() ** 3
    const c = tint(random() > 0.93 ? '#78837f' : '#474850', 0.32 + 1.27 * random())
    rocks.put(sparse ? 'stone' : 'clod', p, l * 1.29, l * 0.56, l, c, random() * 3.14, random() * 0.29)
  }
  return landscapeGrid(
    sparse ? 38 : 93,
    sparse ? 26 : 51,
    (u, v) => {
      const p = sample(u, v)
      const ramp = clamp((p.y + 0.936) / 0.66, 0, 1)
      const pigment = 0.72 + 0.132 * Math.sin(34 * u + 6.78 * v) + 0.28 * ramp + 0.14 * random()
      return [p, tint('#434349', pigment)]
    },
    'volcanic',
  )
}
