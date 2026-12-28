import * as T from 'three'
import { WATER } from '../course/geometry'
import { blend, DEG, part, offset, point, seeded, type Point } from '../course/model'
import { Art, place, tint } from './art'
import { halos, type Lantern } from './objects/lamps'
import { gardenLamp } from './objects/gardenLamp'
import { landscapeGrid, perimeter } from './coast'
import { lotus } from './botany'
import { Foliage } from './foliage'
import { sceneryBounds } from './clearance'
import { batches, local, buildKit } from './objects/kit'
import { wildlife } from './objects/wildlife'
import { plant } from './objects/plants'
import { bamboo, boulder, clump } from './props'
import type { Designer } from './types'

export const kyoto: Designer = (course, detail) => {
  const group = new T.Group(),
    garden = new Art({
      taper: 'rock',
      clod: 'garden',
      rod: 'rock',
      box: 'rock',
      orb: 'rock',
      cone: 'rock',
      mesh: 'cloth',
    }),
    cedar = new Art({ box: 'teak', rod: 'alloy', taper: 'teak' }),
    candle = new Art('paper'),
    forest = new Art({
      bush: 'grove',
      cane: 'bamboo',
      culm: 'bamboo',
      taper: 'reed',
      leaf: 'leaves',
      mesh: 'leaves',
    }),
    stalks = new Art({ cane: 'bamboo', culm: 'bamboo', taper: 'reed', mesh: 'leaves' }),
    // Only the near branches need the high-resolution, animated cutout
    // shadow pass. Keep the distant canopy in a separate indexed buffer.
    branches = new Foliage('spray', detail),
    canopy = new Foliage('spray', detail === 'high' ? 'medium' : detail),
    kit = batches(detail !== 'low'),
    rnd = seeded(497)
  const bounds = sceneryBounds(course)
  const { minX, maxX, minZ, maxZ } = bounds
  const veg = course.hole.conditions.vegetation,
    high = detail !== 'low'
  const toros: Lantern[] = []
  function toro(p: Point) {
    const fixture = {
      ...part('decor', 'garden-lamp-' + toros.length, p.x, p.z, p.y),
      decor: 'gardenLight' as const,
      height: 1.946,
      yaw: p.x < 0 ? 84 : -87,
    }
    toros.push(gardenLamp(local(kit, fixture, high), candle))
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 34; i++) {
      const x = side < 0 ? minX - 2.25 - rnd() : maxX + 2.25 + rnd()
      const q = point(x, -0.97, minZ - 4 + i * 0.92)
      boulder(garden, q, 1.57 + rnd() * 1.25, rnd, '#6a665e')
      if (i % 9 === 2) toro(place(q, 0, 0.78))
      if (veg > 0) {
        clump(garden, place(q, 0, 0.68), 0.84 + rnd() * 0.51, rnd, '#658932', 6)
        branches.tuft(place(q, -side * 0.41, 0.659), 0.874 + rnd() * 0.702, 4, 0x93bd96)
        if (i % 11 === 5) {
          const tree = {
            ...part('decor', 'cherry' + side + i, q.x + side * 0.41, q.z, -0.24),
            height: 3.74 + rnd() * 1.34,
            decor: 'sakura' as const,
          }
          plant(local(kit, tree, high))
        }
      }
      for (let j = 0; j < (high ? 1.986 : 0.91) * veg; j++) {
        const origin = place(q, side * (0.29 + 3.34 * rnd()))
        const top = bamboo(stalks, origin, 5 + 9 * rnd(), rnd, !high || j !== 0)
        const lit = j === 0 && i % 3 !== 2 ? branches : canopy
        lit.tuft(blend(origin, top, 0.442), 1.69 + rnd() * 1.53, 4, 0x96caac)
        if (high) {
          const second = j === 0 && i % 3 === 2 ? branches : canopy
          second.tuft(blend(origin, top, 0.74), 2.01 + rnd() * 1.57, 4, 0xa0ca8a)
        }
        canopy.tuft(place(top, 0, -0.55), 2.69, 3, 0x9aca83)
      }
    }
  }

  // The koi pond is enclosed by a shaded bank, not a strip of open sea.
  // Place the next grove on the same rising profile as its roots.
  const bank = (u: number, d: number) => {
    const p = perimeter(bounds, u, d)
    const hummock = Math.sin(p.x * 0.62 + p.z * 0.47) * Math.sin(p.x * 0.85 - p.z * 0.33)
    const ridge =
      0.68 + 0.236 * Math.sin(0.28 * p.x - 0.15 * p.z) + 0.13 * Math.sin(0.36 * p.z + 0.21 * p.x)
    const shore = 2.26 + 0.24 * Math.sin(p.x * 1.12 + p.z * 0.89)
    p.y =
      WATER -
      0.66 +
      T.MathUtils.smoothstep(d, shore - 0.23, shore + 1.5) * (1.57 + 0.51 * hummock) +
      Math.max(0, d - 4.65) * T.MathUtils.smoothstep(d, 3.8, 14) * ridge +
      0.5 * Math.sin(p.x + p.z * 1.58) * Math.min(1, d / 8)
    return p
  }
  const hi = detail === 'high'
  const terrain = landscapeGrid(
    hi ? 136 : high ? 100 : 64,
    high ? 26 : 14,
    (u, v) => {
      const p = bank(u, 1.63 + v ** 1.7 * 23.4)
      const light = 0.45 + 0.174 * Math.sin(p.x + p.z * 0.31) + 0.157 * Math.cos(p.z * 1.59) + 0.12 * v
      return [p, tint('#61894b', light)]
    },
    'grove',
  )
  group.add(terrain)
  const groves = seeded(305)
  const shape = seeded(1917)
  const crown = (center: Point, size: number, hue: T.Color, turn: number) => {
    const n = hi && size > 1.49 ? 2 : 1
    for (let j = 0; j < n; j++) {
      const angle = turn * 74 + 137.508 * j
      const at = j
        ? offset(center, angle, size * (0.418 + 0.24 * shape()), 0, size * (0.386 * shape() - 0.191))
        : center
      const w = size * (j ? 0.452 + shape() * 0.248 : n > 1 ? 0.853 : 1)
      forest.put(
        'bush',
        at,
        1.76 * w,
        w * (0.695 + 0.307 * shape()),
        1.773 * w,
        tint(hue, 0.76 + 0.412 * shape()),
        angle * DEG,
      )
    }
  }
  for (let i = 0; i < (hi ? 154 : high ? 116 : 80) * veg; i++) {
    const d = 4.45 + 17.5 * groves() ** 1.28
    const base = bank(groves(), d)
    const size = Math.min(d * 0.43 - 1.27, 0.786 + groves() * d * 0.287)
    const green = tint(i % 2 ? '#386e39' : '#46784d', 0.5 + 0.76 * groves())
    crown(place(base, 0, size * 0.21), size, green, 5 * groves())
    if (high && d < 17.9) canopy.tuft(place(base, 0, size * 0.282), size * 1.34, 4, 0x89b89e)
    if (i % 2 === 0 || d < 9.92) continue
    const top = place(base, groves() - 0.5, size + groves() * 5.17)
    forest.beam(place(base, 0, -0.8), top, 0.23, '#443424', 'taper')
    crown(top, size, tint(green, 0.91), groves() * 4)
    if (high) canopy.tuft(top, size * 1.35, 5, 0x84b799)
  }
  // Anchor the understory on the slope itself. Fill the space between
  // the rocks and taller tree trunks, including the end behind the tee.
  const spaces = high ? 49 : 25
  for (let i = 0; i < spaces * veg; i++) {
    const edge = bank((i + 0.17 + shape() * 0.6) / Math.max(1, spaces * veg), 3.27 + 2.3 * shape())
    const h = 0.742 + 1.168 * shape()
    canopy.tuft(place(edge, 0, -h * 0.19), h, 6, i % 2 ? 0x9ec979 : 0x87aca2)
    if (high) canopy.tuft(place(edge, 0, -h * 0.091), h * 0.579, 5, 0xa9c892)
  }
  for (let i = 0; i < (high ? 185 : 89) * veg; i++) {
    const z = i % 3 === 0 ? maxZ + 3 + rnd() * 10.33 : minZ - 3 - rnd() * 9.45
    const p = point((minX + maxX) / 2 + (rnd() - 0.5) * (maxX - minX + 19), WATER, z)
    const top = bamboo(forest, p, 5 + 11 * rnd(), rnd, true)
    if (i % 2 === 0) {
      const row = z < minZ && z >= minZ - 5.8 ? branches : canopy
      row.tuft(blend(p, top, 0.307), 2.512, 4, 0x8db696)
    }
    if (i % 2 === 1 && high) canopy.tuft(blend(p, top, 0.657), 3.62, 3, 0x81ae95)
    if (high && i % 3 === 1) canopy.tuft(place(top, 0, -0.75), 3.49, 3, 0x96c689)
    if (i % 3 === 0 && !high)
      forest.put(
        'leaf',
        place(p, 0, 6.67),
        6.74,
        2.1,
        5.23,
        tint('#47804a', 0.51 + 0.7 * rnd()),
        rnd() * 3,
      )
  }
  for (let i = 0; i < 51 * veg; i++) {
    const s = i % 2 ? 1 : -1
    const p = point(
      s > 0 ? maxX + rnd() * 1.41 : minX - rnd() * 1.43,
      WATER + 0.064,
      minZ + (maxZ - minZ) * rnd(),
    )
    lotus(garden, p, 0.143 + 0.1 * rnd(), i * 137.508, i % 3 === 0, hi)
  }
  const gate = point((minX + maxX) / 2, -1, minZ - 2.75)
  const paving = new Art('rock')
  for (const s of [-1, 1]) {
    for (let i = 0; i < 15; i++) {
      const q = place(gate, s * (3.52 + i * 0.72), 0, rnd() * 2.38 - 1.6)
      paving.put('clod', q, 2 + rnd(), 2.12 + rnd(), 2.51, tint('#69685b', 0.72 + 0.44 * rnd()), i)
      if (veg > 0 && i === 0)
        plant(
          local(
            kit,
            {
              ...part('decor', 'arch' + s, q.x, q.z, -0.114),
              decor: 'sakura',
              height: 4.29,
              yaw: s * 14,
            },
            high,
          ),
        )
      else if (veg > 0) branches.tuft(place(q, 0, 0.72), 1.23 + rnd() * 0.92, 4, 0x80b879)
    }
  }
  for (const s of [-1, 1]) {
    cedar.put('taper', place(gate, s * 2.18, 2.77), 0.43, 5.58, 0.43, '#c23b20')
    cedar.put('rod', place(gate, s * 2.18, 0.52), 0.47, 1.08, 0.47, '#413634')
  }
  cedar.put('box', place(gate, 0, 4.38), 5.87, 0.31, 0.31, '#af391e')
  cedar.put('box', place(gate, 0, 5.37), 7.04, 0.39, 0.55, '#c04526')
  cedar.put('box', place(gate, 0, 5.65), 7.27, 0.23, 0.74, '#292d31')
  cedar.put('box', place(gate, 0, 4.91), 0.45, 0.99, 0.33, '#433034')
  for (let i = -16; i < 16; i++) {
    const roof = (j: number) => place(gate, j * 0.246, 5.673 + 0.348 * (j / 16) ** 4)
    cedar.beam(roof(i), roof(i + 1), 0.169, '#282527', 'box', 0.872)
  }
  for (const s of [-1, 1]) {
    for (const y of [1.01, 4.81, 5.09]) {
      cedar.put('round', place(gate, s * 2.18, y), 0.51, 0.118, 0.51, '#48332d')
      cedar.put('round', place(gate, s * 2.18, y + 0.061), 0.505, 0.016, 0.507, '#cf9b4a')
    }
    const r = (i: number) => place(gate, s * i * 0.141, 3.98 + 0.214 * (i / 15) ** 2, -0.12)
    for (let j = 0; j < 15; j++) {
      cedar.beam(r(j), r(j + 1), 0.066, '#bd8a4c')
      if (j % 3 === 2) {
        const p = r(j)
        cedar.beam(p, place(p, 0, -0.224), 0.037, '#d7c788')
        cedar.beam(place(p, 0, -0.21), place(p, 0.093, -0.438), 0.086, '#fff8df', 'box', 0.02)
      }
    }
  }
  const shoal = high ? 9 : 5
  const swim = wildlife(
    group,
    Array.from({ length: shoal }, (_, i) => {
      const x = i % 2 ? maxX + 0.9 : minX - 0.9
      const z = maxZ - ((i + 0.5) * (maxZ - minZ)) / shoal
      const rz = Math.max(0.4, Math.min(1.91, (maxZ - minZ) / 4))
      return {
        ...part('decor', 'pond-' + i, x, z, WATER),
        decor: 'koi',
        height: 0.596 + 0.126 * Math.sin(i * 3.73 + 0.39),
        color: ['#f24b11', '#ff9e1d', '#a12b15', '#ee4f1b'][i % 4],
        phase: 180 - i * 5.55,
        speed: -20.86,
        route: {
          loop: true,
          pins: Array.from({ length: 12 }, (_, k) => {
            const a = (k * Math.PI) / 6
            return { x: 0.54 * Math.sin(a), z: -rz * Math.cos(a) }
          }),
        },
      }
    }),
    high,
    true,
  )
  const leaves = new T.InstancedMesh(
    new T.IcosahedronGeometry(0.065, 0),
    new T.MeshLambertMaterial(),
    Math.floor((high ? 78 : 35) * veg),
  )
  for (let i = 0; i < leaves.count; i++)
    leaves.setColorAt(i, tint(i % 4 === 0 ? '#fd8f9b' : '#ffe4d5', 0.65 + rnd() * 0.75))
  leaves.frustumCulled = false
  const obj = new T.Object3D(),
    grove = stalks.build()
  const bulbs = halos(toros)
  group.add(bulbs.mesh, canopy.build(false))
  buildKit(group, kit)
  group.add(
    paving.build(false),
    forest.build(false),
    garden.build(),
    candle.build(false),
    cedar.build(),
    branches.build(),
    grove,
    leaves,
  )
  return {
    group,
    update(t) {
      const glow = (t.ambience ?? course.hole.conditions).lights
      bulbs.update(glow * (0.139 + Math.max(0, 0.74 - t.daylight) * 1.32), t.seconds, t.reduced)
      const sec = t.reduced ? 0 : t.seconds
      swim(t)
      for (let i = 0; i < leaves.count; i++) {
        const v = (i * 1.31 + sec * 0.64) % 8.2
        obj.position.set(
          ((i * 3.153) % 10) - 5 + 0.82 * Math.sin(i + sec) + 0.24 * t.wind.x * v,
          7.36 - v,
          2 - ((i * 3.618) % 22) + 0.54 * Math.cos(i + sec * 1.342),
        )
        obj.rotation.set(i + 0.68 * sec, i + 0.83 * sec, i + sec * 1.67)
        obj.scale.set(0.73, 0.097, 1.48)
        obj.updateMatrix()
        leaves.setMatrixAt(i, obj.matrix)
      }
      leaves.instanceMatrix.needsUpdate = true
    },
  }
}
