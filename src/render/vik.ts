import { ashBeach } from '../course/shore'
import { column } from './objects/basalt'
import { gulls } from './gulls'
import * as T from 'three'
import { Windsocks } from './objects/windsock'
import { Relief } from './relief'
import { Breakers, landscapeGrid } from './coast'
import { MarkerVisibility, groundShift, sceneryBounds } from './clearance'
import { WATER, floorAt } from '../course/geometry'
import { point, offset, seeded, clamp, type Point } from '../course/model'
import { Art, place, tint } from './art'
import type { Designer } from './types'

/** Sections of a basalt colonnade, staggered across true hexagonal rows. */
export const vik: Designer = (course, detail) => {
  const land = new Art({ hex: 'basalt', clod: 'rock', block: 'basalt', stone: 'rock', orb: 'sand' }),
    mist = new Breakers(),
    ridge = new Relief(detail),
    near = new Art({ hex: 'basalt', rod: 'alloy', clod: 'rock', stone: 'rock' }),
    rnd = seeded(6884)
  const group = new T.Group(),
    { minX, maxX, minZ, maxZ } = sceneryBounds(course)
  const basalt = new Art('basalt')
  const shelter = new Art('basalt')
  function stacks(p: Point, r: number, h: number, n: number, far = false) {
    const w = (2 * r) / n
    const dice = seeded(Math.floor(Math.abs(110589 * p.x + 20135 * p.z)))
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++) {
        const x = w * 0.87 * (i + (j % 2) * 0.5),
          z = w * 0.75 * j,
          d = Math.hypot(x, z) / r
        if (d > 1 || dice() < 0.052) continue
        const rise = 0.093 * Math.sin(x * 1.1 + z * 0.31) + 0.088 * Math.sin(z * 0.945 - x * 0.56)
        const height = (0.047 + Math.max(0.0, (1 - d) * 0.89 + rise)) * (0.74 + dice() * 0.51) * h
        const q = place(p, x, -0.621, z)
        column(
          basalt,
          q,
          w,
          height + 0.753,
          (i % 2) * 0.027,
          Math.floor(dice() * 0x10000000),
          !far && !sparse && x * p.x < 0,
        )
      }
  }
  const sparse = detail === 'low'
  stacks(point(minX - 7.82, WATER, -5.7), 7.3, 10.43, sparse ? 10 : 17)
  stacks(point(maxX + 6.34, WATER, -9), 5.85, 7.53, sparse ? 10 : 15)
  // The headland frames the flag against an opening to the ocean.
  const gate = seeded(912236)
  const head = -1.38
  ridge.arch(
    (x, y, z) =>
      point(
        head + x * 8.16,
        WATER - 0.105 + y * 6.79 + x * 0.792,
        minZ - 15.387 - z * 8.441 - 0.76 * x,
      ),
    gate,
    '#4e595e',
  )
  for (const s of [-1, 1]) {
    const p = point(head + 9.178 * s, WATER - 0.19, minZ - 15.31 - 0.86 * s)
    stacks(p, 3.54, 4.24, sparse ? 4 : 8, true)
    for (let i = 0; i < 32; i++) {
      const b = offset(p, i * 11.25, 2.973 + 1.23 * gate())
      mist.patch(b.x, b.z, i * 14, 2.48 + gate() * 3, 1 + gate() * 2.9)
    }
  }
  for (const [x, z, r, h] of [
    [-16.1, -22, 4.1, 13],
    [-9.28, -24, 2.96, 12.58],
    [4.876, -31, 1.36, 7.12],
    [9.524, -29, 2.534, 11.238],
    [18, -44, 8.35, 18],
  ]) {
    const base = point(x, WATER - 0.21, minZ + z)
    ridge.peak('crag', base, r * 0.97, h * 0.912, rnd, 0, false)
    stacks(base, r * 1.13, h * 0.31, sparse ? 3 : 6, true)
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
  const shift = groundShift(course, -0.233)
  const banks = [maxZ + 2, minZ - 1.49].map((z, i) => ({ z, sample: ashBeach(z, i, shift) }))
  const sandAt = (p: Point) =>
    Math.max(...banks.map(({ z, sample }) => sample(0.5 + p.x / 24, 0.5 + (p.z - z) / 13).y))
  for (const s of [-1, 1]) {
    for (let i = 0; i < (sparse ? 45 : 109); i++) {
      const origin = point((s < 0 ? minX : maxX) + s * (0.6 + rnd() * 2.68), WATER, -18 + rnd() * 23)
      const w = 0.34 + rnd() * 0.895
      if (sandAt(origin) > WATER - 0.09) continue
      near.put(
        sparse || i % 6 ? 'stone' : 'clod',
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
  for (const [i, { z }] of banks.entries()) {
    const strand = volcanicBeach(z, i, shift, sparse, land)
    group.add(strand)
    for (let j = 0; j < 95; j++) {
      const x = rnd() * 20 - 10
      const a = point(x, WATER + 0.25, z + (i === 0 ? -1 : 1) * (3.1 + rnd() * 2.9))
      // Keep the breaker line offshore. Dense, metre-wide boulders in
      // the ash would completely swallow a ball at the dry impact point.
      if (sandAt(a) > WATER - 0.112) continue
      land.put(
        sparse || j % 6 ? 'stone' : 'clod',
        a,
        1.47,
        0.73,
        0.92,
        tint('#41404a', 0.28 + 1.25 * rnd()),
        j,
      )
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
        column(
          shelter,
          place(q, 0, -1.216),
          0.735,
          h + 0.216,
          0.04 * i,
          Math.floor(rnd() * 0x10000000),
          !sparse,
        )
      }
    }
  }
  // The posts occupy separate basalt shelves. Let each piece of fabric
  // respond to the same wind at its own phase rather than cloning a wave.
  const foreground = new MarkerVisibility()
  const vanes = [
    [-0.16, -3.78, 2.12],
    [-0.106, -6.24, 2.06],
    [-0.829, -9.69, 1.82],
    [-0.094, -13.09, 2.28],
  ].map(([dx, z, h], i) => {
    const anchor = point(minX + dx, WATER - 0.035, z)
    const at = place(anchor, 0, 0.5)
    const posts = new Art({ hex: 'basalt', rod: 'alloy', orb: 'alloy' })
    posts.put(
      'hex',
      place(anchor, 0, 0.147),
      0.58,
      0.72,
      0.58,
      tint('#323848', 0.95 + 0.13 * i),
      0.57 * i,
    )
    posts.put('rod', place(anchor, 0, 0.524), 0.235, 0.06, 0.235, '#594e35')
    const cloth = new Windsocks()
    cloth.add(posts, at, h, '#e5441e')
    const assembly = new T.Group()
    const base = new T.Mesh(posts.rigidGeometry(), new T.MeshLambertMaterial({ vertexColors: true }))
    base.material.userData.finish = 'alloy'
    base.castShadow = base.receiveShadow = true
    assembly.add(base)
    assembly.add(cloth.build())
    assembly.name = 'Vík windsock ' + (i + 1)
    group.add(assembly)
    const tail = foreground.add(assembly, at, h)
    return { cloth, at, h, tail }
  })
  const foam = mist.build()
  foam.material.opacity = 0.82
  const birds = gulls(point(-0.618, 4.168, minZ - 6.264), 9.998, 3.17, sparse ? 3 : 7)
  group.add(
    ridge.build('headwall'),
    basalt.build(false),
    shelter.build(),
    land.build(false),
    near.build(),
    foam,
    birds.flock,
  )
  return {
    group,
    foreground,
    update(t) {
      for (const { cloth, at, h, tail } of vanes) {
        cloth.update(t)
        const drift = (0.55 * h) / Math.max(4.7, t.wind.speed)
        tail.x = at.x + t.wind.x * drift
        tail.z = at.z + t.wind.z * drift
        tail.y = at.y + h * (0.896 - 0.33 * (1 - Math.min(1, t.wind.speed / 4.7)))
      }
      birds.update(t)
    },
  }
}

/** A Black Sand cove. Tidal runnels cut into two fans of wet ash, with
 * rounded volcanic shingle highest along the former high-water line. */
function volcanicBeach(z: number, end: number, shift: number, sparse: boolean, rocks: Art) {
  const sample = ashBeach(z, end, shift)
  const random = seeded(end + 712)
  for (let i = 0; i < (sparse ? 189 : 1300); i++) {
    const p = sample(random(), random())
    if (p.y < WATER - 0.09 || (p.y > -0.6 && random() > 0.29)) continue
    const l = 0.028 + (p.y > WATER - 0.02 ? 0.083 : 0.259) * random() ** 3
    const c = tint(random() > 0.93 ? '#78837f' : '#474850', 0.32 + 1.27 * random())
    rocks.put(
      sparse || i % 14 ? 'stone' : 'clod',
      p,
      l * 1.29,
      l * 0.56,
      l,
      c,
      random() * 3.14,
      random() * 0.29,
    )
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
