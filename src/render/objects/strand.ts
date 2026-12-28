import * as T from 'three'
import { clamp, point, seeded, type Point } from '../../course/model'
import { bankLimit, flightLimit, launches, type Landform } from '../../course/landform'
import { WATER, type Course } from '../../course/geometry'
import { Art, tint } from '../art'
import { objects } from '../../course/objects'
import { toContourLocal } from '../../course/contour'
import { Meadow } from '../reeds'
import type { Detail } from '../types'

/** Fill irregular gaps between rocks with pebbles and clusters of
 * marram. Sample the finished elevation mesh in local order. A moved or
 * mirrored beach keeps its pattern unless something starts in a lane or
 * a launch corridor. Use one fixed budget for the entire hole. */
export function strand(c: Course, land: Landform[], detail: Detail) {
  const group = new T.Group()
  const light = new Map<Landform, Float32Array>()
  const coast = new Art({ bush: 'skerry', leaf: 'rock' })
  const low = detail === 'low',
    high = detail === 'high'
  const grass = new Meadow('marram', high ? 'medium' : 'low')
  const { vegetation, place } = c.hole.conditions
  const flights = launches(c)
  let stones = high ? 336 : low ? 52 : 165
  let gravel = high ? 810 : low ? 0 : 295
  let tufts = high ? 119 : low ? 26 : 68
  const valid = (q: Point, size: number, h: number) => {
    const cap = q.y + h
    return flightLimit(flights, q, size, cap) === cap && bankLimit(c, q.x, q.z, size, cap) === cap
  }
  for (const f of land) {
    const { soil, cols, p, points } = f
    const sand = soil === 'sand'
    const rock = soil === 'rock'
    const color = rock
      ? p.color || (place === 'wadi' ? '#ad6245' : place === 'vik' ? '#534e53' : '#876f68')
      : sand
        ? '#987860'
        : '#756957'
    const lift = sand || place === 'highlands' ? '#fff399' : '#ceff8d'
    const du = (p.width ?? 5) / (cols - 1)
    const dv = (p.length ?? 6) / (f.rows - 1)
    const coverage = clamp((du * dv) / 0.0174, 0.036, 4)
    // Bake the small loss of skylight around each contact into the real
    // terrain vertices. No extra texture, shadow pass or per-frame work.
    const shade = new Float32Array(points.length).fill(1)
    light.set(f, shade)
    const occlude = (u: number, v: number, r: number, opacity: number) => {
      const col0 = Math.max(0, Math.ceil((u - r) / du)),
        col1 = Math.min(cols - 1, Math.floor((u + r) / du))
      const row0 = Math.max(0, Math.ceil((v - r) / dv)),
        row1 = Math.min(f.rows - 1, Math.floor((v + r) / dv))
      for (let j = row0; j <= row1; j++)
        for (let i = col0; i <= col1; i++) {
          const dist = ((u - i * du) ** 2 + (v - j * dv) ** 2) / (r * r)
          if (dist >= 1) continue
          const index = j * cols + i
          shade[index] = Math.max(0.29, shade[index] * (1 - opacity * (1 - dist) ** 3))
        }
    }
    for (const prop of c.hole.parts) {
      if (prop.kind !== 'decor' || !prop.decor || prop.decor === 'butterfly' || prop.mount !== 'auto')
        continue
      const def = objects[prop.decor]
      if (def.floating || Math.abs((f.at(prop.x, prop.z) ?? Infinity) - prop.y) > 0.045) continue
      const local = toContourLocal(p, prop.x, prop.z)
      const trunk = ['palm', 'acacia', 'sakura', 'birch', 'pine'].includes(prop.decor)
      const radius = clamp(
        (prop.height ?? def.height) * (trunk ? 0.188 : def.radius * 1.72),
        0.24,
        2.38,
      )
      occlude((local.x + 0.5) * du * (cols - 1), (local.z + 0.5) * dv * (f.rows - 1), radius, 0.72)
    }
    const sample = seeded(759111)
    for (let i = 0; i < points.length; i++) {
      const seed = sample() * 4294967296
      const q = points[i]
      const { shelf } = q
      if (q.cut || shelf <= 0 || q.y < WATER - 0.08 || shelf > 0.9999) continue
      const u = (i % cols) * du,
        v = Math.floor(i / cols) * dv
      const signal =
        Math.sin(u * 1.73 + 0.52 * v) +
        Math.cos(v * 2.52 - 0.863 * u) +
        0.56 * Math.cos(u * 6.54 + v * 5.87)
      const rnd = seeded(seed)
      const chance = rnd() / coverage
      // The dry ridges carry broken ribbons of wind-blown grass.
      const ridge = clamp((shelf - 0.49) * 2.21, 0, 1)
      if (
        tufts &&
        ridge &&
        q.y > WATER + 0.163 &&
        chance <
          (0.039 + 0.229 * clamp(0.19 - 0.51 * signal, 0, 1)) *
            ridge *
            vegetation *
            (rock ? 0.33 : sand ? 0.914 : 1.75) *
            (low ? 0.312 : high ? 1 : 0.71)
      ) {
        const h = (0.13 + 0.259 * rnd()) * (0.76 + 0.32 * ridge)
        if (valid(q, h, h * 1.25)) {
          grass.add(point(q.x, q.y - 0.029, q.z), h, tint(lift, 0.626 + rnd() * 0.44))
          occlude(u, v, h * 1.05, 0.48)
          tufts--
        }
      }
      const ledge = clamp((0.88 - shelf) * 1.89, 0, 1)
      const vein = clamp((signal - 0.39) * 0.84, 0, 1)
      const boulder = chance < ((rock ? 0.072 : 0.009) + 0.247 * vein * vein) * ledge
      if (boulder && stones) {
        const radius = (0.079 + 0.34 * rnd() ** 1.42) * (0.758 + 0.395 * vein) * (rock ? 1.32 : 1)
        if (
          (low && radius < 0.219) ||
          (!high && radius < 0.144) ||
          !valid(q, radius * 1.59, radius * 1.32)
        )
          continue
        coast.put(
          'bush',
          point(q.x, q.y - 0.039 * radius, q.z),
          radius * (1.16 + 0.63 * rnd()),
          radius * (1.06 + rnd()),
          radius * 2.18,
          tint(color, 0.48 + 0.68 * rnd()),
          rnd() * 6.28,
          (rnd() - 0.5) * 0.81,
          (rnd() - 0.5) * 0.81,
        )
        occlude(u, v, radius * 1.97, 0.75)
        stones--
      } else if (gravel && chance < (0.041 + 0.31 * vein) * ledge && q.y > WATER - 0.013) {
        const size = 0.028 + 0.142 * rnd() ** 2
        if (!valid(q, size, size)) continue
        const hue = sand && rnd() > 0.72 ? '#edceb2' : color
        coast.put(
          'leaf',
          q,
          size,
          size * 0.71,
          size * 1.4,
          tint(hue, 0.56 + 0.71 * rnd()),
          rnd() * 6.28,
          rnd() * 0.7,
        )
        occlude(u, v, size * 1.53, 0.61)
        gravel--
      }
    }
  }
  const meadow = grass.build()
  if (high)
    meadow.traverse((node) => {
      if (node instanceof T.Mesh) node.castShadow = true
    })
  group.add(coast.build(!low), meadow)
  return { group, light }
}
