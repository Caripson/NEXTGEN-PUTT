import * as T from 'three'
import { WATER } from '../course/geometry'
import { offset, point, seeded, type Point } from '../course/model'
import { Art, place, tint } from './art'
import { Foliage } from './foliage'
import { Breakers } from './coast'
import { sceneryBounds } from './clearance'
import { boulder, house, clump } from './props'
import type { Designer } from './types'

/** Painted passenger steamer, local +X points to the bow. */
function steamer() {
  const hull = new Art({ mesh: 'cloth', rod: 'alloy', box: 'paint' }),
    ivory = '#fff4d8',
    navy = '#203149'
  hull.put('box', point(0, 0.14), 6.5, 0.7, 1.65, navy)
  hull.put('box', point(0, 0.44), 6.5, 0.11, 1.7, '#eb773d')
  for (const s of [-1, 1]) {
    hull.tri(point(3.21, 0.47, 0.86 * s), point(4.36, 0.62), point(3.14, -0.38, 0.8 * s), navy)
    hull.tri(point(4.36, 0.62), point(3.88, -0.3), point(3.14, -0.38, 0.8 * s), navy)
    hull.tri(point(3.21, 0.48, 0.86 * s), point(4.37, 0.63), point(3.21, 0.48), ivory)
    for (let i = 0; i < 11; i++) {
      const x = -2.84 + 0.55 * i
      hull.put('box', point(x, 0.94, 0.716 * s), 0.399, 0.48, 0.039, '#214956')
      hull.beam(point(x, 1.54, s * 0.82), point(x, 1.88, s * 0.82), 0.038, ivory)
      hull.put('rod', point(x, 0.31, 0.842 * s), 0.132, 0.038, 0.132, ivory, 0, Math.PI / 2)
    }
    hull.beam(point(-2.87, 1.88, s * 0.82), point(2.84, 1.88, s * 0.82), 0.044, ivory)
  }
  hull.put('box', point(0, 0.95), 6.23, 0.89, 1.43, ivory)
  hull.put('box', point(0.08, 1.46), 6.49, 0.14, 1.78, ivory)
  hull.put('box', point(1.76, 1.81), 1.44, 0.63, 1.4, ivory)
  hull.put('box', point(1.76, 1.93), 1.49, 0.31, 1.44, '#1f424d')
  hull.put('box', point(1.77, 2.18), 1.75, 0.15, 1.56, ivory)
  hull.put('rod', point(-0.43, 2.05), 0.59, 1.24, 0.59, '#efb236')
  hull.put('rod', point(-0.43, 2.64), 0.618, 0.26, 0.618, navy)
  hull.beam(point(0.7, 1.39), point(0.7, 3.83), 0.065, ivory)
  hull.beam(point(-2.98, 0.4), point(-3.23, 2.52), 0.06, navy)
  hull.quad(
    point(-3.23, 2.46),
    point(-4.05, 2.3, 0.09),
    point(-4.12, 1.83, 0.08),
    point(-3.17, 1.96),
    '#187bae',
  )
  hull.beam(point(-3.29, 2.21, 0.018), point(-4.06, 2.05, 0.112), 0.084, '#ffd956', 'box')
  hull.beam(point(-3.52, 2.36, 0.05), point(-3.54, 1.92, 0.05), 0.084, '#ffde5c', 'box')
  const wake = new Breakers()
  for (const s of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      const x = -2.84 + j * 1.36
      hull.beam(point(x, 1.52, s * 0.81), point(x, 1.916, s * 0.81), 0.023, navy)
      hull.beam(point(x, 1.175, s * 0.754), point(x, 0.63, s * 0.754), 0.015, ivory)
    }
    for (let j = 0; j < 3; j++)
      hull.put('box', point(1.17 + 0.59 * j, 1.93, s * 0.731), 0.044, 0.33, 0.041, ivory)
    hull.beam(point(-3.1, 1.233, s * 0.745), point(3.1, 1.233, s * 0.745), 0.046, navy)
    hull.beam(point(0.69, 3.57), point(2.42, 2.25, s * 0.665), 0.013, navy)
    hull.beam(point(0.69, 3.77), point(-2.87, 1.89, s * 0.656), 0.01, navy)
    for (const x of [-2.26, 1.17]) {
      hull.put('round', point(x, 1.71, s * 0.854), 0.426, 0.074, 0.426, '#db381c', 0, Math.PI * 0.5)
      hull.put('round', point(x, 1.71, s * 0.854), 0.251, 0.08, 0.251, ivory, 0, Math.PI * 0.5)
      for (const d of [-1, 1])
        hull.put('box', point(x + 0.162 * d, 1.71, s * 0.854), 0.112, 0.067, 0.088, ivory)
    }
    wake.patch(0.66, s * 1.09, 0, 7.88, 0.8, 0.059)
    wake.patch(-4.52, s * 2.52, s * -13, 17, 1.32, 0.022)
  }
  const rng = seeded(71)
  for (const s of [-1, 1])
    for (let i = 0; i < 74; i++) {
      const u = i / 74
      hull.put(
        'leaf',
        point(3 - 14 * u, 0.072 + rng() * 0.053, s * (0.74 + 2.35 * u + rng() * 0.36)),
        0.6 + rng() * 0.85,
        0.071,
        0.15 + rng() * 0.18,
        tint('#dbf9f8', 0.8 + 0.28 * rng()),
        -s * 0.15,
      )
    }
  const ship = hull.build(false)
  ship.add(wake.build())
  return ship
}
export const stockholm: Designer = (course, detail) => {
  const group = new T.Group(),
    land = new Art({
      block: 'rock',
      clod: 'rock',
      stone: 'rock',
      taper: 'bark',
      rod: 'bark',
      box: 'teak',
    }),
    needles = new Foliage('spruce', detail),
    rushes = new Foliage('marram', detail),
    surf = new Breakers(),
    near = new Art({ box: 'teak', clod: 'rock', taper: 'bark', rod: 'bark' }),
    rnd = seeded(891)
  const { minX, maxX, minZ, maxZ } = sceneryBounds(course)
  const veg = course.hole.conditions.vegetation
  function skerry(p: Point, r: number, settled = false) {
    land.put(
      'block',
      place(p, 0, -0.17),
      r * 2,
      r * 0.46,
      r * 1.67,
      tint('#806f69', 0.87 + rnd() * 0.23),
    )
    land.put('clod', place(p, 0, 0.03), r * 1.93, r * 0.34, r * 1.71, '#a09a90')
    for (let i = 0; i < (detail === 'low' ? 5 : 10) * veg; i++) {
      const a = i * 137.5
      const q = offset(p, a, r * (0.3 + rnd() * 0.35), 0, r * 0.12)
      if (settled && q.z > p.z - 0.2 * r && Math.abs(q.x - p.x) < r * 0.48) continue
      needles.fir(land, place(q, 0, -0.16), 2.29 + rnd() * 3.65, r > 7.5)
    }
    for (let i = 0; i < 9; i++) {
      const q = offset(p, i * 40, r * 0.85)
      boulder(land, q, 0.45 + rnd() * 1.34, rnd, '#7c7976')
      if (r < 6.4) {
        surf.patch(q.x, q.z, 40 * i, 2.73, 2.94)
        const edge = offset(q, i * 40, -0.42)
        if (veg > 0) rushes.tuft(edge, 0.67 + 1.24 * rnd(), 4, '#a5bd77')
      }
    }
    if (settled) {
      const o = place(p, r * 0.14, r * 0.1, r * 0.61)
      house(land, o, 2.84, 9)
      land.put('box', place(o, 0, -0.11, 1.43), 4.47, 0.22, 4.72, '#78513c')
      for (let j = 0; j < 4; j++)
        land.put('rod', place(o, -2.14 + j * 1.4, -0.54, 3.72), 0.16, 1.7, 0.16, '#654633')
    }
  }
  for (let i = 0; i < 16; i++) {
    const a = 22.5 * i
    skerry(
      offset(point((minX + maxX) / 2, WATER, (minZ + maxZ) / 2), a, 48 + 17 * rnd()),
      9 + 8 * rnd(),
      i % 4 === 0,
    )
  }
  skerry(point(minX - 5, WATER, minZ - 6.3), 5.41, true)
  skerry(point(maxX + 5.25, WATER, minZ - 5), 4.53, true)
  skerry(point(1.4, WATER, minZ - 22.71), 6.2, true)
  skerry(point(maxX + 6.9, WATER, maxZ + 3), 5.8)
  const stage = course.hole.parts.find((p) => p.decor === 'redHouse')
  if (stage) {
    near.put('box', place(stage, 0, -0.21), 2.91, 0.24, 3.3, '#b67b50')
    for (const s of [-1, 1])
      for (const q of [-1, 1])
        near.put('rod', place(stage, s * 1.34, -0.53, q * 1.46), 0.18, 1.39, 0.18, '#693e2f')
  }
  for (let i = 0; i < 19; i++) {
    const x = minX - 1.6 - rnd() * 1.44
    const p = point(x, WATER, minZ + 1.6 + rnd() * 6.6)
    boulder(near, p, 0.7 + rnd() * 1.67, rnd, '#907d72')
    if (i < 11 * veg) {
      const o = place(p, 0, 0.24)
      clump(near, o, 0.53 + rnd() * 0.52, rnd, '#7b9b42')
      rushes.tuft(o, 1.13 + rnd() * 0.31, 4, '#a8c976')
    }
    surf.patch(p.x + 1, p.z, rnd() * 90, 3.3, 1.91)
  }
  for (const q of [point(minX - 0.61, 0, minZ - 0.46), point(maxX + 0.52, 0, minZ - 0.52)]) {
    near.put('taper', place(q, 0, -0.08), 0.18, 2.33, 0.18, '#624138')
    for (let i = 0; i < 3; i++)
      near.put('rod', place(q, 0, 0.61 + 0.15 * i), 0.185, 0.08, 0.185, '#ffeed1')
    near.put('cone', place(q, 0, 1.21), 0.28, 0.32, 0.28, '#d6382c')
  }
  const boat = steamer()
  boat.userData.drifting = true
  group.add(land.build(false), near.build(), needles.build(false), rushes.build(), surf.build(), boat)
  return {
    group,
    update(t) {
      const sec = t.reduced ? 0 : t.seconds
      boat.position.set(
        ((sec * 1.13 + 31) % 65) - 32,
        WATER + 0.055 * Math.sin(sec * 1.26),
        minZ - 13.84,
      )
      boat.rotation.set(0.052 * Math.cos(sec * 1.86), 0.083, 0.022 * Math.cos(sec * 0.97))
    },
  }
}
