import { compile, WATER, type Course } from '../course/geometry'
import { soilAt, type Landform } from '../course/landform'
import { blend, type Hole, type Part, type Point } from '../course/model'
import { objects } from '../course/objects'

function supported(p: Part) {
  return p.kind === 'decor' && p.mount === 'auto' && p.decor && !objects[p.decor].floating
}
export function plantingHeight(c: Course, p: Part) {
  if (!supported(p)) return
  const y = soilAt(c, p.x, p.z)
  if (y !== undefined && y >= -8 && y <= 24) return y
}

/** A terrain edit keeps plants with their feet on the old surface seated.
 * Explicit foundations, hovering decorations and moved props are left alone.
 * Store the actual elevation in the exported part, with no hidden parent ID. */
export function followSoil(before: Hole, after: Hole) {
  if (!after.parts.some((p) => p.kind === 'island') || !after.parts.some(supported)) return after
  const previous = new Map(before.parts.map((p) => [p.id, p]))
  if (
    before.conditions.place === after.conditions.place &&
    before.parts.length === after.parts.length &&
    after.parts.every((p) => p.kind === 'decor' || previous.get(p.id) === p)
  )
    return after
  const original = compile(before)
  const updated = compile(after)
  let changed = false
  const parts = after.parts.map((p) => {
    if (p.locked || !supported(p) || previous.get(p.id) !== p) return p
    const old = plantingHeight(original, p)
    if (old === undefined || Math.abs(old - p.y) > 0.005) return p
    const y = plantingHeight(updated, p)
    if (y === undefined || Math.abs(y - p.y) < 0.00001) return p
    changed = true
    return { ...p, y }
  })
  return changed ? { ...after, parts } : after
}

interface Contours {
  sections: [Point, Point][]
  step: number
}
const relief = new WeakMap<Landform, Contours>()
/** Cut both visible triangles, including the low channel below a jump.
 * Keep a bounded set of lines for a steep cliff on a small device. */
export function isolines(shape: Landform): Contours {
  const memo = relief.get(shape)
  if (memo) return memo
  const { p, points, cols, rows } = shape
  const max = points.reduce((y, q) => Math.max(y, q.y), WATER)
  const step = Math.max(1, Math.ceil((max - WATER) * 0.4)) * 0.1
  const sections: Contours['sections'] = []
  const cut = (a: Point, b: Point, c: Point) => {
    const low = Math.max(WATER, Math.min(a.y, b.y, c.y)),
      high = Math.max(a.y, b.y, c.y)
    const start = Math.floor((low - p.y) / step) + 1
    for (let i = start; i <= (high - p.y) / step; i++) {
      if (i === 0) continue
      const y = p.y + i * step
      const first = a.y < y,
        middle = b.y < y,
        last = c.y < y
      if (first === middle && middle === last) continue
      const hit = (v: Point, w: Point) => blend(v, w, (y - v.y) / (w.y - v.y))
      const q = first !== middle ? hit(a, b) : hit(a, c)
      const r = middle !== last ? hit(b, c) : hit(a, c)
      sections.push([q, r])
    }
  }
  for (let i = 0; i < rows - 1; i++)
    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j,
        b = a + 1,
        c = a + cols,
        d = c + 1
      cut(points[a], points[b], points[c])
      cut(points[b], points[c], points[d])
    }
  const lines = { sections, step }
  relief.set(shape, lines)
  return lines
}
