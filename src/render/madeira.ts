import * as T from 'three'
import { WATER, floorAt, trackSection } from '../course/geometry'
import { DEG, offset, point, seeded, type Point } from '../course/model'
import { Art, place, tint } from './art'
import { boulder, clump } from './props'
import { Foliage } from './foliage'
import { Breakers, yacht } from './coast'
import { sceneryBounds } from './clearance'
import { Relief, foliage } from './relief'
import type { Designer } from './types'

function villa(art: Art, p: Point, yaw: number, scale: number) {
  const at = (x: number, y: number, z: number) => offset(p, yaw, -z * scale, x * scale, y * scale)
  const box = (x: number, y: number, z: number, w: number, h: number, l: number, c: string, rx = 0) =>
    art.put('box', at(x, y, z), scale * w, scale * h, scale * l, c, DEG * yaw, rx)
  box(0, 0.728, 0, 2.95, 1.56, 1.91, '#fff0ce')
  box(0, 0.111, 0, 2.97, 0.23, 1.95, '#d3a664')
  box(0, 1.436, 0, 3.051, 0.095, 2.037, '#ecd19f')
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const x = j * 0.934 - 0.912
      const door = j === 1
      box(x, door ? 0.526 : 0.839, s * 0.955, 0.532, door ? 1.06 : 0.599, 0.056, '#eff6db')
      box(
        x,
        door ? 0.51 : 0.839,
        s * 0.98,
        0.412,
        door ? 1.02 : 0.485,
        0.039,
        door ? '#693033' : '#395061',
      )
      for (const t of [-1, 1])
        box(x + t * 0.29, door ? 0.54 : 0.839, s * 0.98, 0.143, door ? 1.076 : 0.6, 0.055, '#176c66')
      if (!door) {
        box(x, 0.83, s * 1.004, 0.032, 0.5, 0.023, '#e4d9b7')
        box(x, 0.83, s * 1.004, 0.431, 0.031, 0.023, '#e4d9b7')
        box(x, 0.52, s * 0.975, 0.59, 0.056, 0.17, '#e6c891')
      }
    }
    const ridge = at(s * 0.993, 2.027, 0),
      l = at(s * 1.65, 1.54, -1.136),
      r = at(s * 1.65, 1.54, 1.136)
    art.tri(ridge, l, r, '#c24b2c')
    if (s === 1)
      art.quad(r, at(-s * 1.65, 1.54, 1.136), at(-s * 0.993, 2.027, 0), ridge, '#b74226', '#ed9053')
    if (s === 1)
      art.quad(l, at(-s * 1.65, 1.54, -1.136), at(-s * 0.993, 2.027, 0), ridge, '#a4452f', '#c55d38')
    art.beam(ridge, l, scale * 0.061, '#e87f47')
    art.beam(ridge, r, scale * 0.061, '#e8834b')
    for (let i = 0; i < 19; i++) {
      const u = i / 9 - 1
      art.beam(at(0.982 * u, 2.027, 0), at(1.63 * u, 1.53, 1.127 * s), scale * 0.041, '#d86f46')
    }
  }
  box(0.74, 1.94, 0.39, 0.244, 0.72, 0.262, '#f1deb3')
  box(0.74, 2.23, 0.39, 0.34, 0.184, 0.324, '#e56e40')
}

