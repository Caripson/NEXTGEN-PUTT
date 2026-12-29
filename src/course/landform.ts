import { clamp, point, offset, type Place, type Point, type Part } from './model'
import { cellAt, DECK, WATER, trackSection, type Course } from './geometry'
import { knots, effectiveMound, toContourLocal } from './contour'
import { inside, perimeterDistance } from './triangulate'

export type Soil = 'moss' | 'rock' | 'sand'
export function nativeSoil(place: Place): Soil {
  switch (place) {
    case 'bagan':
    case 'bled':
    case 'kyoto':
    case 'cenote':
    case 'highlands':
    case 'kinderdijk':
    case 'madeira':
    case 'singapore':
      return 'moss'
    case 'stockholm':
    case 'tokyo':
    case 'lofoten':
    case 'waitomo':
    case 'vik':
    case 'wadi':
      return 'rock'
    default:
      return 'sand'
  }
}

// Ignore a branch's bounding box if the projected square cannot overlap
// its exact triangle. Clamp below all lanes, including the lower of two decks.
export function bankLimit(c: Course, x: number, z: number, size: number, y: number) {
  if (y < c.bounds.minY - DECK - 0.01) return y
  const n = Math.max(1, Math.ceil((size * 2) / 1.49))
  for (let a = 0; a <= n; a++)
    for (let b = 0; b <= n; b++) {
      const sample = cellAt(c, x + size * ((2 * a) / n - 1), z + size * ((2 * b) / n - 1))
      if (!sample) continue
      for (const f of sample.faces) {
        if (f.roof || Math.min(f.a.y, f.b.y, f.c.y) > y + DECK) continue
        const u = (x - f.a.x) * f.ux + (z - f.a.z) * f.uz
        const v = (x - f.a.x) * f.vx + (z - f.a.z) * f.vz
        if (
          u < -size * (Math.abs(f.ux) + Math.abs(f.uz)) ||
          v < -size * (Math.abs(f.vx) + Math.abs(f.vz)) ||
          u + v > 1 + size * (Math.abs(f.ux + f.vx) + Math.abs(f.uz + f.vz))
        )
          continue
        const low =
          f.a.y + f.dx * (x - f.a.x) + f.dz * (z - f.a.z) - size * (Math.abs(f.dx) + Math.abs(f.dz))
        y = Math.min(y, Math.max(low, Math.min(f.a.y, f.b.y, f.c.y)) - DECK - 0.007)
      }
    }
  return y
}

export const islandSoils = ['auto', 'sand', 'moss', 'rock'] as const
export type IslandSoil = (typeof islandSoils)[number]
export function islandSoil(p: Part, place: Place): Soil {
  return p.mount === 'sand' || p.mount === 'moss' || p.mount === 'rock' ? p.mount : nativeSoil(place)
}
export const shoreWidth = (p: Part) => p.edgeWidth ?? 0.91

export interface Sample extends Point {
  /** Height from the intertidal edge to the dry shelf. */
  shelf: number
  cut: boolean
}
export interface Landform {
  p: Part
  soil: Soil
  rows: number
  cols: number
  points: Sample[]
  spacing: number
  at(x: number, z: number): number | undefined
}
interface Flight {
  launch: Point
  end: Point
  half: number
}
export function flightLimit(flights: Flight[], q: Point, size: number, cap: number) {
  for (const { launch: a, end: b, half } of flights) {
    const t = clamp(((q.x - a.x) * (b.x - a.x) + (q.z - a.z) * (b.z - a.z)) / 81, 0, 1)
    if ((a.x + (b.x - a.x) * t - q.x) ** 2 + (a.z + (b.z - a.z) * t - q.z) ** 2 < (half + size) ** 2)
      cap = Math.min(cap, WATER - 0.114, a.y - DECK - 0.03)
  }
  return cap
}

/** One bounded terrain grid for authoring, vegetation contacts and rendering.
 * A bank can never become a putting surface, block a tunnel or change the AI.
 * Its last row is submerged. The camera and tree tools can query the exact
 * two triangles per cell, including the cut made under each playing surface. */
