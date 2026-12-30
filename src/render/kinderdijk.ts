import * as T from 'three'
import { WATER } from '../course/geometry'
import { blend, offset, point, seeded, type Point } from '../course/model'
import { Art, place, tint } from './art'
import { Foliage } from './foliage'
import { sceneryBounds } from './clearance'
import { Meadow } from './reeds'
import { Tulips } from './tulips'
import { house } from './props'
import type { Designer } from './types'
import { Mills } from './objects/mill'
import { Boughs } from './objects/boughs'

const turf = -0.31

/** Leave the water clear between the drawbridge piles. Its shoreward ramps
 * and handrails start beyond the last playable or user-built island. */
function bridge(oak: Art, a: number, b: number, z: number) {
  const u = (b + a) / 2,
    half = (b - a) / 2
  const p = (x: number, y: number, d = 0) => point(u + x, y, z + d)
  const ivory = '#fff4d5',
    wood = '#6e4333',
    iron = '#203737'
  for (const s of [-1, 1]) {
    for (const d of [-1, 1]) {
      const x = s * 2.39
      oak.put('round', p(x, -0.45, d * 0.93), 0.28, 1.97, 0.28, iron)
      oak.put('box', p(x, 2.14, d * 0.93), 0.214, 3.54, 0.214, ivory)
      oak.beam(p(x, 0.56, d * 0.93), p(x + s * 1.48, 0.346, d * 0.93), 0.147, wood)
      oak.beam(p(x, 2.22, d * 0.93), p(x + s * 1.48, 0.346, d * 0.93), 0.147, ivory, 'box')
      oak.beam(p(x + 2.05 * s, 3.29, d * 0.93), p(x - s * 2.237, 4.32, d * 0.93), 0.175, ivory, 'box')
      oak.beam(p(0.21 * s, 0.43, d * 0.93), p(0.21 * s, 4.28, d * 0.93), 0.049, iron)
      oak.put('box', p(x + 1.93 * s, 3.12, d * 0.93), 0.57, 0.53, 0.31, iron)
      oak.put('box', p(x, 1.22, d * 0.93), 0.239, 0.239, 0.239, '#a2372a')
      let previous: Point | undefined
      for (let j = 0; j <= 8; j++) {
        const w = half + 1.47
        const current = p(
          (s * j * w) / 8,
          1.36 - 0.74 * Math.max(0, ((j * w) / 8 - 2.47) / (w - 2.47)),
          d * 0.93,
        )
        oak.beam(current, place(current, 0, -1), 0.072, wood, 'box')
        if (previous) {
          oak.beam(previous, current, 0.09, ivory, 'box')
          oak.beam(place(previous, 0, -0.52), place(current, 0, -0.52), 0.054, ivory, 'box')
        }
        previous = current
      }
    }
    oak.beam(p(s * 2.39, 3.79, -1), p(s * 2.39, 3.79, 1), 0.196, ivory, 'box')
    oak.beam(p(s * 2.49, 0.348), p(s * (half + 1.48), -0.36), 0.18, wood, 'box', 2)
  }
  oak.put('box', p(0, 0.35), 5, 0.18, 2, wood)
}

function willow(
  stems: Boughs,
  garden: Art,
  foliage: Foliage,
  p: Point,
  h: number,
  rnd: () => number,
  near: boolean,
  low: boolean,
) {
  const sparse = low || !near
  const top = place(p, (rnd() - 0.5) * 0.084 * h, 0.355 * h)
  // The head of a pollarded willow swells where the shoots fan out.
  const trunk = stems.grow(
    [
      [place(p, 0, -0.02 * h), 0.158 * h],
      [place(blend(p, top, 0.49), -0.016 * h, 0, 0.024 * h), 0.087 * h],
      [top, 0.117 * h],
      [place(top, 0.009 * h, 0.061 * h), 0.074 * h],
      [place(top, -0.017 * h, 0.26 * h), 0.008 * h],
    ],
    '#694738',
    sparse ? 6 : 10,
    sparse ? 1 : 3,
  )
  const n = sparse ? 4 : 9
  for (let k = 0; k < n; k++) {
    const a = 137.508 * k + 31
    const tip = offset(top, a, (0.054 + 0.098 * rnd()) * h, 0, (0.224 + 0.26 * rnd()) * h)
    const root = trunk(0.47 + 0.23 * (k / n))
    stems.grow(
      [
        [root, 0.036 * h],
        [offset(blend(root, tip, 0.45), a, 0.041 * h, 0.016 * h), 0.019 * h],
        [tip, 0.004 * h],
      ],
      '#62422e',
      sparse ? 4 : 6,
      sparse ? 1 : 2,
    )
    const r = (near ? (low ? 0.31 : 0.243) : 0.42) * h * (0.89 + 0.44 * rnd())
    garden.put('bush', tip, r, r * 1.59, r, tint('#698a39', 0.61 + rnd() * 0.55), k, k * 0.125)
    if (near) {
      foliage.crown(tip, a, r * 0.884, 2, 0xb6d5aa)
      foliage.drape(offset(tip, a, r * 0.31), a, r * 0.894, 0.283 * h)
      if (k % 2 === 0) foliage.drape(offset(tip, a + 37, r * 0.51), a + 37, r * 0.72, 0.381 * h)
    }
  }
}

