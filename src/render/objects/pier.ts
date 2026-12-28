import {
  cellAt,
  contains,
  DECK,
  WATER,
  RAIL,
  type Course,
  type Section,
  type Strip,
} from '../../course/geometry'
import { DEG, blend, direction, distance, offset, seeded, type Point } from '../../course/model'
import { Art, place, tint } from '../art'
import type { Detail } from '../types'

/** Piles are foundation scenery. Keep a whole ball's clearance outside
 * their collars and leave a clear span over every lower playable triangle,
 * including slopes, diagonals and arbitrarily thin green triangles. */
function close(a: Point, b: Point, q: Point, r: number) {
  const x = b.x - a.x,
    z = b.z - a.z,
    u = q.x - a.x,
    v = q.z - a.z
  const f = Math.min(1, Math.max(0, (x * u + z * v) / (x * x + z * z || 1)))
  return (u - f * x) ** 2 + (v - f * z) ** 2 < r * r
}
export function clearBelow(c: Course, owner: string, q: Point, r = 0.32) {
  if (q.y - WATER < DECK + 0.19) return false
  // r is smaller than half a grid cell. Check the four corners to include
  // every cell touching the pile or the small interval of the bearer.
  const seen = new Set()
  for (const x of [q.x - r, q.x + r])
    for (const z of [q.z - r, q.z + r]) {
      const cell = cellAt(c, x, z)
      if (!cell || seen.has(cell)) continue
      seen.add(cell)
      for (const f of cell.faces) {
        const { a, b, c: v } = f
        if (f.owner.id === owner || Math.min(a.y, b.y, v.y) > q.y - DECK + 0.01) continue
        if (contains(f, q.x, q.z) || close(a, b, q, r) || close(b, v, q, r) || close(v, a, q, r))
          return false
      }
    }
  return true
}

function span(sections: Section[]) {
  let d = 0
  for (let i = 1; i < sections.length; i++) d += distance(sections[i - 1].center, sections[i].center)
  return d
}
function cross(strip: Strip, at: number) {
  const { sections } = strip
  const u = at * (sections.length - 1)
  const i = Math.min(sections.length - 2, Math.floor(u))
  const a = sections[i],
    b = sections[i + 1],
    f = u - i
  return {
    left: blend(a.left, b.left, f),
    right: blend(a.right, b.right, f),
    yaw: a.yaw + (b.yaw - a.yaw) * f,
  }
}

interface Bent {
  owner: string
  left: Point
  right: Point
  yaw: number
  reach: number
  clear: boolean
  pair: Point[]
}
/** Span by actual length. A fork has several short strips sharing a
 * single owner. Using the full part length on every arm adds stray piles. */
export function pierRows(c: Course, clearance: Course = c) {
  const rows: Bent[] = []
  for (const strip of c.strips) {
    const { owner } = strip,
      length = span(strip.sections)
    if (length < 0.7 || owner.kind === 'ramp') continue
    const bays = Math.ceil(Math.max(0, length - 0.83) / 2.45)
    const start = bays ? Math.min(0.33 / length, 0.31) : 0.5
    for (let j = 0; j <= bays; j++) {
      const { left: a, right: b, yaw } = cross(strip, start + ((1 - 2 * start) * j) / (bays || 1))
      const width = distance(a, b)
      if (width < 0.53) continue
      const inset = Math.min(0.36, 0.185 / width)
      const left = blend(a, b, inset),
        right = blend(a, b, 1 - inset)
      const pair = [left, right].filter((q) => clearBelow(clearance, owner.id, q))
      if (!pair.length) continue
      const n = Math.ceil(width / 0.31)
      let clear = pair.length === 2
      for (let i = 0; clear && i <= n; i++)
        clear = clearBelow(clearance, owner.id, blend(a, b, i / n), 0.41)
      rows.push({ owner: owner.id, left, right, yaw, reach: width, clear, pair })
      if (rows.length >= 432) return rows
    }
  }
  return rows
}

export function pier(c: Course, posts: Art, detail: Detail, clearance: Course = c) {
  const rnd = seeded(32498)
  const high = detail === 'high',
    budget = high ? 285 : detail === 'medium' ? 124 : 0
  for (const [index, site] of pierRows(c, clearance).entries()) {
    const { left, right, reach, yaw, clear } = site
    const frame = clear && index < budget
    const extra = frame ? 0.122 : 0
    if (frame) {
      // Beam ends sit below the trim, never beyond the real rail radius.
      const roll = Math.atan2(right.y - left.y, distance(left, right))
      const across = reach + RAIL * 0.8
      posts.put(
        'box',
        place(blend(left, right, 0.5), 0, -DECK - 0.056),
        across / Math.cos(roll),
        0.121,
        0.194,
        '#794633',
        yaw * DEG,
        0,
        roll,
      )
    }
    for (const p of site.pair) {
      const top = p.y - DECK - extra + 0.02,
        bottom = WATER - 0.32,
        h = top - bottom
      const side = p === right ? 1 : -1
      const timber = tint('#82563b', 0.68 + 0.36 * rnd())
      posts.put('rod', { ...p, y: top - h / 2 }, 0.204, h, 0.204, timber, yaw * DEG)
      if (!frame) continue
      const local = (drop: number, x = 0, z = 0) => offset({ ...p, y: top }, yaw, z, x * side, -drop)
      posts.put('rod', local(0.051), 0.227, 0.061, 0.227, '#473a30')
      const height = Math.min(0.526, (top - WATER) * 0.81)
      if (height > 0.235) {
        posts.beam(local(height), local(0, -Math.min(reach * 0.29, 0.54)), 0.108, '#8a5736', 'box')
        posts.put('rod', local(height - 0.032), 0.224, 0.066, 0.224, '#412f29')
        if (high) {
          for (let l = 0; l < 3; l++)
            posts.put(
              'rod',
              local(0.092 + l * 0.018),
              0.218,
              0.017,
              0.218,
              l % 2 ? '#a16a38' : '#bc864d',
            )
          const fastener = local(height - 0.03, 0.115)
          posts.put('hex', fastener, 0.046, 0.023, 0.046, '#c38746', yaw * DEG, 0, Math.PI * 0.5)
        }
      }
    }
  }
}

/** A thin fascia meeting the actual outside of the wall. The old
 * 28 cm lip outside open edges looked like another playable board. */
export function edgeBoards(c: Course, art: Art, detail: Detail) {
  const rnd = seeded(52932)
  let remaining = detail === 'high' ? 1920 : detail === 'medium' ? 1120 : 0
  for (const strip of c.strips) {
    if (remaining <= 0) return
    const length = span(strip.sections)
    if (length < 0.64 || strip.owner.kind === 'ramp') continue
    const boards = Math.ceil(length / 0.42)
    for (const key of ['left', 'right'] as const) {
      const sign = key === 'right' ? 1 : -1
      for (let i = 0; i < boards; i++) {
        const left = cross(strip, i / boards)[key],
          right = cross(strip, (i + 1) / boards)[key]
        const d = distance(left, right)
        if (d < 0.05) continue
        const yaw = direction(left, right)
        const mid = offset(blend(left, right, 0.5), yaw, 0, sign * 0.012, -0.094)
        art.put(
          'box',
          mid,
          0.043,
          0.099,
          Math.max(0.038, Math.hypot(d, right.y - left.y) - 0.004),
          tint('#a5633a', 0.65 + 0.42 * rnd()),
          yaw * DEG,
          Math.atan2(right.y - left.y, d),
        )
        if (!--remaining) return
      }
    }
  }
}
