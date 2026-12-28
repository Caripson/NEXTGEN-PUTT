import {
  DEG,
  blend,
  END,
  START,
  LEFT,
  RIGHT,
  direction,
  distance,
  isTrack,
  normalAngle,
  offset,
  part,
  type Part,
  type Point,
  type Surface,
} from '../course/model'
import { outline } from '../course/contour'
import { MAX_PARTS } from '../course/format'
import { WATER, normalize, trackSection, type Socket } from '../course/geometry'

export interface PathOptions {
  width: number
  radius: number
  surface: Surface
  rails: boolean
  round: boolean
  bank: boolean
  cap: boolean
  complete: boolean
}
export const pathDefaults = (complete: boolean): PathOptions => ({
  width: 2,
  radius: 2.4,
  surface: 'felt',
  rails: true,
  round: false,
  bank: false,
  cap: true,
  complete,
})
export type PathProblem =
  | 'start'
  | 'finish'
  | 'ink'
  | 'carry'
  | 'bounds'
  | 'short'
  | 'bend'
  | 'grade'
  | 'limit'
  | 'green'
  | 'connect'
export interface Plan {
  pieces: Part[]
  length: number
  slope: number
  problem?: PathProblem
  at?: number
  crossing?: boolean
}
export interface Join extends Socket {
  wall: number
}

/** Preview and commit use the same end-rail masks. No changes are made
 * to either original part while the route is being shaped. */
export function openEnds(parts: Part[], join?: Join, target?: Join) {
  if (!join) return parts
  return parts.map((p) => {
    const remove = (p.id === join.id ? join.wall : 0) | (p.id === target?.id ? target.wall : 0)
    const current = normalize(p).walls ?? 0
    return current & remove ? { ...p, walls: current & ~remove } : p
  })
}
export const finite = (p: Point) =>
  Math.abs(p.x) <= 80 && Math.abs(p.z) <= 80 && p.y > WATER + 0.02 && p.y <= 24
const flat = 0.37 // clearance between the cup/tee centre and any change of grade
const approach = 1.06
const minRun = 0.15
export const endPad = approach + flat
export const minimumRun = (rise: number) => Math.max(minRun, Math.abs(rise) / 0.37)
export const cornerInset = (width: number, angle: number) =>
  (width / 2 + Math.max(0.13, 0.085 / angle)) * Math.tan(angle / 2)

/** Samples used by the drawing overlay and the geometric overlap check.
 * In an eased-width connector the rim goes up the right, down the left. */
export function routeSections(p: Part, degrees = 5) {
  if (p.kind === 'contour') {
    const rim = outline(p)
    return Array.from({ length: rim.length / 2 }, (_, i) => {
      const left = rim[(rim.length - i) % rim.length],
        right = rim[i + 1]
      return { left, right, center: blend(left, right, 0.5) }
    })
  }
  const n = Math.max(1, Math.ceil(Math.abs(p.turn ?? 0) / degrees))
  return Array.from({ length: n + 1 }, (_, i) => trackSection(p, i / n))
}

/** Intersect the actual outside edges (including curves), so an overpass
 * at a different height can cross without a spurious flat junction. */
export function crossing(pieces: Part[]) {
  type Edge = { a: Point; b: Point; i: number }
  const edges: Edge[] = []
  for (const [i, p] of pieces.entries()) {
    if (!isTrack(p) || p.kind === 'green') continue
    const run = routeSections(p, 8)
    let prev = run[0]
    for (const next of run.slice(1)) {
      for (const side of ['left', 'right', 'center'] as const) {
        const a = prev[side],
          b = next[side],
          x = b.x - a.x,
          z = b.z - a.z
        for (const edge of edges) {
          if (i - edge.i < 2) continue
          const c = edge.a,
            d = edge.b
          if (
            Math.min(a.x, b.x) > Math.max(c.x, d.x) ||
            Math.max(a.x, b.x) < Math.min(c.x, d.x) ||
            Math.min(a.z, b.z) > Math.max(c.z, d.z) ||
            Math.max(a.z, b.z) < Math.min(c.z, d.z)
          )
            continue
          const dx = d.x - c.x,
            dz = d.z - c.z,
            det = x * dz - z * dx
          if (Math.abs(det) < 1e-8) continue
          const t = ((c.x - a.x) * dz - (c.z - a.z) * dx) / det
          const v = ((c.x - a.x) * z - (c.z - a.z) * x) / det
          if (
            t >= 0 &&
            t <= 1 &&
            v >= 0 &&
            v <= 1 &&
            Math.abs(a.y + t * (b.y - a.y) - c.y - v * (d.y - c.y)) < 0.5
          )
            return true
        }
        edges.push({ a, b, i })
      }
      prev = next
    }
  }
  return false
}

/** A fillet of radius r takes r*tan(turn/2) off each neighbouring leg.
 * Reserve both neighbours' minimum radii before sharing the spare length.
 * The final pieces are exactly the ones used by render, play, AI and export. */