export const kinderdijk: Designer = (course, detail) => {
  const group = new T.Group(),
    field = new Art({ box: 'teak', taper: 'masonry', rod: 'teak', round: 'teak', orb: 'rock' }),
    garden = new Art({ box: 'grass', bush: 'leaves', taper: 'bark' }),
    stems = new Boughs(),
    path = new Art({ box: 'sand', block: 'granite' }),
    bank = new Art('masonry'),
    reeds = new Meadow('rush', detail),
    plumes = new Foliage('marram', detail),
    spray = new Foliage('spray', detail),
    flowers = new Tulips(detail)
  const veg = course.hole.conditions.vegetation
  const { minX, maxX, minZ, maxZ } = sceneryBounds(course)
  const low = detail === 'low'
  const wings = new Mills()
  const west = minX - 1.44,
    east = maxX + 1.6,
    mid = (minZ + maxZ) / 2
  const end = minZ - 19.2
  if (east - west <= 26) bridge(field, west, east, end)
  const strip = Math.max(138, maxZ - minZ + 85)
  for (const side of [-1, 1]) {
    const x = side < 0 ? west : east,
      rng = seeded(side > 0 ? 322 : 221)
    const at = (w: number, y: number, z: number) => point(x + w * side, y, mid + z)
    // The plots have separate foundations, so the water and reflections
    // are visible in every narrow drainage ditch between the pastures.
    garden.put('box', at(5.87, turf - 0.72, 0), 11.74, 1.44, strip, '#658539')
    for (let i = 0; i < 4; i++) {
      const left = 13.37 + 19 * i
      const len = (strip - 8) / 5
      for (let j = 0; j < 5; j++) {
        const z = (j - 2) * (len + 2)
        garden.put(
          'box',
          at(left + 8.41, turf - 0.783, z),
          16.82,
          1.44,
          len,
          tint(['#809332', '#748e44', '#9c9137', '#759553'][(i * 3 + j) % 4], 0.76 + 0.31 * rng()),
        )
        for (let k = 0; k < 8; k++)
          garden.put(
            'box',
            at(left + 1.15 + k * 2, turf - 0.05, z),
            1.524,
            0.043,
            len - 0.623,
            tint(['#869d3d', '#81a44f', '#ac9942', '#86a259'][(i * 3 + j) % 4], 0.82 + 0.227 * rng()),
          )
        if (j % 2 === 0 && (i + j) % 3 === 0)
          house(field, at(left + 8, turf - 0.08, z), 4.47, side * 27, '#745340')
      }
      for (let j = 0; j < (low ? 13 : 24) * veg; j++) {
        const p = at(left + 0.217 + rng(), turf - 0.16, 50 - 113 * rng())
        const size = 2.86 + rng() * 3.413
        const crown = place(p, 0, 0.584 * size)
        garden.beam(p, crown, 0.073 * size, '#463828', 'taper')
        if (!low && i < 2 && Math.abs(p.z - mid) < 37) {
          spray.crown(crown, 129.47 * j, size * 0.541, 3, 0xdbedb2)
          spray.crown(place(crown, 0, size * 0.298), 37 * j, size * 0.231, 2, 0xb6cf97)
        }
        for (let l = 0; l < (low ? 1 : 3); l++) {
          const q = offset(crown, l * 137.5 + i * 79, l * 0.072 * size, 0, (0.044 - l * 0.083) * size)
          garden.put(
            'bush',
            q,
            size * 0.381,
            size * (0.768 - l * 0.107),
            size * 0.361,
            tint('#5a743a', 0.63 + 0.76 * rng()),
            rng() * 6.28,
          )
        }
      }
    }
    // Quay, timber moorings and a narrow footpath between the bulbs.
    bank.put('box', at(0, -0.78, 0), 0.33, 1.14, strip, '#875042')
    path.put('box', at(0, -0.232, 0), 0.44, 0.083, strip, '#cc9f7d')
    for (let i = 0; i < 64; i++) {
      const z = 15 - 0.48 * i
      path.put('block', at(0, -0.189, z), 0.427, 0.126, 0.461, tint('#c6986e', 0.87 + 0.34 * rng()))
      if (i % 11 === 0) {
        field.put('round', at(-0.298, -0.583, z), 0.179, 1.58, 0.179, '#684937')
        field.put('round', at(-0.298, 0.122, z), 0.189, 0.071, 0.189, '#2d3838')
        field.put('round', at(-0.298, 0.189, z), 0.173, 0.039, 0.173, '#f1e4c8')
      }
    }
    path.put('box', at(5.05, turf, 0.25), 1.185, 0.033, strip, '#bc9664')
    const mills = seeded(side > 0 ? 3226 : 6363)
    const walls = ['#855444', '#b66c4e', '#6b4c37', '#9b6445', '#885442']
    for (let i = 0; i < 5; i++) {
      const z = 14.46 - i * 14.117 + (side > 0 ? -10.27 : 0) + mills() * 0.891
      // Sink the flat foot of each masonry tower into the pasture. A base
      // exactly flush with the grass fights it in the mirror and top view.
      const p = at(8.13 + mills() * 0.664, turf - 0.018, z)
      const j = wings.count
      const h = 5.56 + mills() * 1.89
      const yaw = side * (15 + 31 * mills())
      wings.add(
        field,
        p,
        yaw,
        h,
        walls[(i + (side > 0 ? 1 : 0)) % 5],
        !low && i < 3,
        -0.27 - 0.032 * (j % 4),
        j * 0.62 + 0.172,
      )
      const door = offset(p, yaw, -0.304 * h, 0, 0.069)
      const footway = offset(p, yaw, -0.37 * h, 0, 0.044)
      path.put('box', door, 0.17 * h, 0.086, 0.093 * h, '#977f63', (yaw * Math.PI) / 180)
      const from = at(5.22, turf + 0.015, footway.z - mid)
      path.beam(from, point(footway.x, from.y, from.z), 0.034, '#b59a6b', 'box', 0.963)
      path.put('box', footway, 0.943, 0.062, 0.953, '#b9946a')
      if (i % 2 === 0) house(field, at(8.361, turf, z + 5.293), 2.71, side * 9, '#984735')
    }
    for (let i = 0; i < 4; i++) {
      const col = (i + (side < 0 ? 2 : 0)) % 4
      for (let j = 0; j < 3; j++) {
        const z = (j - 1) * 12
        flowers.row(garden, at(0.83 + i * 1.02, turf + 0.091, z), 11.26, col + j, veg, i === 0)
      }
    }
    for (let j = 0; j < 15 * veg; j++) {
      const z = 29.41 - j * (79.7 / Math.ceil(15 * veg)) + rng() * 1.6
      if (Math.abs(mid + z - end) < 3) continue
      const near = Math.abs(z) < 18
      willow(
        stems,
        garden,
        spray,
        at(near ? 0.255 : 1.425, turf - 0.086, z),
        1.935 + rng() * 1.96,
        rng,
        near,
        low,
      )
    }
    for (let i = 0; i < (low ? 21 : 44) * veg; i++) {
      const p = at(-0.25 - rng() * 0.54, WATER, -12 + rng() * 23)
      const h = 0.95 + 0.783 * rng()
      reeds.add(p, h, i % 2 ? '#c5ed97' : '#e9d088')
      if (i % 3) reeds.add(place(p, side * 0.267, 0, 0.16), h * (0.76 + 0.18 * rng()), '#e7eeab')
      else plumes.tuft(place(p, side * 0.54, 0.167), 0.87 + rng() * 0.56, 3, '#acc974')
    }
  }
  for (const z of [minZ - 59, maxZ + 56]) {
    const rnd = seeded(3235)
    garden.put('box', point(0, -0.952, z), 196, 1.25, 12, '#719046')
    for (let i = 0; i < 5; i++) house(field, point(-39 + i * 19, -0.327, z), 3.14 + 2.74 * rnd(), 11)
    for (let i = 0; i < 51 * veg; i++) {
      const h = 2.43 + 3.777 * rnd()
      garden.put(
        'bush',
        point(-62 + rnd() * 124, 0.35 * h, z - 5 + 2 * rnd()),
        0.68 * h,
        h,
        0.729 * h,
        tint('#4a7138', 0.72 + 0.65 * rnd()),
        i,
      )
    }
  }
  group.add(
    field.build(true),
    garden.build(true),
    stems.build(),
    path.build(true),
    flowers.build(),
    spray.build(false),
    plumes.build(),
    reeds.build(),
    bank.build(),
    wings.build(),
  )
  return {
    group,
    update(t) {
      wings.update(t.reduced ? 0 : t.seconds)
    },
  }
}
