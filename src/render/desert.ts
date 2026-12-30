import { canyonBed } from '../course/shore'
import { type Course } from '../course/geometry'
import { blend, clamp, point, offset, seeded, type Point } from '../course/model'
import { landscapeGrid } from './coast'
import { sceneryBounds } from './clearance'
import { tint, place, Art } from './art'
import { Meadow } from './reeds'
import { Boughs } from './objects/boughs'
import type { Detail } from './types'

/** Outside the sheltered lane, the bed rises towards the eroded valley.
 * Preserve the open sand below hand-built islands and across flight gaps. */
export function redDesert(c: Course, detail: Detail) {
  const { cx, cz, w, h, extent, y } = canyonBed(c)
  const samples = detail === 'high' ? 138 : detail === 'medium' ? 94 : 66
  const pos = (u: number, width: number) => {
    const a = 2 * u - 1
    // Reserve the outer samples for the distant sand in large overview shots.
    const far = Math.max(0, (Math.abs(a) - 0.84) / 0.16)
    return a * (width + 14 + Math.abs(a) ** 3 * 72 + 1600 * far ** 4)
  }
  const land = landscapeGrid(
    samples,
    samples,
    (u, v) => {
      const x = cx + pos(u, w),
        z = cz + pos(v, h)
      const light =
        0.76 +
        0.12 * Math.sin(x * 0.51 + z * 0.34) +
        0.083 * Math.cos(x * 1.423 - z * 0.63) +
        0.111 * Math.sin(x * 0.096 + z * 0.25)
      const q = extent(x, z)
      const s = clamp((q - 0.48) * 0.24, 0, 1)
      const valley = 0.76 + 0.034 * Math.cos(0.026 * x - 0.057 * z)
      const sunlight = light + (valley - light) * clamp((q - 24) / 35, 0, 1)
      const tone = tint('#e7a067')
        .lerp(tint('#e5874b'), s)
        .multiplyScalar((0.79 + 0.29 * s) * sunlight)
      return [point(x, y(x, z), z), tone]
    },
    'sand',
  )
  land.name = 'Aeolian basin'
  // The instantiated roots and the caravan use the triangles, not a
  // second evaluation of the analytic wave between sparse dune samples.
  const a = land.geometry.getAttribute('position')
  const stride = samples + 1
  const xs = Array.from({ length: stride }, (_, i) => a.getX(i))
  const zs = Array.from({ length: stride }, (_, i) => a.getZ(stride * i))
  function cell(grid: number[], value: number) {
    let low = 0,
      high = samples
    while (high - low > 1) {
      const mid = (low + high) >>> 1
      if (value >= grid[mid]) low = mid
      else high = mid
    }
    return low
  }
  function floor(x: number, z: number) {
    const i = cell(xs, x),
      j = cell(zs, z)
    const u = clamp((x - xs[i]) / (xs[i + 1] - xs[i]), 0, 1),
      v = clamp((z - zs[j]) / (zs[j + 1] - zs[j]), 0, 1)
    const k = j * stride + i
    return (
      (1 - Math.max(u, v)) * a.getY(k) +
      Math.abs(u - v) * a.getY(k + (u > v ? 1 : stride)) +
      Math.min(u, v) * a.getY(k + stride + 1)
    )
  }
  return { land, y: floor }
}

