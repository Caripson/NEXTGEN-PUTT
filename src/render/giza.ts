import * as T from 'three'
import { DEG, clamp, offset, point, seeded } from '../course/model'
import { WATER } from '../course/geometry'
import { Art, tint } from './art'
import { sceneryBounds } from './clearance'
import { palm } from './botany'
import { Meadow } from './reeds'
import { Foliage } from './foliage'
import { landscapeGrid } from './coast'
import { pyramid } from './objects/obstacles'
import type { Designer } from './types'

/** Rings of wind-blown sand around an oasis. Even a very large imported green
 * has a clear central pool, with all the monumental masonry beyond its banks. */
export const giza: Designer = (course, detail) => {
  const group = new T.Group()
  const seed = seeded(993),
    high = detail === 'high',
    veg = course.hole.conditions.vegetation
  const { minX, maxX, minZ, maxZ } = sceneryBounds(course)
  const cx = (minX + maxX) / 2,
    cz = (minZ + maxZ) / 2
  const dx = (maxX - minX) / 2,
    dz = (maxZ - minZ) / 2
  const stone = new Art('limestone'),
    gold = new Art('alloy'),
    rubble = new Art('rock')
  const grove = new Art({ rod: 'bark', taper: 'bark', mesh: 'leaves' }),
    grass = new Meadow('rush', high ? 'medium' : 'low')
  const at = (theta: number, r: number) => {
    const a = Math.sin(theta),
      b = -Math.cos(theta)
    const edge = Math.min(
      (dx + 2.6) / Math.max(0.0001, Math.abs(a)),
      (dz + 3.1) / Math.max(0.0001, Math.abs(b)),
    )
    const meander =
      0.83 * Math.cos(5 * theta) + 0.38 * Math.cos(13 * theta) + 0.21 * Math.sin(19 * theta)
    const x = cx + a * (edge + meander + r),
      z = cz + b * (edge + meander + r)
    const dune =
      0.74 * Math.sin(0.163 * x + 0.119 * z) +
      0.61 * Math.cos(0.32 * z - 0.14 * x) +
      0.33 * Math.sin(0.297 * x + 0.408 * z)
    const grit = 0.061 * Math.cos(0.87 * x + z) + 0.033 * Math.sin(1.6 * x - 1.11 * z)
    const y =
      WATER + 0.321 * Math.min(r, 3.54) + clamp((r - 4) / 31, 0, 1) * (2.38 + 2.12 * dune) + grit
    const plain = WATER + 3.46 + 0.33 * Math.sin(x * 0.046 + z * 0.025)
    return point(x, y + (plain - y) * clamp((r - 35) / 35, 0, 1), z)
  }
  const desert = landscapeGrid(
    high ? 237 : detail === 'medium' ? 164 : 98,
    high ? 79 : 48,
    (s, v) => {
      const far = Math.max(0, (v - 0.84) / 0.16)
      const r = 2.3 * v + 82 * v * v - 1.25 + 1600 * far ** 4,
        p = at(s * 2 * Math.PI, r)
      const shade =
        0.64 +
        clamp(r * 0.156, 0, 0.33) +
        Math.cos(p.z * 0.6 + p.x * 0.18) * 0.051 * clamp((58 - r) / 36, 0, 1)
      return [p, tint('#ffd18c', shade)]
    },
    'sand',
  )
  group.add(desert)
  // Stagger the peaks and align their steps to the desert instead of the
  // camera. Lower rows disappear in the shifting dunes.
  for (const [x, z, height, angle] of [
    [-9.4, -21.6, 15.46, 18],
    [10, -28.3, 21.8, 18],
    [25, -15, 11.4, 18],
    [-25, 3, 14, 18],
    [-14, 19, 11, 18],
    [22, 22, 17, 18],
  ]) {
    const base = point(cx + x + dx * Math.sign(x) * 0.63, -1.59, cz + z + dz * Math.sign(z))
    pyramid(
      stone,
      gold,
      (localX, y, d) => offset(base, angle, d, localX, y),
      angle * DEG,
      0,
      height * 1.56,
      height * 1.56,
      height,
      '#edc28a',
      high ? 72 : 38,
    )
  }
  const fronds = new Foliage('frond', detail)
  for (let i = 0; i < 145; i++) {
    const a = 2.39996 * i,
      r = 0.02 + seed() * 1.34
    const root = at(a, r)
    if (i % 3 === 0) {
      const width = 0.34 + seed() * 0.71
      rubble.put(
        'clod',
        root,
        width,
        width * (0.59 + 0.47 * seed()),
        width * 1.27,
        tint('#d59b62', 0.62 + 0.51 * seed()),
        a,
      )
    }
    if (seed() < veg * 0.69) {
      grass.add(root, 0.31 + seed() * 0.59, 0xfffcab)
      if (i % 2 === 0) grass.add(at(a + 0.009, r + 0.17), seed() * 0.37 + 0.24, 0xffdd9b)
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = [0.74, 1.99, 2.44, 3.25, 4.14, 4.98, 5.51, 5.86][i]
    for (let j = 0; j < (detail === 'low' ? 0.76 : 1.415) * veg; j++) {
      const tree = at(a + j * 0.098, 1.72 + 3.18 * seed())
      const h = 3.12 + seed() * 4.25
      palm(grove, fronds, tree, h, a / DEG + 155 + seed() * 59, seed, false)
    }
  }
  // Sandstone colonnades and coloured faience bands along the shore.
  for (const side of [-1, 1])
    for (let i = 0; i < 8; i++) {
      const x = side < 0 ? minX - 5.67 : maxX + 5.67,
        z = cz - 8.1 + 2.65 * i
      const h = i === 5 || (side === 1 && i === 2) ? 1.21 + 2.28 * seed() : 4.71
      const col = (d: number) => point(x, d - 0.86, z)
      stone.put('round', col(0.639), 1.53, 1.35, 1.53, '#bf8753')
      stone.put('taper', col(1.11 + (h - 0.145) * 0.5), 1.08, h, 1.08, '#f3c995')
      for (let k = 0; k < 4; k++) {
        const y = 1.38 + k * 0.281
        stone.put(
          'round',
          col(y),
          1.109 - k * 0.022,
          0.088,
          1.109 - k * 0.022,
          k % 2 ? '#307776' : '#cb864e',
        )
      }
      if (h > 4) {
        stone.put('taper', col(h + 1.1), 1.364, 0.422, 1.364, '#d79862', 0, Math.PI)
        gold.put('round', col(h + 1.219), 1.423, 0.089, 1.423, '#cb9637')
        stone.put('box', col(h + 1.47), 1.563, 0.35, 1.563, '#e7b179')
        if (i !== 7 && i !== 4 && i !== 5 && !(side === 1 && (i === 1 || i === 2)))
          stone.put('box', point(x, h + 0.981, z + 1.325), 1.206, 0.447, 2.68, '#edb681')
      }
    }
  group.add(
    stone.build(),
    gold.build(false),
    rubble.build(),
    grove.build(),
    grass.build(),
    fronds.build(),
  )
  return {
    group,
    update() {},
  }
}
