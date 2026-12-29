import * as T from 'three'
import { groundShift } from './clearance'
import { WATER, floorAt } from '../course/geometry'
import { offset, point, seeded, type Point } from '../course/model'
import { Art, place } from './art'
import { soilAt } from '../course/landform'
import { Flowers } from './objects/blooms'
import { boulder, clump, tidalPalm } from './props'
import type { Designer } from './types'
import { Breakers } from './coast'
import { ginger } from './botany'
import { Strand } from './strand'
import { Relief, foliage } from './relief'
import { Foliage } from './foliage'
import { longtail } from './objects/longtail'
/** Two closed routes with separate water lanes beyond the green. */
export const longtails = (north: number, high: boolean) => [
  longtail(high, {
    size: 1.38,
    xRadius: 24.9,
    depth: 2.24,
    z: north - 4.25,
    phase: 2.627,
    rate: 0.0344,
  }),
  longtail(false, {
    size: 0.91,
    xRadius: 21.3,
    depth: 1.96,
    z: north + 3.74,
    phase: -0.61,
    rate: 0.035,
  }),
]
export const krabi: Designer = (course, detail) => {
  const group = new T.Group()
  const blooms = new Flowers(detail === 'high')
  const flowers = new Foliage('bougainvillea', detail)
  const strand = new Strand()
  const lilies = new Art({ rod: 'reed', mesh: 'blade' })
  const scene = new Relief(detail, true),
    beach = new Art({ orb: 'sand', stone: 'rock', clod: 'rock', mesh: 'cloth', leaf: 'leaves' }),
    rnd = seeded(4073)
  const high = detail !== 'low',
    density = course.hole.conditions.vegetation
  const { minX, maxX, minZ, maxZ } = course.bounds
  const north = Math.min(minZ - 10, -30)
  const east = Math.max(maxX + 16, 26)
  const mountains = [
    [-21, -44.5, 6.92, 18.4],
    [-15.9, -41, 2.1, 7.63],
    [-10.7, -52, 4.82, 12.14],
    [-9.9, -48, 2.66, 6.12],
    [-7, -61, 4.7, 8],
    [28.2, -39, 5.73, 10.37],
    [36, -37, 7.61, 22.12],
    [32, -31.6, 2.684, 12.07],
    [1.1, -69, 5.4, 7.3],
    [15.8, -58, 3.74, 4.56],
    [-26, -15, 5.519, 14.74],
    [-27.1, -22.4, 3.147, 7.37],
    [36, -6, 7.4, 16],
    [-13, 26, 6, 12],
    [13, 30, 7, 10],
    [-1, -78, 9, 8],
    [-34, -72.31, 16.8, 23.7],
    [-41, -64, 6, 16.3],
    [-42, -45, 10, 13],
  ]
  for (const [x, z, r, h] of mountains) {
    const zz = z < -25 ? z + north + 30 : z > 20 ? z + Math.max(0, maxZ - 5) : z
    const xx = x > 20 ? x + east - 26 : x < -18 ? x + Math.min(minX + 6, 0) : x
    scene.peak(
      'karst',
      point(xx, WATER - 0.45, zz),
      r,
      h,
      seeded(4073 + x * 697 + z * 341),
      density,
      Math.abs(z) > (detail === 'low' ? 35 : 57),
    )
  }
  if (high) {
    for (let j = 0; j < (detail === 'high' ? 12 : 6); j++) {
      const a = (j * 360) / 14 + 10
      const p = offset(point(), a, 91 + rnd() * 17)
      scene.peak(
        'karst',
        point(p.x, WATER - 0.3, p.z),
        9 + 12 * rnd(),
        (8 + 15 * rnd()) * (j === 0 ? 0.19 : 1),
        rnd,
        0,
        true,
      )
    }
  }
  // The island follows its round green when the player moves, rotates or
  // resizes it. Environment placement never relies on an original ID.
  // Keep the entire footprint of generated plants away from playable
  // layers, including a jetty the author adds next to the green.
  const exposed = (base: Point, radius: number) => {
    for (let i = 0; i < 9; i++) {
      const p = offset(base, i * 45, i === 8 ? 0 : radius)
      if (floorAt(course, p.x, p.z, 1.3)) return false
    }
    return true
  }
  const green = course.hole.parts.find((p) => p.kind === 'green')
  if (green) {
    const scale = Math.min(1.6, (green.width ?? 4) / 5.6)
    const onIsland = (x: number, y: number, d: number) => {
      const q = offset(green, green.yaw, d * scale, x * scale)
      return point(q.x, y, q.z)
    }
    for (const [x, d, r] of [
      [-1, -0.815, 4.65],
      [1.44, 0.375, 3.52],
      [-3.63, -3.155, 1.92],
    ]) {
      strand.bank(onIsland(x, -0.3, d), r * scale, '#ffd692', true, high)
    }
    for (let i = 0; i < 78; i++) {
      const a = (i / 77 - 0.5) * 222
      const p = offset(onIsland(-0.61, -0.58, -1.015), green.yaw + a, (4.65 + rnd() * 0.76) * scale)
      const sz = (0.38 + rnd() * 0.88) * scale
      if (exposed(p, sz * 0.5)) boulder(beach, p, sz, rnd, '#867666')
      if (i % 3 === 0 && density > 0 && exposed(p, 1.18 * scale))
        foliage(beach, place(p, 0, 0.28), (0.53 + rnd()) * scale, rnd, '#367845')
    }
    if (density > 0)
      for (let j = 0; j < 6; j++) {
        const p = offset(onIsland(-0.64, -0.21, -0.315), green.yaw + j * 36 - 90, 4.04 * scale)
        if (exposed(p, 0.9 * scale)) {
          flowers.tuft(p, 1.27 * scale, 5)
          blooms.bed(
            p,
            0.87 * scale,
            seeded(5721 + j),
            j % 2 ? '#ff8b38' : '#ff5166',
            high ? 12 : 5,
            0.66,
          )
        }
      }
  }
  const palms = course.hole.parts.filter((p) => tidalPalm(p) && soilAt(course, p.x, p.z) === undefined)
  const surf = new Breakers()
  const shoreline = seeded(41123)
  const shift = groundShift(course, -0.97 + 1.46 / 2)
  // Limit the cost of the generated understory independently from the palms.
  // All anchors keep their islands, even in a dense brush stroke.
  for (const [index, { x, z }] of palms.entries()) {
    const bank = strand.bank(point(x, -0.24, z), 1.586, '#edc586', index < 8, high)
    if (index >= (high ? 8 : 3)) continue
    const leaves = seeded(index * 1793 + 314)
    for (let i = 0; i < (high ? 28 : 12) * density; i++) {
      const root = bank(i * 137.5, 0.1 + leaves() * 0.529)
      const origin = place(root, 0, -0.091)
      if (i % 7 === 0 && exposed(origin, 0.81))
        flowers.tuft(origin, 0.69 + leaves() * 0.39, 4, 0xffdbac)
      const size = 0.41 + 0.594 * leaves()
      if (exposed(origin, size * 0.83)) {
        if (high) ginger(lilies, origin, size, leaves, i % 4 === 0, detail === 'high' && index < 4)
        else foliage(beach, origin, size, rnd, i % 2 ? '#337335' : '#789831', 9)
      }
    }
    if (shift > -0.39) {
      // A ragged, wet shingle line where the surf meets the limestone.
      for (let j = 0; j < (high ? 36 : 18); j++) {
        const a = j * (high ? 10 : 20)
        const base = bank(a, 0.958 + shoreline() * 0.097)
        base.y = WATER + 0.017
        if (high) {
          const size = 0.135 + shoreline() * 0.296
          if (detail === 'high') boulder(beach, base, size, shoreline, j % 3 ? '#5c5343' : '#796e5b')
          else
            beach.put(
              'stone',
              base,
              size * 1.1,
              size * 0.81,
              size,
              '#645a4a',
              shoreline() * 3,
              shoreline(),
              shoreline(),
            )
        }
        if (j % 2 === 0)
          surf.patch(
            base.x,
            base.z,
            a,
            1.05 + shoreline() * 0.73,
            0.645 + shoreline() * 0.35,
            WATER + 0.019,
          )
      }
    }
    for (let j = 0; j < 15; j++) {
      const q = bank(j * 24, 0.784 + leaves() * 0.105)
      const rock = place(q, 0, -0.072)
      if (exposed(rock, 0.62))
        boulder(beach, rock, 0.384 + leaves() * 0.517, rnd, j % 3 ? '#928070' : '#746650')
      if (density > 0 && j % 2 && exposed(q, 1)) {
        const root = place(bank(j * 24 + 9, 0.69), 0, -0.098)
        clump(
          lilies,
          root,
          0.487 + leaves() * 0.52,
          leaves,
          j % 3 ? '#779539' : '#71a055',
          high ? 9 : 5,
        )
        if (high) ginger(lilies, root, 0.638 + leaves() * 0.295, leaves, j % 3 === 0, detail === 'high')
      }
    }
  }
  const [boat, passing] = longtails(north, high)
  boat.group.userData.drifting = passing.group.userData.drifting = true
  const islands = beach.build()
  islands.add(strand.build(), flowers.build(), lilies.build(), blooms.build())
  islands.position.y = shift
  if (palms.length && shift > -0.39) {
    const foam = surf.build()
    foam.material.opacity = detail === 'low' ? 0.55 : 0.23
    group.add(foam)
  }
  group.add(scene.build(), islands, boat.group, passing.group)
  return {
    group,
    update(t) {
      const seconds = t.reduced ? 0 : t.seconds
      boat.update(seconds)
      passing.update(seconds)
    },
  }
}
