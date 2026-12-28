import * as T from 'three'
import { Foliage } from './foliage'
import { Breakers, landscapeGrid, yacht } from './coast'
import { batches, local, buildKit } from './objects/kit'
import { seaside } from './objects/seaside'
import { groundShift, sceneryBounds } from './clearance'
import { WATER } from '../course/geometry'
import { clamp, blend, mix, part, point, seeded, type Point } from '../course/model'
import { Art, place, tint } from './art'
import { Meadow } from './reeds'
import type { Designer } from './types'

function tower(art: Art, p: Point, glass: Art, detailed: boolean) {
  const at = (x: number, y: number, z: number) => place(p, x, y, z)
  const white = '#f9efd6',
    red = '#dd4837',
    blue = '#316689'
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      art.beam(at(x * 1.35, -0.3, z * 1.35), at(x * 0.98, 2.4, z * 0.98), 0.16, white, 'box')
      art.beam(at(x * 1.25, 0.25, z * 1.25), at(-x * 1.04, 2, z * 1.04), 0.11, white, 'box')
      art.put('box', at(x * 1.47, 2.83, z * 1.45), 0.086, 0.86, 0.086, white)
    }
  art.put('box', at(0, 2.28, 0), 3.25, 0.2, 3.16, red)
  for (const side of [-1, 1]) {
    art.put('box', at(0, 3.23, 1.46 * side), 3.08, 0.1, 0.09, white)
    art.put('box', at(1.46 * side, 3.23, 0), 0.09, 0.1, 3, white)
    for (let i = 0; i < 8; i++) {
      art.put('box', at((i - 3.5) * 0.37, 2.82, 1.46 * side), 0.042, 0.84, 0.042, white)
      art.put('box', at(1.46 * side, 2.82, (i - 3.5) * 0.37), 0.042, 0.84, 0.042, white)
    }
  }
  art.put('box', at(0, 2.98, 0), 2.16, 1.26, 2, white)
  glass.put('box', at(0, 3.92, 0), 2.12, 0.73, 1.96, blue)
  for (const x of [-1, 0, 1])
    for (const s of [-1, 1]) {
      art.put('box', at(1.04 * x, 3.91, s), 0.08, 0.85, 0.08, white)
      art.put('box', at(1.04 * s, 3.91, x), 0.08, 0.85, 0.08, white)
    }
  if (detailed) {
    // Weatherboard cladding, sills, fascias and cabin slats.
    for (let i = 0; i < 8; i++) {
      const plinth = 2.455 + i * 0.148
      art.put('box', at(0, plinth, 0), 2.18, 0.022, 2.025, i % 2 ? '#dcc7a9' : '#d6c9b2')
    }
    for (const y of [3.563, 4.255]) art.put('box', at(0, y, 0), 2.257, 0.069, 2.067, white)
    for (const i of [-1, 1]) {
      art.put('box', at(i * 1.07, 3.913, 0), 0.052, 0.849, 0.076, white)
      art.put('box', at(0, 3.913, i * 1.016), 0.056, 0.849, 0.061, white)
      // Stair rail.
      const rail = (u: number, t: number) => at(0.65 + i * 0.493, 2.28 - u * 2.35 + t, 1.58 + 1.853 * u)
      art.beam(rail(0, 0.84), rail(1, 0.84), 0.061, white, 'box')
      for (let j = 0; j <= 4; j++)
        art.beam(rail(j * 0.25, 0), rail(j * 0.25, 0.859), 0.042, white, 'box')
    }
    // A red and cream rescue ring hanging from the west corner.
    const ring = (angle: number, r: number) =>
      at(-0.812 + Math.sin(angle) * r, 2.845 + Math.cos(angle) * r, 1.53)
    for (let i = 0; i < 32; i++) {
      const a = (i * Math.PI) / 16,
        b = ((i + 1) * Math.PI) / 16
      art.beam(ring(a, 0.28), ring(b, 0.28), 0.103, i % 8 < 3 ? white : '#ef421e')
      art.beam(ring(a, 0.366), ring(b, 0.366), 0.019, '#ebd4af')
      if (i % 8 === 0) art.beam(ring(a, 0.278), ring(a, 0.368), 0.029, white)
    }
  }
  art.put('box', at(0, 4.35, 0), 2.64, 0.18, 2.46, red, 0, 0, 0.055)
  art.put('box', at(0, 4.46, 0), 2.9, 0.082, 2.64, white, 0, 0, 0.055)
  art.put('box', at(0, 3.05, 1.01), 0.68, 0.22, 0.07, red)
  art.put('box', at(0, 3.05, 1.01), 0.22, 0.68, 0.07, red)
  art.beam(at(-1, 4, 0), at(-1, 6.41, 0), 0.049, white)
  art.quad(at(-1, 6.35, 0), at(0.3, 6.17, 0.12), at(0.27, 5.64, 0.12), at(-1, 5.8, 0), '#ffaa28')
  art.quad(at(-1, 6.35, 0), at(0.3, 6.17, 0.12), at(0.3, 5.93, 0.12), at(-1, 6.08, 0), red)
  for (const sign of [-1, 1])
    art.beam(
      at(0.65 + sign * 0.44, 2.35, 1.54),
      at(0.65 + sign * 0.44, -0.16, 3.5),
      0.107,
      white,
      'box',
    )
  for (let i = 0; i < 9; i++)
    art.put('box', at(0.65, 2.27 - i * 0.263, 1.58 + 0.21 * i), 0.94, 0.118, 0.24, '#c79669')
}