/** Flat thorn canopies are built from crooked, progressively thinner limbs. */
function acacia(art: Art, stems: Boughs, base: Point, h: number, rng: () => number, detail: Detail) {
  const low = detail === 'low'
  const n = low ? 5 : 8
  const p = place(base, -0.045 * h, 0.206 * h, 0.034 * h)
  const trunk = place(p, 0.085 * h, 0.173 * h, -0.021 * h)
  const bole = stems.grow(
    [
      [place(base, 0, -0.139 * h), 0.121 * h],
      [p, 0.067 * h],
      [trunk, 0.058 * h],
      [place(trunk, 0.013 * h, 0.178 * h, -0.021 * h), 0.03 * h],
      [place(trunk, -0.042 * h, 0.396 * h), 0.005 * h],
    ],
    '#653b27',
    low ? 6 : 10,
    low ? 2 : 3,
  )
  for (let i = 0; i < n; i++) {
    const a = 137.51 * i
    const radius = h * (0.154 + 0.586 * rng())
    const joint = offset(trunk, a, radius * 0.569, 0, h * (0.158 + rng() * 0.116))
    const elbow = offset(joint, a, radius * 0.314, 0.063 * h, 0.064 * h)
    const head = offset(elbow, a, radius * 0.164, 0, h * (0.269 - (0.164 * radius) / h))
    const tone = tint('#77482d', 0.673 + rng() * 0.642)
    const limb = stems.grow(
      [
        [bole(0.39 + 0.31 * (i / n)), 0.046 * h],
        [joint, 0.031 * h],
        [elbow, 0.017 * h],
        [head, 0.003 * h],
      ],
      tone,
      low ? 5 : 7,
      low ? 2 : 3,
    )
    const leaf = tint('#768345', 0.612 + rng() * 0.67)
    for (let j = 0; j < 7; j++) {
      const tilt = rng() - 0.5
      const top = offset(head, a + 136 * j, (0.041 + 0.171 * rng()) * h, 0, tilt * h * 0.081)
      const split = limb(0.36 + 0.056 * j)
      stems.grow(
        [
          [split, 0.013 * h],
          [offset(blend(split, top, 0.61), a + 136 * j, 0.035 * h, tilt * 0.07 * h), 0.007 * h],
          [top, 0.0015 * h],
        ],
        tone,
        4,
        low ? 1 : 2,
      )
      art.put(
        'bush',
        top,
        (0.37 + 0.21 * tilt) * h,
        (0.116 - 0.047 * tilt) * h,
        (0.263 + 0.04 * Math.sin(i + j)) * h,
        leaf.clone().multiplyScalar(0.85 + tilt * 0.23),
        a + j,
        0,
        tilt * 0.25,
      )
      if (!low)
        for (let k = 0; k < 4; k++) {
          const q = offset(top, k * 131.78, h * rng() * 0.172, 0, h * (rng() * 0.091 - 0.025))
          art.put(
            'leaf',
            q,
            0.164 * h,
            0.087 * h,
            0.131 * h,
            leaf.clone().multiplyScalar(0.645 + rng() * 0.708),
            a,
            tilt,
          )
        }
    }
  }
}

export function desertLife(c: Course, detail: Detail, y: (x: number, z: number) => number) {
  const { minX, maxX, minZ, maxZ } = sceneryBounds(c)
  const grass = new Meadow('marram', detail === 'high' ? 'medium' : 'low')
  const shrubs = new Art('leaves')
  const stems = new Boughs()
  const debris = new Art({ clod: 'sandstone', stone: 'sandstone' })
  const veg = c.hole.conditions.vegetation
  const rnd = seeded(68846)
  if (veg > 0)
    for (const [x, z, height] of [
      [minX - 4.94, minZ - 2.33, 2.42],
      [maxX + 3.84, minZ + 1.12, 3.54],
      [minX - 3.88, maxZ + 2.35, 2.95],
      [maxX + 5.33, maxZ - 2.4, 2.68],
      [maxX + 3.6, minZ - 5.01, 2.35],
    ].slice(0, Math.round(veg * 5)))
      acacia(shrubs, stems, point(x, y(x, z) - 0.091, z), height, rnd, detail)
  const piles = detail === 'low' ? 42 : 82
  for (let i = 0; i < piles; i++) {
    const x = i % 4 < 2 ? minX - 1.37 - 4.9 * rnd() : maxX + 1.36 + 4.9 * rnd()
    const z = minZ - 8 + (maxZ - minZ + 14) * rnd()
    if (veg > 0 && i < 56 * veg) {
      const root = point(x, y(x, z) - 0.055, z)
      grass.add(root, 0.331 + rnd() * 0.736, 0xffd69a)
      for (let j = 0; j < 2; j++) {
        const q = offset(root, j * 120, 0.624 * rnd())
        grass.add(point(q.x, y(q.x, q.z) - 0.047, q.z), 0.14 + rnd() * 0.441, 0xf5c686)
      }
    }
    for (let j = 0; j < 8; j++) {
      const w = (j === 0 ? 0.85 : 0.22) * (0.181 + rnd())
      const q = offset(point(x, 0, z), j * 137, 1.31 * rnd())
      debris.put(
        j || w < 0.8 ? 'stone' : 'clod',
        point(q.x, y(q.x, q.z) - 0.015, q.z),
        w,
        0.69 * w,
        w * 0.87,
        tint(j % 3 ? '#ae6340' : '#7a4c38', 0.53 + rnd() * 0.894),
        rnd() * 5,
        rnd(),
        rnd(),
      )
    }
  }
  return [grass.build(), shrubs.build().add(stems.build()), debris.build()]
}
