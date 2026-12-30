import * as T from 'three'
import { WATER } from '../course/geometry'
import { blend, DEG, part, offset, point, seeded, type Point } from '../course/model'
import { Art, place, tint } from './art'
import { halos, type Lantern } from './objects/lamps'
import { gardenLamp } from './objects/gardenLamp'
import { landscapeGrid, perimeter } from './coast'
import { lotus } from './botany'
import { Foliage } from './foliage'
import { SceneryCut, sceneryBounds } from './clearance'
import { batches, local, buildKit } from './objects/kit'
import { wildlife } from './objects/wildlife'
import { plant } from './objects/plants'
import { bamboo, boulder, clump } from './props'
import { archedBamboo, drumBridge, overhang, pagoda, templeHills } from './kyoto-garden'
import { fernFronds } from './objects/understory'
import { lip, runout } from '../course/plunge'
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
    shade = detail === 'medium' ? new Foliage('spray', 'high') : branches,
    canopy = new Foliage('spray', detail === 'high' ? 'medium' : detail),
    kit = batches(detail !== 'low'),
    rnd = seeded(497)
  const bounds = sceneryBounds(course)
  const { minX, maxX, minZ, maxZ } = bounds
  const middle = (minX + maxX) / 2
  const axis = (d: number) => middle + 0.102 * d + 0.21 * Math.sin(d * 0.65)
  const span = (d: number) => 2.43 + 0.42 * Math.cos(d * 0.71 - 0.12)
  const clearing = (p: Point, margin: number) => {
    const d = minZ - p.z
    return d > 0 && Math.abs(p.x - axis(d)) < Math.max(span(d), d * 0.195) + margin
  }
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
      // Leave the outlet open all the way to the lower pool.
      if (side > 0 && i >= 5 && i <= 8) continue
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
    // At the crossover, bend an upper tier of leaves towards the lane
    // without blocking the elevated green or the camera behind the ball.
    if (veg && maxZ - minZ > 14 && course.bounds.maxY < 2.1) {
      const root = point(side < 0 ? minX - 2.95 : maxX + 2.95, WATER, maxZ - 13.93 + side * 0.63)
      const elbow = place(root, -side * 1.41, 4.21, 0.17)
      const tip = place(elbow, -side * 3.79, 4.71, 1.52)
      stalks.beam(root, elbow, 0.153, '#6d9049', 'cane')
      stalks.beam(elbow, tip, 0.114, '#839748', 'cane')
      for (let j = 0; j < 5; j++) {
        const base = blend(elbow, tip, 0.21 + j * 0.159)
        const end = place(base, -side * (1.97 - 0.26 * j), -0.25, 0.51 * Math.cos(j))
        if (end.y < course.bounds.maxY + 2.3) continue
        stalks.beam(base, end, 0.037, '#6d9049', 'taper')
        shade.tuft(end, 1.98, 7, 0xb7d771)
        shade.tuft(base, 1.91, 7, 0xace583)
      }
    }
  }

  const fall = point(maxX + 2.86, WATER, minZ + 2.14)
  const yaw = 74
  const ferns = veg ? kit.green : new Art('blade')
  const addFall = (q: Point, height: number, id: string, yaw: number, fine: boolean) => {
    const fixture = { ...part('decor', id, q.x, q.z, q.y, yaw), height, color: '#b8e4dc' }
    // Both lips use the same mist and water sheet draw. Swap the tropical
    // understory for native bamboo sprays and the mossy garden stone.
    kit.fall.add({
      ...local(kit, fixture, fine && !!veg),
      stone: kit.court,
      broadleaf: branches,
      green: ferns,
    })
  }
  const lower = 1.53,
    upper = 0.93
  addFall(fall, lower, 'lower-fall', yaw, detail === 'high')
  const shelf = offset(fall, yaw, -0.064 * lower, 0.104, lip * lower)
  addFall(offset(shelf, 112, runout * upper), upper, 'upper-fall', 112, false)
  const waterline = seeded(808)
  for (const s of [-1, 1]) {
    const p = offset(fall, yaw, 0.77, s * 1.13, 0.84)
    boulder(garden, p, 2.43, rnd, '#424137')
    if (veg) branches.tuft(place(p, -0.61, 0.56), 1.04, 6, 0xbcdd8c)
    for (let i = 0; i < 14; i += high ? 1 : 2) {
      const size = 0.27 + 0.57 * waterline()
      const k = i / 14
      const q = offset(fall, yaw, -0.66 + k * 0.93, s * (0.63 + waterline() * 0.31), k * 1.98)
      boulder(garden, q, size, waterline, '#444341')
      if (veg && i % 3 === 1)
        fernFronds(kit.leaves, place(q, -0.16, 0.11), 126 * i, size * 0.92, '#8abd4c', waterline, false)
    }
  }
  if (veg) {
    overhang(kit, place(fall, 0.3, 0.92, 1.61), high)
    for (let i = 0; i < 11; i++) {
      const p = place(fall, 1.4 + waterline() * 1.2, 0, waterline() * 4.41 - 2.4)
      bamboo(forest, p, 7 + waterline() * 5.32, waterline, true, '#718741')
      branches.tuft(place(p, 0, 0.79), 1.92, 6, 0xc0e889)
    }
  }
  const shrine = place(fall, 1.75, 1.74, -2.36)
  boulder(garden, place(shrine, 0, -1.34), 2.82, waterline, '#414544')
  toro(shrine)

  // Excavate a meandering channel through the central bank, leaving
  // shallows under the bridge and an opening in the far ridge.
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
    const depth = minZ - p.z
    if (depth > 0) {
      const x = Math.abs(p.x - axis(depth))
      const w = span(depth)
      const inner =
        WATER - 0.58 + T.MathUtils.smoothstep(x, w - 0.6, w + 0.56) * (1.29 + hummock * 0.24)
      const floor = T.MathUtils.lerp(
        inner,
        0.92 + 0.21 * hummock,
        T.MathUtils.smoothstep(depth, 16, 29),
      )
      const slope = T.MathUtils.smoothstep(x, w + 0.04 * depth, w + 2.26 + 0.63 * depth)
      p.y = T.MathUtils.lerp(floor, p.y, slope)
    }
    return p
  }
  const hi = detail === 'high'
  const terrain = landscapeGrid(
    hi ? 192 : high ? 144 : 96,
    high ? 33 : 22,
    (u, v) => {
      const far = Math.max(0, (v - 0.79) / 0.21)
      const p = bank(u, 1.63 + v ** 1.7 * 23.4 + 1350 * far ** 4)
      // Let the ridge roll away to the distant treeline in high overviews.
      if (far) p.y = Math.min(p.y, 18 + 3.4 * Math.sin(p.x * 0.12) + 3 * Math.cos(p.z * 0.073))
      const light = 0.45 + 0.174 * Math.sin(p.x + p.z * 0.31) + 0.157 * Math.cos(p.z * 1.59) + 0.12 * v
      return [p, tint('#61894b', light)]
    },
    'grove',
  )
  group.add(terrain)
  const center = point(axis(15), WATER, minZ - 15)
  drumBridge(cedar, garden, center, high)
  const temple = point(axis(39) + 1.4, 0.78, minZ - 39)
  pagoda(cedar, temple, high)
  group.add(templeHills(temple, high))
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
  for (let i = 0; i < (high ? 71 : 38) * veg; i++) {
    const x = 26 * (shape() - 0.5)
    const h = 0.67 + shape() * 1.21 + Math.abs(x) * 0.11
    const p = place(temple, x, 0.29, 2.45 + shape() * 4.05)
    crown(p, h, tint('#445938', 0.71 + shape() * 0.54), shape())
  }
  for (let i = 0; i < (hi ? 154 : high ? 116 : 80) * veg; i++) {
    const d = 4.45 + 17.5 * groves() ** 1.28
    const base = bank(groves(), d)
    const size = Math.min(d * 0.43 - 1.27, 0.786 + groves() * d * 0.287)
    const green = tint(i % 2 ? '#386e39' : '#46784d', 0.5 + 0.76 * groves())
    if (clearing(base, size * 1.13 + 0.54)) continue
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
    if (clearing(edge, 0.27)) continue
    canopy.tuft(place(edge, 0, -h * 0.19), h, 6, i % 2 ? 0x9ec979 : 0x87aca2)
    if (high) canopy.tuft(place(edge, 0, -h * 0.091), h * 0.579, 5, 0xa9c892)
  }
  for (let i = 0; i < (high ? 185 : 89) * veg; i++) {
    const z = i % 3 === 0 ? maxZ + 3 + rnd() * 10.33 : minZ - 3 - rnd() * 9.45
    const p = point((minX + maxX) / 2 + (rnd() - 0.5) * (maxX - minX + 19), WATER, z)
    if (clearing(p, 1.26)) continue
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
  for (const s of [-1, 1]) {
    for (let i = 0; i < 27; i++) {
      const d = 3.38 + i * 0.61
      const q = point(axis(d) + s * (span(d) + 0.13 + rnd() * 0.32), WATER - 0.107, minZ - d)
      const w = 0.39 + 0.99 * rnd()
      boulder(garden, q, w, rnd, '#534f44')
      if (!veg) continue
      canopy.tuft(place(q, s * 0.23, w * 0.31), 0.54 + rnd() * 0.49, 5, 0xa0c878)
      if (i === 9 || i === 20) {
        plant(
          local(
            kit,
            {
              ...part('decor', 'bridge-tree' + s + i, q.x + s * 0.61, q.z, -0.37),
              decor: 'sakura',
              height: 2.28 + rnd() * 0.67,
              yaw: s * 31,
            },
            high,
          ),
        )
      }
    }
  }
  const gate = point(middle, -1, minZ - 2.75)
  if (veg) archedBamboo(stalks, shade, gate)
  const paving = new Art('garden')
  for (const s of [-1, 1]) {
    for (let i = 0; i < 15; i++) {
      const q = place(gate, s * (3.52 + i * 0.72), 0, rnd() * 2.38 - 1.6)
      paving.put('clod', q, 2 + rnd(), 2.12 + rnd(), 2.51, tint('#69685b', 0.72 + 0.44 * rnd()), i)
      if (veg > 0 && i === 0)
        plant(
          local(
            kit,
            {
              ...part('decor', 'arch' + s, q.x + s * 0.32, q.z, -0.114),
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
  const grove = stalks.build()
  const bulbs = halos(toros)
  // Keep the banks and pond intact when a portrait orbit passes through a grove.
  const banks = new T.Group()
  group.add(bulbs.mesh, banks, paving.build(false), garden.build(), candle.build(false))
  buildKit(banks, kit)
  banks.add(canopy.build(false), forest.build(false), cedar.build(), branches.build(), grove)
  if (shade !== branches) banks.add(shade.build())
  return {
    group,
    foreground: new SceneryCut(banks, []),
    update(t) {
      const glow = (t.ambience ?? course.hole.conditions).lights
      bulbs.update(glow * (0.31 + Math.max(0, 0.74 - t.daylight) * 1.32), t.seconds, t.reduced)
      kit.fall.update(t)
      swim(t)
    },
  }
}
