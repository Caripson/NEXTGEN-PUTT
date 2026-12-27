import * as T from 'three'
import { WATER, floorAt, trackSection } from '../course/geometry'
import { DEG, offset, point, seeded, type Point } from '../course/model'
import { Art, place, tint } from './art'
import { blossoms, boulder, clump, house } from './props'
import type { Designer } from './types'

export const madeira: Designer = (course, detail) => {
  const group = new T.Group(),
    terrain = new Art(),
    garden = new Art(),
    surf = new Art(),
    rnd = seeded(6201)
  const { minX, maxX, minZ, maxZ } = course.bounds
  const low = detail === 'low',
    veg = course.hole.conditions.vegetation
  function terrace(base: Point, w: number, n: number) {
    for (let i = 0; i < n; i++) {
      const r = w * (1 - (0.66 * i) / n)
      const q = place(base, -i * 0.38, i * 1.23)
      terrain.put('hex', q, r, 1.55, r * 0.87, tint('#966448', 0.79 + 0.41 * rnd()), 0.15)
      terrain.put(
        'hex',
        place(q, 0, 0.77),
        r * 1.005,
        0.27,
        r * 0.87,
        tint('#7a9e3a', 0.67 + 0.55 * rnd()),
        0.15,
      )
      for (let j = 0; j < 6 * veg; j++) {
        const o = offset(place(q, 0, 1.25), j * 27 - 104, r * 0.427)
        terrain.put('leaf', o, 2.1, 1.46, 1.66, tint('#407c37', 0.72 + rnd() * 0.55), j * 0.83)
      }
    }
    house(
      terrain,
      place(base, -(n - 1) * 0.38, n * 1.23 - 0.45),
      Math.min(3.69, w * 0.29),
      -15,
      '#fff2d6',
    )
    terrain.put('box', place(base, -(n - 1) * 0.38, n * 1.23 + 2.35), 3.7, 0.67, 5.04, '#c54b2b', -0.27)
  }
  for (let i = 0; i < 8; i++) {
    const q = point(minX - 14 - rnd() * 7, -1, 18 - i * 11)
    terrace(q, 16 + rnd() * 10, 5 + Math.floor(rnd() * 12))
  }
  for (let i = 0; i < 5; i++) {
    const q = point(maxX + 21 + i * 10, -1, 14 + i * 6)
    terrace(q, 20 + i * 4, 7 + i)
  }
  for (let i = 0; i < 5; i++) {
    const q = point(-9 - i * 2.7, -1.66, minZ - 32 - i * 6)
    terrain.put(
      'stone',
      q,
      23 + rnd() * 18,
      17 + i * 3,
      20,
      tint('#395766', 0.87 + rnd() * 0.56),
      0.16 * i,
    )
    terrain.put('stone', place(q, 0, 2.33), 19 + i, 12 + i * 3, 17, '#638744', 0.16 * i)
  }
  // Keep the eroded rock and pale retaining wall clear of lower playable decks.
  const space = (p: Point, radius: number, ceiling = Infinity) => {
    for (let i = 0; i <= 8; i++) {
      const probe = offset(p, i * 45, i === 8 ? 0 : radius)
      if (floorAt(course, probe.x, probe.z, ceiling)) return false
    }
    return true
  }
  for (const { sections, owner } of course.strips) {
    if (owner.kind === 'bridge') continue
    if (owner.kind === 'bank') {
      const inner = trackSection(owner, 0.57)
      const q = offset(inner.center, inner.yaw, 0, Math.sign(owner.turn ?? 1) * 4.27, -1)
      for (let i = 0; i < 7; i++) {
        const h = 4.94 - 0.49 * i,
          base = offset(q, 51 * i, i * 0.21)
        if (!space(base, 1.29)) continue
        if (base.y > WATER + 2.8)
          garden.put(
            'hex',
            place(base, 0, (WATER - base.y) / 2),
            2.48,
            base.y - WATER + 1.5,
            2.34,
            '#926148',
            i,
          )
        garden.put('stone', base, 2.65, h * 2, 2.44, tint('#855744', 0.69 + rnd() * 0.51), i, 0.12)
        garden.put(
          'leaf',
          place(base, 0, h * 0.79),
          2.35,
          1.88,
          2.12,
          tint('#578336', 0.65 + rnd() * 0.57),
          i,
        )
        if (veg > 0)
          blossoms(
            garden,
            place(base, 0, h * 0.88),
            low ? 5 : 12,
            0.85,
            rnd,
            i % 2 ? '#ed3c77' : '#f1782f',
          )
      }
    }
    const n = Math.max(2, Math.round((owner.length ?? 2) / 0.67))
    for (let j = 0; j < n; j++) {
      const v = sections.length > 1 ? trackSection(owner, (j + 0.5) / n) : sections[0]
      const w = owner.width ?? 2.3
      const h = v.center.y - WATER
      if (h <= 0 || !space(v.center, w * 0.54, v.center.y - 0.92)) continue
      // The stone blocks follow both edges of the bank instead of spanning the arc.
      for (const side of [-1, 1]) {
        const q = side < 0 ? v.left : v.right
        const base = offset(q, v.yaw, 0, -side * 0.1, -0.57)
        const length = ((owner.length ?? 2) - side * (owner.turn ?? 0) * DEG * w * 0.5) / n
        garden.put('box', base, 0.43, 0.83, length + 0.021, j % 3 ? '#d2ad89' : '#f6d2a4', v.yaw * DEG)
        garden.put('box', place(base, 0, 0.35), 0.49, 0.11, length + 0.065, '#ffe8c7', v.yaw * DEG)
      }
      garden.put(
        'stone',
        place(v.center, 0, -0.8 * h),
        w * 1.18,
        h * 1.41,
        2.39,
        tint('#9b6b50', 0.73 + 0.61 * rnd()),
        0.12 * j,
      )
      const edge = offset(v.left, v.yaw, 0, -0.73, -v.left.y - 0.49)
      boulder(garden, edge, 0.96, rnd, '#6d5149')
      if (veg > 0 && j % 3 === 0) clump(garden, place(edge, 0, 0.4), 0.79, rnd, '#3f8f45')
      for (let i = 0; i < 7; i++) {
        const p = offset(edge, v.yaw, rnd(), -0.63 - rnd() * 1.28)
        surf.put(
          'leaf',
          point(p.x, WATER + 0.055, p.z),
          0.19 + rnd() * 0.78,
          0.047,
          0.09 + rnd() * 0.34,
          i % 3 ? '#ace9e4' : '#f6fff9',
          rnd() * 3,
        )
      }
    }
  }
  for (let j = 0; j < 13; j++) {
    const q = point(maxX + 1 + j * 2.67, WATER, minZ - 12 - rnd() * 19)
    terrain.put('stone', q, 2.2, 0.69, 0.78, '#fdf1d5')
    terrain.tri(
      place(q, 0, 0.39),
      place(q, 0, 3.54),
      place(q, -1.3, 0.36),
      j % 3 ? '#fff5d5' : '#e55235',
    )
    terrain.tri(place(q, 0.06, 0.36), place(q, 0.06, 2.67), place(q, 1.05, 0.37), '#f4b334')
  }
  const foam = surf.build(false, false)
  group.add(terrain.build(false), garden.build(), foam)
  return {
    group,
    update(t) {
      const s = t.reduced ? 0 : t.seconds
      foam.position.z = 0.29 * Math.sin(s * 1.37)
      foam.position.x = 0.17 * Math.cos(s * 1.71)
      foam.position.y = 0.044 * Math.sin(s * 1.33)
      foam.visible = maxZ - minZ < 100
    },
  }
}