export function landform(c: Course, p: Part, count = 1, flights: Flight[] = launches(c)): Landform {
  const soil = islandSoil(p, c.hole.conditions.place)
  const width = p.width ?? 5,
    length = p.length ?? 6
  const area = width * length
  const pitch = Math.max(
    Math.min(0.132, Math.min(width, length) / 21),
    Math.sqrt(area / Math.min(11000, 42000 / count)),
  )
  const nx = clamp(Math.ceil(width / pitch), 6, 144),
    nz = clamp(Math.ceil(length / pitch), 6, 144)
  const spacing = Math.max(width / nx, length / nz)
  const cols = nx + 1,
    rows = nz + 1
  const skirt = WATER - 0.126
  const loop = knots(p).map((q) => point(q.x * width, 0, q.z * length))
  const hills = (p.mounds ?? []).map((m) => effectiveMound(p, m, loop))
  const points: Sample[] = []
  const edge = Math.max(0.04, Math.min(shoreWidth(p), Math.min(width, length) * 0.43))
  const hard = soil === 'rock',
    soft = soil === 'sand'
  const margin = Math.hypot(width / nx, length / nz)
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++) {
      const u = (j / nx - 0.5) * width,
        v = (i / nz - 0.5) * length
      const here = offset(p, p.yaw, -v, p.mirror ? -u : u)
      let top = skirt,
        shelf = 0
      if (i > 0 && i < nz && j > 0 && j < nx && inside(loop, u, v)) {
        const d = perimeterDistance(loop, { x: u, z: v })
        const ripple =
          Math.sin(4.31 * u + 2.722 * v + Math.sin(7.21 * u)) * 0.46 +
          Math.cos(3.21 * v - 6.247 * u) * 0.31 +
          Math.sin(7 * u + 13 * v) * 0.23
        const t = clamp((d / edge) * (1 + ripple * (hard ? 0.29 : 0.159)), 0, 1)
        shelf = 1 - (1 - t) ** (hard ? 3.48 : soft ? 1.46 : 1.93)
        const eroded =
          clamp(shelf * 5, 0, 1) *
          ((hard ? 0.102 : soft ? 0.021 : 0.045) * ripple +
            0.027 * Math.sin(u * 2.7) * Math.sin(v * 0.912))
        top = skirt + (p.y - skirt) * shelf + eroded
        for (const { centre, radius, height } of hills) {
          const r2 = ((centre.x - u) ** 2 + (centre.z - v) ** 2) / (radius * radius)
          if (r2 < 1) top += height * (1 - r2) ** 2
        }
      }
      const y =
        top <= skirt
          ? top
          : bankLimit(c, here.x, here.z, margin, flightLimit(flights, here, margin, top))
      points.push({ x: here.x, y, z: here.z, shelf, cut: y !== top })
    }
  function at(x: number, z: number) {
    const local = toContourLocal(p, x, z)
    const a = (local.x + 0.5) * nx,
      b = (local.z + 0.5) * nz
    if (a < 0 || a >= nx || b < 0 || b >= nz) return
    const i = Math.floor(a),
      j = Math.floor(b)
    const f = j * cols + i
    const u = a - i,
      v = b - j
    const y0 = points[f].y,
      y1 = points[f + 1].y,
      y2 = points[f + cols].y,
      y3 = points[f + cols + 1].y
    const y =
      u + v <= 1 ? y0 * (1 - u - v) + y1 * u + y2 * v : y3 * (u + v - 1) + y1 * (1 - v) + y2 * (1 - u)
    return y >= WATER + 0.015 ? y : undefined
  }
  return { p, soil, cols, rows, points, spacing, at }
}
export function launches(c: Course): Flight[] {
  return c.hole.parts
    .filter((p) => p.kind === 'ramp')
    .map((p) => {
      const lip = trackSection(p, 1)
      return { launch: lip.center, end: offset(lip.center, lip.yaw, 9), half: (p.width ?? 1.8) * 0.5 }
    })
}
const cache = new WeakMap<Course, Landform[]>()
export function islands(c: Course) {
  let list = cache.get(c)
  if (list) return list
  const parts = c.hole.parts.filter((p) => p.kind === 'island')
  const flights = parts.length ? launches(c) : []
  list = parts.map((p) => landform(c, p, parts.length, flights))
  cache.set(c, list)
  return list
}
export function soilAt(c: Course, x: number, z: number) {
  let level: number | undefined
  for (const f of islands(c)) {
    const y = f.at(x, z)
    if (y !== undefined && (level === undefined || level < y)) level = y
  }
  return level
}