export function planPath(
  pins: readonly Point[],
  options: PathOptions,
  capacity = MAX_PARTS,
  checkCrossings = true,
): Plan {
  const fail = (problem: PathProblem, at = 0): Plan => ({
    pieces: [],
    length: 0,
    slope: 0,
    problem,
    at,
  })
  const n = pins.length - 1
  if (n < 0) return fail('start')
  if (n === 0) return fail('finish')
  if (n > capacity) return fail('limit', n)
  const { width, radius, complete, surface, rails, bank } = options
  const green = complete && options.round
  const endWidth = width * 1.5
  const inset = green ? Math.sqrt(endWidth ** 2 - width ** 2) / 2 : 0
  if (!(width >= 0.8 && width <= 5 && radius >= 0 && radius <= 10)) return fail('bounds')
  const yaw: number[] = [],
    length: number[] = []
  for (let i = 0; i <= n; i++) {
    if (!finite(pins[i])) return fail('bounds', i)
    if (i === n) continue
    yaw.push(direction(pins[i], pins[i + 1]))
    const l = distance(pins[i], pins[i + 1])
    if (l < 0.35) return fail('short', i + 1)
    if (l > 44) return fail('bounds', i + 1)
    length.push(l)
  }
  const corner = pins.map((_, i) => {
    const turn = i && i < n ? normalAngle(yaw[i] - yaw[i - 1]) : 0
    const angle = Math.abs(turn * DEG)
    if (angle <= DEG * 0.001) return { turn: 0, angle: 0, tan: 0, min: 0, extra: 0 }
    const tan = Math.tan(angle / 2)
    // The inside rail needs room even when the change in heading is tiny.
    const min = cornerInset(width, angle)
    return { turn, angle, tan, min, extra: Math.max(0, radius * tan - min) }
  })
  const portions: number[] = []
  for (let i = 0; i < n; i++) {
    const before = corner[i],
      after = corner[i + 1]
    if (after.angle > 165 * DEG) return fail('bend', i + 1)
    const rise = Math.abs(pins[i + 1].y - pins[i].y)
    const entry = i === 0 && complete ? flat : 0
    const exit = i === n - 1 && complete ? (green ? inset : flat) : 0
    const space = length[i] - entry - exit - before.min - after.min
    if (space < minRun) {
      if (green && i === n - 1) return fail('green', n)
      if (before.min || after.min) return fail('bend', before.min > after.min ? i : i + 1)
      return fail('short', i + 1)
    }
    const need = minimumRun(rise)
    if (space < need) return fail('grade', i + 1)
    portions.push(Math.min(1, (space - need) / Math.max(1e-8, before.extra + after.extra)))
  }
  const cuts = corner.map((q, i) => q.min + q.extra * Math.min(portions[i - 1] ?? 1, portions[i] ?? 1))
  const pieces: Part[] = []
  const walls = rails ? LEFT | RIGHT : 0
  let total = 0,
    slope = 0
  const make = (kind: Part['kind'], p: Point, angle: number, patch: Partial<Part> = {}) => {
    const base = part(kind, 'path-' + pieces.length, p.x, p.z, p.y, normalAngle(angle))
    pieces.push(isTrack(base) ? { ...base, width, walls, surface, ...patch } : base)
  }
  if (complete) make('tee', pins[0], yaw[0])
  for (let i = 0; i < n; i++) {
    const start = i === 0 && complete,
      end = i === n - 1 && complete
    const h = yaw[i],
      from = pins[i],
      to = pins[i + 1],
      rise = to.y - from.y
    const pad = rise !== 0
    const a = start ? (pad ? flat : -approach) : cuts[i]
    const b = end ? (green ? inset : pad ? flat : -approach) : cuts[i + 1]
    const run = length[i] - a - b
    if (start && pad)
      make('straight', offset(from, h, -approach), h, {
        length: endPad,
        walls: walls | (rails ? START : 0),
      })
    const cap = !complete && i === n - 1 && options.cap
    const ends = rails ? (start && !pad ? START : 0) | ((end && !green && !pad) || cap ? END : 0) : 0
    const base = { length: run, walls: walls | ends }
    make('straight', offset(from, h, a), h, pad ? { ...base, rise } : base)
    if (end && pad && !green)
      make('straight', offset(to, h, -flat), h, {
        length: endPad,
        walls: walls | (rails ? END : 0),
      })
    total += Math.hypot(run, rise) + a - cuts[i] + b - cuts[i + 1]
    slope = Math.max(slope, Math.abs(rise / run))
    const { turn, angle, tan } = corner[i + 1]
    if (turn) {
      const arc = (cuts[i + 1] * angle) / tan
      // A tiny inner radius compresses the sine transition at the rail.
      // Bound the grade there as well as along the centre line.
      const tilt = Math.min(0.12, ((arc - (width * angle) / 2) * 0.72) / (Math.PI * width))
      make(bank ? 'bank' : 'curve', offset(to, h, -cuts[i + 1]), h, {
        turn,
        length: arc,
        bank: bank ? tilt : 0,
      })
      total += arc
    }
  }
  if (green)
    make('green', pins[n], yaw[n - 1], {
      width: endWidth,
      turn: 360 - (2 * Math.asin(width / endWidth)) / DEG,
    })
  if (complete) make('cup', pins[n], yaw[n - 1])
  if (pieces.length > capacity) return fail('limit', n)
  if (pieces.some((p) => !finite(p) || (p.length ?? 1) > 48 || Math.abs(p.rise ?? 0) > 12))
    return fail('bounds', n)
  const xs = pins.map((p) => p.x),
    zs = pins.map((p) => p.z)
  const margin = 2 * Math.max(approach, (green ? endWidth : width) / 2)
  if (
    Math.max(...xs) - Math.min(...xs) > 130 - margin ||
    Math.max(...zs) - Math.min(...zs) > 130 - margin
  )
    return fail('bounds', n)
  return { pieces, length: total, slope, crossing: checkCrossings && crossing(pieces) }
}
