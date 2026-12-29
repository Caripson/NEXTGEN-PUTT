/** Geometry shared by the coastline meshes and out-of-play impacts.
 * Sand beyond the lane cannot be used as a shortcut or obstruct a bridge.
 * Only sample the bed once the ball has fallen below the last legal deck.
 */
import { clamp, mix, point } from './model'
import { DECK, WATER, type Course } from './geometry'
import { bankHeight, fillAt, footing, reachOf, type Root } from './footing'
import { cutPool } from './plunge'
import { bankLimit, islands, type Soil } from './landform'
import { designBounds } from './objects'
type Rect = Pick<Course['bounds'], 'minX' | 'maxX' | 'minZ' | 'maxZ'>

/** Generated beaches must stay below even the lowest playable surface.
 * Ignore decorative anchors such as palms rooted at the waterline. */
export function groundShift(c: Course, top: number) {
  let lowest = Infinity
  for (const f of c.faces) if (!f.roof) lowest = Math.min(lowest, f.a.y, f.b.y, f.c.y)
  return Math.min(0, lowest - DECK - 0.02 - top)
}

function soft(x: number, lo: number, hi: number) {
  const t = clamp((x - lo) / (hi - lo), 0, 1)
  return t * t * (3 - 2 * t)
}

export function canyonBed(c: Course) {
  const b = designBounds(c, true)
  const cx = (b.minX + b.maxX) * 0.5,
    cz = (b.minZ + b.maxZ) * 0.5
  const w = (b.maxX - b.minX) * 0.5,
    h = (b.maxZ - b.minZ) * 0.5
  const clear = c.hole.parts.some(
    (p) => p.kind === 'island' || p.mount || p.kind === 'ramp' || p.kind === 'water',
  )
  const datum = clear ? WATER - 0.18 : groundShift(c, -0.23) - 0.398
  const extent = (x: number, z: number) =>
    Math.hypot(Math.max(0, Math.abs(x - cx) - w), Math.max(0, Math.abs(z - cz) - h))
  const y = (x: number, z: number) => {
    const q = extent(x, z)
    const spill = clamp((q - 0.91) / 6, 0, 1)
    const scuff = 0.052 * Math.cos(1.39 * x - 1.812 * z) + 0.029 * Math.cos(1.71 * x + 0.814 * z)
    const wave =
      0.58 * Math.sin(x * 0.49 - z * 0.364) +
      0.284 * Math.sin(x * 0.091 + z * 0.653 + 0.35) +
      0.14 * Math.sin(x * 1.41 + z * 0.79)
    const ridge = 1 - Math.pow(Math.abs(Math.cos(x * 0.183 + z * 0.306 + 0.564 * wave)), 1.44)
    const dune = 0.987 + 0.66 * wave + 0.827 * ridge
    const relief =
      datum +
      scuff +
      0.028 * Math.sin(2.061 * z) +
      spill * (0.73 + 0.311 * wave) +
      clamp((q - 5) / 46, 0, 1) * dune
    // Keep only broad dunes where the grid no longer resolves the ridges.
    const basin = datum + 1.93 + 0.49 * Math.sin(x * 0.042 + z * 0.051)
    return relief + (basin - relief) * clamp((q - 24) / 36, 0, 1)
  }

  return { cx, cz, w, h, extent, y }
}
export function duneField({ minX, maxX, minZ, maxZ }: Rect) {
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
    const sand = mix(-1.32, y, shore)
    // Taper the outer headland into the sea. Keep the inner beach and the
    // building pads level even for a long, narrow hole drawn in Studio.
    const side = Math.max(0, d - 17)
    const end = Math.max(0, z - maxZ - 20)
    const tip = Math.max(0, minZ + 18 - z)
    const cove =
      Math.hypot(side, end, tip) +
      3.74 * Math.sin(z * 0.133 + x * 0.093) +
      2.76 * Math.cos(x * 0.211 - z * 0.065)
    const rim = soft(cove, 22.8, 36)
    return point(x, mix(sand, WATER - 0.86, rim), z)
  }

  return shoulder
}
export function ashBeach(z: number, end: number, shift: number) {
  const sample = (u: number, v: number) => {
    const x = (u - 0.5) * 24,
      d = (v - 0.5) * 13
    const a = Math.atan2(x, d),
      phase = end * 1.897
    const riffle = Math.sin(3.21 * x + 0.67 * d) + Math.cos(2.84 * d - 1.42 * x)
    const reach =
      1 -
      0.12 * Math.sin(5 * a + phase) -
      0.065 * Math.cos(9 * a - phase) +
      0.033 * Math.sin(14 * a + 0.57 * phase)
    const r =
      Math.hypot(x / 9.81, (d - 0.52 * Math.sin(x * 0.71 + phase)) / 4.3) / reach + riffle * 0.013
    const berm =
      0.066 * Math.cos(x * 1.163 - d * 0.56 + phase) +
      0.031 * Math.cos(2.42 * x + 1.23 * d) +
      0.014 * riffle
    const channel = 0.14 * Math.exp(-((x - 2.67 * Math.sin(0.63 * d + phase)) ** 2) * 0.49)
    const h = -0.38 + berm - channel - 0.74 * r ** 2.91
    return point(x, Math.max(-1.37, h) + shift, z + d)
  }

  return sample
}
export function oasis(cx: number, cz: number, dx: number, dz: number) {
  const boundary = (theta: number) => {
    const a = Math.sin(theta),
      b = -Math.cos(theta)
    const edge = Math.min(
      (dx + 2.6) / Math.max(0.0001, Math.abs(a)),
      (dz + 3.1) / Math.max(0.0001, Math.abs(b)),
    )
    const meander =
      0.83 * Math.cos(5 * theta) + 0.38 * Math.cos(13 * theta) + 0.21 * Math.sin(19 * theta)

    return edge + meander
  }
  const at = (theta: number, r: number) => {
    const a = Math.sin(theta),
      b = -Math.cos(theta),
      radius = boundary(theta)
    const x = cx + a * (radius + r),
      z = cz + b * (radius + r)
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

  const height = (x: number, z: number) => {
    const a = Math.atan2(x - cx, cz - z)
    const r = Math.hypot(x - cx, z - cz) - boundary(a)
    return r < -1.25 ? -Infinity : at(a, r).y
  }
  return { at, height }
}

export function copacabana(x: number, cz: number, s: number, h: number, u: number, v: number) {
  const depth = 12.92 * v - 7.52 + 1.482 * Math.cos(8.35 * u) + 0.629 * Math.sin(13 * u + v)
  const elev =
    0.353 - 2.329 * (1 - v) ** 6 - 2.379 * (2 * u - 1) ** 10 + 0.079 * Math.sin(23 * u + 4 * v)

  return point(x + s * depth, elev, cz + (u - 0.5) * (h + 18))
}

function beach(c: Course): (x: number, z: number) => number {
  const b = designBounds(c, true)
  const { minX, maxX, minZ, maxZ } = b
  switch (c.hole.conditions.place) {
    case 'tylosand': {
      const at = duneField(b),
        shift = groundShift(c, -0.34)
      return (x, z) => at(x, z).y + shift
    }
    case 'wadi': {
      const bed = canyonBed(c)
      return (x, z) => Math.max(WATER, bed.y(x, z))
    }
    case 'vik': {
      const shift = groundShift(c, -0.233)
      const start = maxZ + 2,
        finish = minZ - 1.49
      const a = ashBeach(start, 0, shift),
        b = ashBeach(finish, 1, shift)
      return (x, z) =>
        Math.max(a(0.5 + x / 24, 0.5 + (z - start) / 13).y, b(0.5 + x / 24, 0.5 + (z - finish) / 13).y)
    }
    case 'giza':
      return oasis((minX + maxX) / 2, (minZ + maxZ) / 2, (maxX - minX) / 2, (maxZ - minZ) / 2).height
    case 'rio': {
      const cz = (minZ + maxZ) / 2,
        h = maxZ - minZ + 12
      return (x, z) => {
        const u = (z - cz) / (h + 18) + 0.5
        if (u < 0 || u > 1 || (x >= minX && x <= maxX)) return -Infinity
        const s = x > maxX ? 1 : -1
        const origin = s > 0 ? maxX + 11 : minX - 11
        // Invert the small sinusoidal meander on the grid to within a millimetre.
        const d = (x - origin) * s + 7.52 - 1.482 * Math.cos(8.35 * u)
        let v = d / 12.92
        for (let i = 0; i < 4; i++) v = (d - 0.629 * Math.sin(13 * u + v)) / 12.92
        return v >= 0 && v <= 1 ? copacabana(origin, cz, s, h, u, v).y : -Infinity
      }
    }
    default:
      return () => -Infinity
  }
}

// Root levels merge by material, just as neighbouring trees share one
// backing island in the editor. Exclude piers and building plinths.
function ledges(c: Course) {
  const groups = new Map<
    string,
    { soil: Soil; level: number; entries: { p: Root; at: ReturnType<typeof reachOf> }[] }
  >()
  for (const part of c.hole.parts)
    if (part.kind === 'decor') {
      const p = footing(c, part)
      if (!p || typeof p === 'string') continue
      const key = p.soil + '/' + p.y
      if (!groups.has(key)) groups.set(key, { soil: p.soil, level: p.y, entries: [] })
      groups.get(key)!.entries.push({ p, at: reachOf(p) })
    }
  return [...groups.values()]
}
const banks = new WeakMap<Course, ReturnType<typeof ledges>>()
const beaches = new WeakMap<Course, ReturnType<typeof beach>>()
export function dryGround(c: Course, x: number, z: number) {
  let bed = beaches.get(c)
  if (!bed) {
    bed = beach(c)
    beaches.set(c, bed)
  }
  let y = bed(x, z),
    soil: Soil = 'sand'
  let bases = banks.get(c)
  if (!bases) {
    bases = ledges(c)
    banks.set(c, bases)
  }
  for (const group of bases) {
    if (group.level + 0.003 <= y) continue
    let cover = 0
    for (const { p, at } of group.entries) {
      const size = 1.36 * p.radius + (p.box ? Math.hypot(p.box.l, p.box.w) : 0)
      if (Math.abs(x - p.x) > size || Math.abs(z - p.z) > size) continue
      cover += fillAt(p, at(x, z)) * (1 - cover)
    }
    if (!cover) continue
    const bank = bankHeight(group.soil, group.level, x, z, cover)
    const h = bankLimit(c, x, z, 0, cutPool(c, x, z, bank))
    if (h > y) {
      y = h
      soil = group.soil
    }
  }
  for (const island of islands(c)) {
    const h = island.at(x, z)
    if (h !== undefined && h > y) {
      y = h
      soil = island.soil
    }
  }
  return y >= WATER ? { y, soil } : undefined
}
