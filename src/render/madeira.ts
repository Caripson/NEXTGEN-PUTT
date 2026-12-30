import * as T from 'three'
import { WATER, floorAt, trackSection } from '../course/geometry'
import { DEG, offset, point, seeded, type Point } from '../course/model'
import { Art, place, tint } from './art'
import { boulder } from './props'
import { ginger } from './botany'
import { escarpment } from './escarpment'
import { Foliage } from './foliage'
import { Breakers, yacht } from './coast'
import { sceneryBounds } from './clearance'
import { Relief } from './relief'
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
    plots = new Art({ mesh: 'grass', bush: 'leaves', crown: 'leaves', taper: 'bark' }),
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
    rocks = new Relief(detail, true),
    growth = new Art({ mesh: 'blade', rod: 'bark' }),
    spray = new Foliage('spray', detail === 'low' ? 'low' : 'medium'),
    grove = new Foliage('spray', detail === 'high' ? 'medium' : 'low'),
    border = new Art('masonry'),
    vines = new Art({ taper: 'bark', rod: 'teak' }),
    petals = seeded(2785),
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
        // Interpolate the contour between plantings without changing their spacing.
        const side = trace(k, j, true)
        for (const t of [j, j + 0.5]) {
          const start = t === j ? side : trace(k, t, true)
          const next = trace(k, t + 0.5, true)
          stone.quad(trace(k, t, false), trace(k, t + 0.5, false), next, start, '#6f5947', '#b2a488')
          if (k === n - 1)
            plots.tri(start, next, place(base, k * s * 0.49, k * 1.02 + 1, k * 0.169), field)
          else plots.quad(start, next, trace(k + 1, t + 0.5, false), trace(k + 1, t, false), field)
        }
        if (veg <= 0 || rnd() > (far ? 0.49 : 0.84) * veg) continue
        const r = 0.387 + rnd() * (far ? 1.68 : 0.916)
        const plant = place(side, 0, 0.033)
        const color = tint(['#537430', '#42602e', '#607b34', '#839238'][j % 4], 0.647 + rnd() * 0.43)
        const front = !far && k > 0 && (j < steps * 0.277 || j > steps * 0.75)
        const leaves = front ? spray : grove
        plots.put('bush', plant, r * 1.14, r * 0.714, r * 1.248, color, j)
        if (front || !low)
          leaves.crown(
            plant,
            j * 137.508,
            r * (far ? 0.935 : 0.826),
            front ? 2 : 1,
            k % 2 ? 0xb9d396 : 0xdbeca3,
          )
        if (!front) continue
        if (k % 2 && j % 4 === 0) {
          flowers.tuft(plant, r * 0.86, 3, k % 3 ? '#ffcba8' : '#ffb9cf')
          flowers.drape(plant, 90, r, Math.min(r * 0.697, 0.786))
        } else if (j % 3 === 0) spray.drape(plant, 90, r * 0.819, Math.min(r * 0.93, 0.93))
        else if (k % 4 === 1 && !low) ginger(growth, plant, r * 0.83, petals, false, false)
        if (k % 3 === 0 && j % 3 === 0) {
          // Vineyard stakes follow the curve of the dry-stone ledge.
          let prev: Point | undefined
          for (let l = 0; l <= 3; l++) {
            const root = trace(k, j + l, true)
            const at = place(root, 0, 0.736)
            vines.beam(root, at, 0.059, '#754920', 'taper')
            if (prev) vines.beam(prev, at, 0.024, '#63402d')
            prev = at
          }
        }
      }
    }
    const centre = place(base, n * s * 0.49, n * 1.02 - 0.14, n * 0.16)
    villa(houses, centre, 16 + n * 29, 0.741 + w * 0.016)
    if (!far) {
      for (const sign of [-1, 1]) {
        const p = place(centre, sign * 1.97, -0.11, sign * 0.91)
        if (veg > 0) {
          // Slender cypress stands around the villa roofs.
          const h = 2.76 + petals() * 1.89
          vines.beam(p, place(p, 0, h * 0.904), 0.148, '#57412d', 'taper')
          for (let j = 0; j < 7; j++) {
            const q = place(p, 0, h * (0.243 + j * 0.108))
            const w = h * (0.236 - j * 0.0216)
            plots.put('bush', q, w, 0.426 * h, w, tint('#37572d', 0.815 + 0.17 * petals()), j)
            grove.crown(q, 157 * j, w * 0.793, low ? 1 : 2, 0x84998f)
          }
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
  // Keep the decorative budget bounded on courses made of very long
  // strips. Every strip retains its wall, even when plantings thin out.
  let crags = low ? 3 : 6
  const rimTicks = course.strips.reduce(
    (n, s) => n + Math.max(2, Math.round((s.owner.length ?? 2) / 0.67)),
    0,
  )
  const stride = Math.max(1, Math.ceil(rimTicks / (low ? 98 : 185)))
  let station = 0
  for (const { sections, owner } of course.strips) {
    if (owner.kind === 'bridge') continue
    if (owner.kind === 'bank') {
      const inner = trackSection(owner, 0.57)
      const q = offset(inner.center, inner.yaw, 0, Math.sign(owner.turn ?? 1) * 4.57, -1)
      if (crags > 0 && space(q, 2.77) && q.y > WATER + 0.86) {
        crags--
        const bottom = point(q.x, WATER - 0.679, q.z)
        rocks.peak(
          'islet',
          bottom,
          2.046,
          q.y - bottom.y + 3.546,
          rnd,
          veg * 1.18,
          false,
          (root, yaw, w, i) => {
            if (root.y < q.y - 1.06 || i % 6) return
            if (i % 18 === 0 || i % 42 === 0) {
              flowers.crown(root, yaw, Math.max(w * 1.41, 0.331), 3, 0xffb5c2)
              flowers.drape(root, yaw, 0.664, 0.41)
            } else if (i % 12 === 0) ginger(growth, root, 0.584 + w * 0.57, petals, i % 24 === 0, !low)
            else spray.drape(root, yaw, w * 1.9, 0.762 + w)
          },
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

      if (station++ % stride) continue
      const edge = offset(v.left, v.yaw, 0, -0.73, -v.left.y - 0.49)
      boulder(garden, edge, 0.96, rnd, '#6d5149')
      if (veg > 0 && j % 3 === 0 && h > 1.92)
        spray.drape(place(edge, 0.02, 0.28), v.yaw - 90, 0.781, 0.502)
      surf.patch(edge.x, edge.z, v.yaw, 5.43, 3.37)
      if (j % 2 === 0 && veg > 0 && h > 1.24) {
        const pergola = offset(v.left, v.yaw, 0, -0.725, -0.47)
        if (space(pergola, 0.54)) {
          const root = offset(pergola, v.yaw, 0, 0.218, -0.096)
          border.put('box', root, 0.716, 0.376, 1.367, '#a97952', v.yaw * DEG)
          border.put('box', place(root, 0, 0.139), 0.803, 0.101, 1.386, '#e1ba86', v.yaw * DEG)
          const seat = place(root, 0, 0.147)
          if (j % 6 === 0) ginger(growth, seat, 0.835, petals, true, !low)
          else flowers.tuft(seat, 0.766, 5, j % 3 ? '#ffdead' : '#ffd1ee')
          spray.crown(seat, v.yaw - 90, 0.589, 3, 0xc0db9d)
          const edge = offset(seat, v.yaw, 0, -0.3)
          spray.drape(edge, v.yaw - 90, 0.739, 0.871)
          if (j % 4 === 0) flowers.drape(edge, v.yaw - 90, 0.856, 1.165)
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
    escarpment(course, detail),
    plots.build(false),
    spray.build(!low),
    growth.build(!low),
    grove.build(false),
    vines.build(!low),
    border.build(),
    stone.build(false),
    flowers.build(),
    houses.build(!low),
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
