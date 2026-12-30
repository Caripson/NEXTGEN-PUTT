import { blend, offset, seeded, type Point } from '../course/model'
import { place, tint, type Art } from './art'
import type { Batches } from './objects/kit'
import { floweringSpur } from './objects/sakura'
import { landscapeGrid } from './coast'
import type { Foliage } from './foliage'

/** The two slopes behind the pagoda meet in a saddle. Their crests
 * stagger in depth so the morning haze separates the wooded ridges. */
export function templeHills(root: Point, fine: boolean) {
  const noise = seeded(174)
  return landscapeGrid(
    fine ? 246 : 124,
    fine ? 12 : 8,
    (u, v) => {
      const x = (u - 0.5) * 55
      const z = 2 + 38 * v + 1.77 * Math.sin(x * 0.28 + v * 8)
      const near = 4.93 - 1.34 * Math.cos(x * 0.32) + 0.48 * Math.sin(1.34 * x)
      const far = 9.02 + 1.61 * Math.cos((x - 4.1) * 0.34) + 0.49 * Math.sin(0.89 * x)
      const ridge = (v < 0.5 ? near : far) * Math.sin(v * Math.PI * 2) ** 2
      const h = ridge + 0.093 * noise() + 0.169 * Math.sin(x * 2.7 + v * 14)
      const hue = tint(v < 0.5 ? '#385549' : '#50505e', 0.71 + noise() * 0.54)
      return [place(root, x, h, -z), hue]
    },
    'grove',
  )
}

/** A taiko-bashi. The deck, girders and handrails follow the same arch
 * all the way to the two stone abutments at the water's edge. */
export function drumBridge(wood: Art, stone: Art, origin: Point, fine: boolean) {
  const count = fine ? 24 : 12
  const at = (u: number, y: number, z: number) =>
    place(origin, u * 2.56, 0.39 + 0.85 * (1 - u * u) + y, z)
  for (let i = 0; i < count; i++) {
    const a = (2 * i) / count - 1
    const b = (2 * (i + 1)) / count - 1
    wood.beam(at(a, 0, 0), at(b, 0, 0), 0.112, i % 2 ? '#76371c' : '#88391d', 'box', 1.18)
    for (const s of [-1, 1]) {
      const z = s * 0.51
      for (const [height, thickness, color] of [
        [-0.102, 0.226, '#682717'],
        [0.006, 0.074, '#ff631f'],
        [0.28, 0.048, '#d8240c'],
        [0.536, 0.091, '#f83b12'],
      ] as const)
        wood.beam(at(a, height, z), at(b, height, z), thickness, color, 'box')
    }
  }
  for (const s of [-1, 1]) {
    const z = s * 0.51
    for (let i = -4; i <= 4; i++) {
      const u = i * 0.25
      wood.put('rod', at(u, 0.323, z), 0.097, 0.66, 0.097, '#e73110')
      wood.put('round', at(u, 0.68, z), 0.113, 0.087, 0.113, '#fcaf38')
      if (Math.abs(i) === 3) wood.put('rod', at(u, -0.596, z), 0.154, 1.036, 0.154, '#50271d')
    }
    stone.put('clod', at(s, -0.45, 0), 1.46, 0.864, 2.1, '#615543')
  }
}

/** Three storeys under progressively narrower tiled roofs. Loft each hip
 * between a raised corner and the eave centre, then up to the ridge. */
export function pagoda(art: Art, root: Point, fine: boolean) {
  const yaw = 0.33
  const panels = fine ? 10 : 4
  for (let i = 0; i < 3; i++) {
    const h = 1.31 + 1.39 * i
    const radius = 1.81 - 0.167 * i
    const width = 1.1 * radius
    art.put('box', place(root, 0, h - 0.77), width, 1.68, width, '#81321f', yaw)
    art.put('box', place(root, 0, h - 0.84), width + 0.07, 0.375, width + 0.07, '#391e23', yaw)
    art.put('box', place(root, 0, h - 1.11), width + 0.63, 0.11, width + 0.63, '#321a19', yaw)
    for (let side = 0; side < 4; side++) {
      const theta = yaw + (Math.PI / 2) * side
      const hip = (u: number, t: number, y = 0) => {
        const d = radius * (1 - t)
        const lift = 0.274 * u * u * (1 - t) ** 3 + (0.32 * t + 0.584 * t * t)
        return place(
          root,
          d * (u * Math.cos(theta) - Math.sin(theta)),
          h + lift + y,
          d * (u * Math.sin(theta) + Math.cos(theta)),
        )
      }
      for (let j = 0; j < panels; j++) {
        const a = (2 * j) / panels - 1
        const b = (2 * (j + 1)) / panels - 1
        art.quad(hip(a, 0, -0.109), hip(b, 0, -0.109), hip(b, 0), hip(a, 0), '#341f1c', '#c2904e')
        art.quad(hip(a, 0), hip(b, 0), hip(b, 0.56), hip(a, 0.56), '#33323b', '#49494b')
        art.tri(hip(a, 0.56), hip(b, 0.56), hip(0, 1), '#49494b')
      }
      art.beam(hip(-1, 0), hip(-1, 0.56), 0.062, '#5b5040')
      art.beam(hip(-1, 0.56), hip(0, 1), 0.062, '#5b5040')
    }
  }
  art.put('taper', place(root, 0, 5.61), 0.106, 1.64, 0.106, '#543f28')
  for (let i = 0; i < 9; i++) {
    const d = 0.297 - i * 0.021
    art.put('round', place(root, 0, 5.26 + i * 0.109), d, 0.047, d, '#81512c')
  }
}

