import * as T from 'three'
import { WATER } from '../course/geometry'
import { offset, point, seeded } from '../course/model'
import { Art, place, tint } from './art'
import { Foliage } from './foliage'
import { sceneryBounds } from './clearance'
import { clump, house } from './props'
import type { Designer } from './types'

import { Mills } from './objects/mill'
export const kinderdijk: Designer = (course, detail) => {
  const group = new T.Group(),
    field = new Art({ box: 'teak', taper: 'masonry', rod: 'teak', round: 'teak', orb: 'rock' }),
    garden = new Art({ box: 'grass', clod: 'leaves', crown: 'leaves', taper: 'bark' }),
    bed = new Art({ leaf: 'cloth', mesh: 'cloth' }),
    bank = new Art('masonry'),
    reeds = new Art({ mesh: 'cloth', taper: 'bark' }),
    plumes = new Foliage('marram', detail),
    rnd = seeded(3235)
  const veg = course.hole.conditions.vegetation
  const { minX, maxX, minZ } = sceneryBounds(course)
  const low = detail === 'low'
  const wings = new Mills()
  for (const side of [-1, 1]) {
    const x = side < 0 ? minX - 1.44 : maxX + 1.6
    garden.put('box', point(x + side * 42, -1.03, -5), 84, 1.44, 160, '#85aa43')
    bank.put('box', point(x, -0.78, -3), 0.33, 1.14, 66, '#8e4838')
    bank.put('box', point(x, -0.2, -3), 0.44, 0.083, 66, '#dd9a71')
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 61; i++) {
        const q = point(x - 0.04 * side, -0.29 - 0.2 * j, 7 - 0.48 * i + (j % 2) * 0.24)
        bank.put('box', q, 0.29, 0.184, 0.464, tint('#ae5841', 0.58 + 0.74 * rnd()))
      }
    for (let i = 0; i < 6; i++) {
      const z = 4 - i * 11.37 + (side > 0 ? -9 : 0)
      const p = point(x + side * (4.4 + i * 0.93), -0.3, z)
      const j = wings.count
      wings.add(
        field,
        p,
        side * 27,
        6.17 + rnd() * 3,
        undefined,
        !low && i < 4,
        -0.27 - 0.032 * (j % 4),
        j * 0.62,
      )
      if (i % 2 === 0) house(field, place(p, side * 3.46, 0, 4.27), 2.56, side * 22, '#864332')
    }
    for (let j = 0; j < 20 * veg; j++) {
      const p = point(x + side * (1.85 + 1.95 * rnd()), -0.33, 9 - j * 3.61 + rnd() * 0.94)
      const h = 1.36 + rnd() * 1.34
      const origin = place(p, 0.16 * Math.cos(j), 0.346 * h)
      garden.beam(p, origin, 0.151 * h, '#604335', 'taper')
      for (let k = 0; k < 8; k++) {
        const tip = offset(origin, k * 137.5, 0.128 * h * rnd(), 0, (0.181 + rnd() * 0.192) * h)
        garden.beam(origin, tip, 0.037 * h, '#4e3e2e', 'taper')
        const size = 0.32 * h * (0.6 + rnd() * 0.71)
        garden.put(
          low ? 'stone' : 'crown',
          tip,
          size,
          size * 1.53,
          size,
          tint('#61813a', 0.67 + 0.78 * rnd()),
          k,
          k * 0.421,
        )
      }
    }
    for (let i = 0; i < (low ? 27 : 62) * veg; i++) {
      const p = point(x - side * (0.25 + rnd() * 0.54), WATER, -18 + rnd() * 22)
      clump(reeds, p, 0.86 + 1.12 * rnd(), rnd, i % 2 ? '#748b31' : '#a39546', 5)
      plumes.tuft(place(p, side * 0.54, 0.167), 1.25 + rnd() * 0.56, 3, '#acc974')
      const tip = offset(p, 94, 0.12, 0, 0.81 + rnd() * 0.61)
      reeds.beam(p, tip, 0.023, '#779342')
      reeds.beam(tip, place(tip, 0.023, 0.28), 0.072, '#7c4226')
    }
    for (let row = 0; row < 8; row++) {
      const q = point(x + side * (1.72 + row * 1.14), -0.27, minZ - 7)
      const col = ['#f54c39', '#ffbd32', '#ea4263', '#ffd366'][row % 4]
      garden.put('box', q, 0.935, 0.112, 44, '#6d5531')
      for (let j = 0; j < (low ? 47 : 115) * veg; j++) {
        const o = place(q, rnd() * 0.68 - 0.34, 0.052, 16 - rnd() * 36)
        const top = place(o, 0, 0.19 + 0.21 * rnd())
        bed.tri(o, place(top, -0.12, -0.12, 0), place(top, 0.045, -0.06, 0.08), '#476424')
        bed.tri(o, place(top, 0.17, -0.2, 0), top, '#68833b')
        bed.put('leaf', top, 0.18, 0.197, 0.159, tint(col, 0.67 + rnd() * 0.67))
      }
    }
  }
  for (let i = 0; i < 5; i++) {
    const q = point(-42 + i * 19, -0.64, minZ - 59)
    garden.put('box', q, 19, 1.25, 12, '#719046')
    house(field, place(q, 2, 0.56), 4.8, 11)
  }
  const grass = reeds.build()
  group.add(
    field.build(true),
    garden.build(false),
    bed.build(false),
    plumes.build(),
    grass,
    bank.build(),
    wings.build(),
  )
  return {
    group,
    update(t) {
      const sec = t.reduced ? 0 : t.seconds
      grass.rotation.z = -Math.sin(sec * 1.18) * t.wind.x * 0.0046
      wings.update(sec)
    },
  }
}