export const tylosand: Designer = (course, detail) => {
  const group = new T.Group(),
    buildings = new Art({ rod: 'alloy', mesh: 'cloth', box: 'paint', taper: 'bark' }),
    detailArt = new Art({ mesh: 'cloth', box: 'teak' }),
    trees = new Foliage('spruce', detail),
    boats = new Art({ mesh: 'cloth' }),
    surf = new Breakers(),
    kit = batches(detail !== 'low'),
    rnd = seeded(901)
  const { minX, maxX, minZ, maxZ } = sceneryBounds(course)
  const fixed = seeded(281)
  const edge = minZ - 4.85
  const shoulder = (x: number, z: number) => {
    const d = Math.max(0, minX - x - 0.26, x - maxX - 0.26)
    const rolling =
      1.96 +
      0.83 * Math.sin(z * 0.39 + x * 0.342) +
      0.71 * Math.sin(x * 0.33 - z * 0.64) +
      0.25 * Math.cos(x * 1.14 + z)
    const high = clamp((z - edge - 4.2) / 5.5, 0, 1) * clamp((d - 1.6) / 8.3, 0, 1)
    const hill =
      clamp(d / 5, 0, 1) *
      (0.381 + 0.21 * Math.cos(z * 0.44 + x * 0.87) + 0.09 * Math.sin(z * 1.38 + x * 0.68))
    const seaWind = clamp(d / 1.94, 0, 1) * clamp((z - edge - 2.8) * 0.417, 0, 1)
    const scoops =
      0.119 * Math.sin(2.21 * x + 0.624 * z) * Math.cos(1.37 * z - 0.824 * x) +
      0.033 * Math.sin(4.16 * x + 0.92 * z) +
      0.011 * Math.cos(z * 4.653 - x * 5.25)
    const y =
      -0.416 +
      hill +
      high * rolling +
      0.029 * Math.cos(x * 1.32 + z * 0.858) +
      seaWind * (scoops + 0.085)
    const shore = clamp((z - edge + 2 + Math.cos(x * 0.26) * 0.46) / 4.3, 0, 1)
    return point(x, mix(-1.32, y, shore), z)
  }
  const low = detail === 'low',
    veg = course.hole.conditions.vegetation
  const beach = landscapeGrid(
    low ? 88 : detail === 'high' ? 185 : 130,
    low ? 69 : detail === 'high' ? 149 : 112,
    (u, v) => {
      const s = 2 * u - 1
      const x = mix(minX - 11, maxX + 11, u) + 50 * s ** 7
      const z = mix(edge - 4, maxZ + 5, v) + 66 * v ** 11
      const q = shoulder(x, z)
      const shade =
        0.96 + Math.cos(q.z * 0.35 + q.x * 0.47) * 0.044 + Math.sin(q.x * 1.53 - q.z) * 0.029
      return [q, tint('#f3d09d', shade)]
    },
    'sand',
  )
  for (let i = 0; i < 78 * veg; i++) {
    const side = i % 2 ? -1 : 1
    const x = (side > 0 ? maxX : minX) + side * (10 + 33 * rnd())
    const p = shoulder(x, edge + 11 + rnd() * 40)
    trees.fir(buildings, place(p, 0, -0.52), 2.65 + rnd() * 5.13, true)
  }
  const grass = new Meadow('marram', detail)
  const fringe = seeded(5721)
  for (let i = 0; i < (low ? 74 : 184) * veg; i++) {
    const s = i % 2 ? -1 : 1
    const near = i < 70,
      x = (s > 0 ? maxX : minX) + s * (0.55 + (near ? 3.4 : 10) * rnd())
    const z = minZ + 0.35 + rnd() * (maxZ - minZ + 3.46)
    const p = place(shoulder(x, z), 0, -0.12)
    const size = 0.49 + 0.84 * rnd()
    if (near || i % 3 || !low) {
      grass.add(place(p, 0, 0.076), size, i % 3 ? '#ececce' : '#cee48f')
      const tufts = low ? 0 : near ? 2 : 0
      for (let j = 0; j < tufts; j++) {
        const q = shoulder(x + fringe() * 0.96 - 0.48, z + fringe() * 1.25 - 0.625)
        grass.add(place(q, 0, -0.045), size * (0.32 + 0.416 * fringe()), j % 2 ? '#e4f3af' : '#eaddbe')
      }
    }
  }
  // Flat wave-worn stones and shell fragments along wind-scoured troughs.
  if (!low)
    for (let j = 0; j < 68; j++) {
      const a = j % 2 ? maxX + 0.31 + fixed() * 5.82 : minX - 0.31 - fixed() * 5.82
      const b = mix(minZ, maxZ, fixed())
      for (let k = 0; k < 8; k++) {
        const root = shoulder(a + fixed() * 0.86, b + fixed() * 0.25)
        const w = 0.029 + 0.114 * fixed() ** 2
        const col = k % 3 === 0 ? '#eadfc3' : k % 4 ? '#a57d5a' : '#6d605a'
        detailArt.put(
          'stone',
          place(root, 0, -0.01),
          w * 1.28,
          w * 0.466,
          w,
          tint(col, 0.71 + 0.54 * fixed()),
          6 * fixed(),
          0.34 * fixed(),
        )
      }
    }
  tower(buildings, place(shoulder(maxX + 3.4, minZ - 2.37), 0, -0.115), kit.glass, !low)
  const lounge = (i: number, x: number, z: number, shade: boolean) => {
    const at = place(shoulder(x, z), 0, -0.07)
    const p = {
      ...part('decor', 'sand-' + i, x, z, at.y, 12 + 9 * rnd()),
      decor: shade ? ('parasol' as const) : ('lounger' as const),
      height: shade ? 2.36 : 0.77,
      color: i % 4 < 2 ? '#d54932' : '#316597',
    }
    seaside(local(kit, p, !low))
  }
  for (let i = 0; i < 6; i++) {
    const x = minX - 4.6 - i * 3.47,
      z = minZ - 1.35 + 0.53 * Math.cos(i)
    lounge(i * 2, x, z, true)
    lounge(i * 2 + 1, x + 0.57, z + 0.55, false)
  }
  // Timber fence on the path through the dunes.
  for (const s of [-1, 1]) {
    let start: Point | undefined
    for (let i = 0; i < 23; i++) {
      const p = shoulder(
        (s < 0 ? minX : maxX) + s * (3.46 + 0.47 * Math.sin(i * 0.72)),
        minZ + 0.7 + i * 0.94,
      )
      const tip = place(p, rnd() * 0.12, 0.72 + rnd() * 0.16, 0.04)
      detailArt.beam(place(p, 0, -0.44), tip, 0.104, tint('#bb8556', 0.72 + 0.41 * rnd()), 'box')
      if (start) {
        for (const y of [-0.11, -0.38]) {
          const sag = 0.044 + 0.058 * fixed()
          const count = low ? 2 : 6
          let a = place(start, 0, y)
          for (let j = 1; j <= count; j++) {
            const t = j / count
            const c = place(
              blend(start, tip, t),
              0.024 * Math.sin(t * Math.PI),
              y - 4 * t * (1 - t) * sag,
            )
            detailArt.beam(a, c, 0.033, tint('#aa815b', 0.86 + 0.25 * t))
            a = c
          }
          if (!low) detailArt.put('rod', place(tip, 0, y), 0.163, 0.066, 0.163, '#72533b')
        }
      }
      start = tip
    }
  }
  for (let i = 0; i < 9; i++) {
    const p = point(-34 + i * 9.56 + 4 * rnd(), WATER, edge - 21 - rnd() * 41)
    yacht(
      boats,
      p,
      i % 3 ? -64 + 22 * rnd() : 71,
      2.1 + 2.49 * rnd(),
      ['#c64f3b', '#3a6496', '#fff4d6'][i % 3],
    )
  }
  for (let i = 0; i < 96; i++) {
    const x = (rnd() - 0.5) * 122
    surf.patch(x, edge + 0.3 - rnd() * 3.7, 4 * rnd() - 2, 6 + rnd() * 15, 1.4 + rnd() * 2.49)
  }
  const foam = surf.build()
  const gulls = Array.from({ length: 6 }, (_, i) => {
    const bird = new Art()
    for (const s of [-1, 1]) {
      bird.tri(point(), point(s * 0.26, 0.12), point(s * 0.17, 0.054, 0.14), '#fff5dc')
      bird.tri(
        point(s * 0.16, 0.081, 0.14),
        point(s * 0.26, 0.12),
        point(s * 0.46, -0.01, 0.058),
        '#383840',
      )
    }
    const b = bird.build(false)
    b.position.set(-6 + i * 1.4, 4 + Math.sin(i) * 1.13, edge - 3 - i * 2.4)
    return b
  })
  const land = new T.Group()
  buildKit(land, kit)
  land.add(trees.build(false), grass.build(), beach, buildings.build(), detailArt.build())
  land.position.y = groundShift(course, -0.34)
  const marina = boats.build(false)
  marina.userData.drifting = true
  group.add(land, foam, marina, ...gulls)
  return {
    group,
    update(t) {
      const sec = t.reduced ? 0 : t.seconds
      marina.position.y = 0.044 * Math.sin(sec * 1.01)
      marina.position.x = 5 * Math.sin(sec * 0.038)
      foam.position.z = 0.42 * Math.sin(sec * 1.14)
      gulls.forEach((g, i) => {
        g.position.x = -6 + i * 1.4 + Math.sin(sec * 0.24 + i * 0.27) * 6
        g.rotation.z = Math.sin(sec * 1.9 + i) * 0.3
        g.position.y = 4 + Math.sin(i + sec * 0.48) * 1.13
      })
    },
  }
}