/** An old flowering cherry trained out across the cascade. Independent
 * twigs and blossom sprays share the grove's animated foliage batch. */
export function overhang(kit: Batches, root: Point, fine: boolean) {
  const rnd = seeded(724),
    blooms = seeded(750)
  const wood = '#653d29'
  const arm = kit.boughs.grow(
    [
      [place(root, 0, -1.32), 0.81],
      [place(root, -0.18, 1.19, -0.16), 0.46],
      [place(root, -0.56, 2.04, -0.65), 0.39],
      [place(root, -0.93, 2.65, -1.62), 0.31],
      [place(root, -1.77, 2.85, -2.62), 0.24],
      [place(root, -2.21, 3.09, -3.12), 0.185],
      [place(root, -3.6, 3.23, -4.24), 0.056],
    ],
    wood,
    fine ? 16 : 9,
    fine ? 6 : 3,
  )
  // Grip the rocks above the stream. Each toe starts inside the lower bole.
  for (const yaw of [211, 255, 294, 338]) {
    kit.boughs.grow(
      [
        [arm(0.18), 0.28],
        [offset(root, yaw, 0.39, 0, 0.92), 0.21],
        [offset(root, yaw, 0.63, 0.072, 0.65), 0.135],
        [offset(root, yaw, 0.89, 0.06, 0.19), 0.03],
      ],
      wood,
      fine ? 8 : 5,
      fine ? 3 : 2,
    )
  }
  const fork = kit.boughs.grow(
    [
      [arm(0.33), 0.26],
      [place(root, -0.99, 2.32, -0.62), 0.18],
      [place(root, -1.27, 2.84, -0.12), 0.11],
      [place(root, -1.93, 3.27, 0.16), 0.029],
    ],
    wood,
    fine ? 10 : 7,
    fine ? 4 : 2,
  )
  for (let i = 3; i <= 6; i++) {
    const w = 0.687 * 0.762 ** i
    for (let k = 0; k < (fine ? 7 : 4); k++) {
      const branch = i === 3 && k % 2 ? fork(0.57 + 0.43 * rnd()) : arm((i - 1 + rnd()) / 6)
      const tip = offset(branch, 137.51 * k, 0.31 + rnd() * 0.68, 0, rnd() * 0.89 - 0.2)
      const elbow = place(blend(branch, tip, 0.45), 0.02, -0.16)
      const twig = kit.boughs.grow(
        [
          [branch, w * 0.32],
          [elbow, w * 0.173],
          [tip, w * 0.04],
        ],
        wood,
        fine ? 7 : 5,
        fine ? 4 : 2,
      )
      if (fine || k % 2) {
        const end = offset(tip, 137.51 * k + 57, 0.29 + blooms() * 0.28, 0, -0.124 - blooms() * 0.197)
        floweringSpur(kit, twig(0.75), end, 0.047, blooms)
      }
      if (fine && k % 2) {
        const spur = offset(tip, 81 + 137.51 * k, 0.31, 0, -0.19)
        kit.boughs.grow(
          [
            [twig(0.62), w * 0.11],
            [place(blend(elbow, spur, 0.54), 0, 0.08), w * 0.055],
            [spur, 0.004],
          ],
          wood,
          4,
          2,
        )
        kit.sakura.tuft(place(spur, 0, -0.04), 0.32, 3, 0xffc2ce)
        floweringSpur(kit, spur, offset(spur, 172 + 137.51 * k, 0.25, 0, -0.134), 0.044, blooms)
      }
      kit.sakura.tuft(
        place(tip, 0, -0.092),
        0.49 + 0.317 * rnd(),
        fine ? 4 : 5,
        tint('#ffd1dc', 1.33 + 0.53 * rnd()),
      )
    }
  }
  // Pendant sprays are visible from below, through gaps between the larger boughs.
  for (let i = 0; i < (fine ? 19 : 6); i++) {
    const start = arm(0.44 + 0.55 * blooms())
    const end = offset(
      start,
      188 + blooms() * 111,
      0.32 + 0.43 * blooms(),
      0,
      -0.198 - 0.268 * blooms(),
    )
    floweringSpur(kit, start, end, 0.059, blooms)
    if (i % 3 === 0) kit.sakura.tuft(place(end, 0, 0.079), 0.33, 3, i % 2 ? 0xffc4c9 : 0xffeef3)
  }
}

/** Cant two culms across the inlet. Branch tips interrupt the low disc
 * while the upper leaves cast broken shadows beyond the torii. */
export function archedBamboo(art: Art, leaves: Foliage, gate: Point) {
  const rnd = seeded(107)
  for (const side of [-1, 1]) {
    const root = place(gate, side * 3.14 + 0.51, 0, -2.61)
    const bend = place(root, -side * 0.89, 3.14, 0.11)
    const top = place(bend, -side * 1.97, 5.67, -0.21)
    art.beam(root, bend, 0.119, '#657938', 'cane')
    art.beam(bend, top, 0.099, '#94a840', 'cane')
    for (let j = 0; j < 5; j++) {
      const base = blend(bend, top, 0.189 + 0.079 * j)
      const end = place(base, -side * (0.39 + rnd() * 0.98), -0.125 - rnd() * 0.21, rnd() * 1.34 - 0.72)
      art.beam(base, end, 0.027, '#9b9553', 'taper')
      leaves.tuft(end, 0.84 + rnd() * 0.43, 6, 0xd8ee96)
      leaves.tuft(base, 0.99 + rnd() * 0.59, 6, 0xc0e794)
    }
  }
}