export const madeira: Designer = (course, detail) => {
  const group = new T.Group(),
    stone = new Art('schist'),
    plots = new Art({ mesh: 'grass', bush: 'leaves', crown: 'leaves', stone: 'leaves', taper: 'bark' }),
    garden = new Art({
      box: 'schist',
      hex: 'rock',
      stone: 'rock',
      clod: 'rock',
      block: 'rock',
      crown: 'leaves',
      leaf: 'leaves',
      mesh: 'cloth',
    }),
    houses = new Art({ mesh: 'teak', rod: 'paint' }),
    sea = new Art({ mesh: 'cloth' }),
    flowers = new Foliage('bougainvillea', detail),
    surf = new Breakers(),
    rocks = new Relief(detail),
    rnd = seeded(6201)
  const { minX, maxX, minZ, maxZ } = sceneryBounds(course)
  const low = detail === 'low',
    veg = course.hole.conditions.vegetation
  /** Following the contour, each terrace has a dry stone face, horizontal
   * growing bed, plants and a slightly uneven edge that casts a short shadow. */
  function terraces(base: Point, w: number, n: number, s: number, far: boolean) {
    const steps = far || low ? 17 : 33
    const a = 6.28 * rnd(),
      b = 6.28 * rnd()
    const trace = (level: number, i: number, top: boolean) => {
      const x = (i * 2 * Math.PI) / steps
      const r = w * (0.49 - (0.276 * level) / n)
      const l =
        r *
        (0.951 +
          0.057 * Math.cos(3 * x - a) +
          0.026 * Math.cos(7 * x + b) +
          0.041 * Math.sin(x * 5 + b - level * 0.49))
      const q = place(
        base,
        level * s * 0.49,
        1.02 * level + 0.076 * Math.sin(5 * x + a) + 0.126 * Math.cos(3 * x - b),
        level * 0.169,
      )
      return place(q, Math.cos(x) * l, top ? 1.031 : 0, Math.sin(x) * l * 0.789)
    }
    for (let k = 0; k < n; k++) {
      const field = tint(k % 2 ? '#648c39' : '#879442', 0.81 + 0.41 * rnd())
      for (let j = 0; j < steps; j++) {
        const side = trace(k, j, true),
          next = trace(k, j + 1, true)
        stone.quad(trace(k, j, false), trace(k, j + 1, false), next, side, '#6f5947', '#b2a488')
        if (k === n - 1)
          plots.tri(side, next, place(base, k * s * 0.49, k * 1.02 + 1, k * 0.169), field)
        else plots.quad(side, next, trace(k + 1, j + 1, false), trace(k + 1, j, false), field)
        if (veg <= 0 || rnd() > (far ? 0.49 : 0.84) * veg) continue
        const r = 0.45 + rnd() * (far ? 1.58 : 0.879)
        const plant = place(side, 0, 0.074)
        const color = tint(['#537430', '#42602e', '#607b34', '#839238'][j % 4], 0.729 + rnd() * 0.491)
        plots.put(far || low ? 'stone' : 'bush', plant, r * 1.49, r * 0.898, r * 1.35, color, j)
        if (!far && j % 6 === 1 && k % 2 && veg > 0)
          flowers.tuft(plant, r, 3, k % 3 ? '#ffcba8' : '#ffb9cf')
        else if (!far && j % 2 && k % 3) foliage(garden, plant, r, rnd, '#5e8a36', low ? 5 : 12)
      }
    }
    const centre = place(base, n * s * 0.49, n * 1.02 - 0.14, n * 0.16)
    villa(houses, centre, 16 + n * 29, 0.741 + w * 0.016)
    if (!far) {
      for (const sign of [-1, 1]) {
        const p = place(centre, sign * 1.97, -0.11, sign * 0.91)
        if (veg > 0) {
          plots.put('taper', place(p, 0, 0.587), 0.267, 1.331, 0.295, '#593e29')
          plots.put('crown', place(p, 0, 1.346), 1.461, 1.47, 1.521, '#678139', sign)
        }
      }
    }
  }
  for (let i = 0; i < 7; i++) {
    const q = point(minX - 11.29 - rnd() * 3.88, WATER - 0.37, 19 - i * 10.8)
    terraces(q, 16 + rnd() * 3.9, 6 + Math.floor(rnd() * 8), -1, i > 4)
  }
  for (let i = 0; i < 4; i++) {
    const q = point(maxX + 16 + i * 8, WATER - 0.283, 9 + i * 6)
    terraces(q, 20 + i * 3, 7 + i, 1, true)
  }
  for (let i = 0; i < 11; i++) {
    const q = point(minX - 45.5 - Math.cos(i * 0.93) * 5.14, WATER - 1.6, minZ - 57 + i * 9.67)
    rocks.peak('crag', q, 9.34 + rnd() * 9.7, 19 + rnd() * 18, rnd, veg * 0.99, true)
  }
  for (let i = 0; i < 5; i++) {
    const q = point(-7.18 + i * 5, WATER - 0.86, minZ - 26 - i * 9)
    rocks.peak('crag', q, (14 - i) * 0.51, 13.43 - 1.41 * i, rnd, veg * 0.617, i > 1)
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
      const q = offset(inner.center, inner.yaw, 0, Math.sign(owner.turn ?? 1) * 4.57, -1)
      for (let i = 0; i < 7; i++) {
        const h = 4.94 - 0.49 * i,
          base = offset(q, 51 * i, i * 0.21)
        if (!space(base, 1.85)) continue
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
        garden.put('clod', base, 2.411, h * 1.87, 2.156, tint('#847464', 0.69 + rnd() * 0.51), i, 0.06)
        if (veg <= 0) continue
        for (let l = 0; l < (low ? 7 : 19); l++) {
          const side = offset(base, i * 27 + l * 137, 0.975, 0, h * rnd() * 0.765)
          foliage(garden, side, 1.12, rnd, '#568338', 7)
          if (l % 3 === 0) flowers.tuft(side, 1.136, 3, l % 2 ? '#ffdab6' : '#ffb9cf')
        }
        garden.put(
          'crown',
          place(base, 0, h * 0.79),
          1.79,
          1.28,
          1.75,
          tint('#578336', 0.65 + rnd() * 0.57),
          i,
        )
        if (veg > 0)
          flowers.tuft(place(base, 0, h * 0.863), 1.71, low ? 3 : 6, i % 2 ? '#ffd3e4' : '#ffcea8')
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
        'clod',
        place(v.center, 0, -0.835 * h - 0.356),
        w * 1.18,
        h * 1.244,
        2.39,
        tint('#947967', 0.73 + 0.61 * rnd()),
        0.12 * j,
      )
      const edge = offset(v.left, v.yaw, 0, -0.73, -v.left.y - 0.49)
      boulder(garden, edge, 0.96, rnd, '#6d5149')
      if (veg > 0 && j % 3 === 0) clump(garden, place(edge, 0, 0.4), 0.79, rnd, '#3f8f45')
      surf.patch(edge.x, edge.z, v.yaw, 5.43, 3.37)
      if (j % 2 === 0 && veg > 0) {
        const pergola = offset(v.left, v.yaw, 0, -0.725, -0.47)
        if (space(pergola, 0.54)) {
          garden.put(
            'box',
            offset(pergola, v.yaw, 0, 0.254, -0.077),
            0.98,
            0.43,
            1.31,
            '#af835c',
            v.yaw * DEG,
          )
          flowers.tuft(pergola, 0.926, 5, j % 3 ? '#ffd4b5' : '#ffd1ee')
          foliage(garden, pergola, 0.82, rnd, '#639849', 11)
        }
      }
    }
  }
  for (let j = 0; j < 11; j++) {
    const q = point(maxX + 1 + j * 4.68, WATER, minZ - 12 - rnd() * 37)
    yacht(sea, q, j % 3 === 0 ? 94 : -71, 1.97 + rnd() * 2.116, j % 2 ? '#d94436' : '#287c9c')
  }
  const foam = surf.build()
  group.add(
    rocks.build(),
    plots.build(false),
    stone.build(false),
    flowers.build(),
    houses.build(false),
    sea.build(false),
    garden.build(),
    foam,
  )
  return {
    group,
    update(t) {
      const s = t.reduced ? 0 : t.seconds
      foam.position.z = 0.29 * Math.sin(s * 1.37)
      foam.position.x = 0.17 * Math.cos(s * 1.71)
      foam.position.y = 0.026 * Math.sin(s * 1.33)
      foam.visible = maxZ - minZ < 100
    },
  }
}
