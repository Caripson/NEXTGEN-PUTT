import { simplifyLine } from './polyline'
import { contains, type Course } from '../course/geometry'
import { seeded } from '../course/model'
import { area, type XZ } from '../course/triangulate'

/** Screen-independent top view of every playing triangle. Sample the
 * actual lane, including the two arms of a fork and both levels of a
 * crossing. Keep the work bounded even for a stack of imported decks. */
function mask(c: Course) {
  const { minX, minZ, maxX, maxZ } = c.bounds
  const span = Math.max(maxX - minX, maxZ - minZ)
  if (!Number.isFinite(span) || span > 60 || !c.faces.length) return
  const pitch = Math.max(0.098, span / 280)
  const x0 = minX - 3.5,
    z0 = minZ - 3.5
  const w = Math.ceil((maxX - x0 + 3.5) / pitch) + 1
  const h = Math.ceil((maxZ - z0 + 3.5) / pitch) + 1
  const field = new Float32Array(w * h).fill(2000)
  let budget = 2200000
  for (const f of c.faces) {
    if (f.roof) continue
    const a = f.a,
      b = f.b,
      d = f.c
    const left = Math.round((Math.min(a.x, b.x, d.x) - x0) / pitch)
    const right = Math.round((Math.max(a.x, b.x, d.x) - x0) / pitch)
    const top = Math.round((Math.min(a.z, b.z, d.z) - z0) / pitch)
    const bottom = Math.round((Math.max(a.z, b.z, d.z) - z0) / pitch)
    budget -= (right - left + 1) * (bottom - top + 1)
    if (budget < 0) return
    for (let j = top; j <= bottom; j++) {
      for (let i = left; i <= right; i++) {
        const k = i + j * w
        if (field[k] && contains(f, x0 + i * pitch, z0 + j * pitch)) field[k] = 0
      }
    }
    for (const q of [a, b, d])
      field[Math.round((q.x - x0) / pitch) + w * Math.round((q.z - z0) / pitch)] = 0
  }
  sweep(field, w)
  return { x0, z0, w, h, pitch, field }
}
function sweep(field: Float32Array, w: number) {
  // Two chamfer sweeps. The guard band is wider than any beach.
  for (const s of [1, -1]) {
    const end = s === 1 ? field.length - w : w - 1
    for (let k = s === 1 ? w : field.length - w - 1; k !== end; k += s) {
      if (field[k] === 0 || k % w === 0 || k % w === w - 1) continue
      const up = k - s * w
      field[k] = Math.min(
        field[k],
        1 + Math.min(field[k - s], field[up]),
        Math.SQRT2 + Math.min(field[up - 1], field[up + 1]),
      )
    }
  }
}

/** March the zero contour of the distance field. Edges have integer keys
 * shared by both cells. Interpolate the crossings before discarding the
 * grid so a diagonal cove has no pixel steps. Keep the outside boundary. */
function boundary(grid: NonNullable<ReturnType<typeof mask>>) {
  const { w, h, x0, z0, pitch, field } = grid
  const links = new Map<number, number[]>()
  function join(a: number, b: number) {
    for (const [u, v] of [
      [a, b],
      [b, a],
    ]) {
      const row = links.get(u)
      if (row) row.push(v)
      else links.set(u, [v])
    }
  }
  for (let j = 0; j < h - 1; j++)
    for (let i = 0; i < w - 1; i++) {
      const k = j * w + i
      const a = field[k] < 0,
        b = field[k + 1] < 0,
        c = field[k + w + 1] < 0,
        d = field[k + w] < 0
      if (a === b && b === c && c === d) continue
      const edge = []
      if (a !== b) edge.push(k * 2)
      if (b !== c) edge.push(2 * k + 3)
      if (c !== d) edge.push(2 * (k + w))
      if (d !== a) edge.push(2 * k + 1)
      if (edge.length === 4 && a) edge.unshift(edge.pop()!)
      join(edge[0], edge[1])
      if (edge.length === 4) join(edge[2], edge[3])
    }
  function at(edge: number) {
    const k = edge >> 1,
      down = edge & 1
    const t = field[k] / (field[k] - field[k + (down ? w : 1)])
    return {
      x: x0 + ((k % w) + (down ? 0 : t)) * pitch,
      z: z0 + (Math.floor(k / w) + (down ? t : 0)) * pitch,
    }
  }
  let longest: XZ[] = []
  let largest = 0
  for (const start of links.keys()) {
    let last = -1,
      k = start
    const loop: XZ[] = []
    while (links.has(k)) {
      const row = links.get(k)!
      links.delete(k)
      loop.push(at(k))
      const next = row[0] === last ? row[1] : row[0]
      last = k
      k = next
    }
    if (k !== start || loop.length < 3) continue
    const size = Math.abs(area(loop))
    if (size > largest) {
      longest = loop
      largest = size
    }
  }
  return longest
}

export function coastline(c: Course, seed: number) {
  const grid = mask(c)
  if (!grid) return []
  const { x0, z0, pitch, w, field } = grid
  const rand = seeded(seed ^ 0x92471)
  const a = rand() * 6.28,
    b = rand() * 6.28,
    d = rand() * 6.28
  const span = Math.round(1.86 / pitch)
  const side = Math.round(span * 0.72)
  const probes = [span, w * span, side * (w + 1), side * (w - 1)]
  // Measure distance to a gap independently of distance to the deck.
  // This extends an inlet around the end of the shorter of two arms.
  const gap = new Float32Array(field.length).fill(2000)
  for (let k = w; k < field.length - w; k++) {
    const dist = field[k] * pitch
    if (dist < 0.54 || dist > 2.42) continue
    for (const s of probes) {
      if (Math.max(field[k - s], field[k + s]) * pitch < 0.41) gap[k] = 0
    }
  }
  sweep(gap, w)
  const levels = field.slice()
  for (let k = w; k < field.length - w; k++) {
    const dist = field[k] * pitch
    if (dist > 3.1) continue
    const x = x0 + (k % w) * pitch,
      z = z0 + Math.floor(k / w) * pitch
    const margin =
      0.366 * Math.sin(1.12 * x + 0.977 * z + a) +
      0.348 * Math.cos(1.718 * z - 0.55 * x + b) +
      0.162 * Math.sin(2.42 * x + 2.65 * z + d) +
      0.072 * Math.cos(3.986 * x - 4.178 * z + b)
    const delta = gap[k] * pitch
    const width = Math.min(2.12 + margin, 1.052 + 0.323 * margin + Math.max(0, delta - 1.42) * 0.927)
    levels[k] = dist - width
  }
  const loop = boundary({ ...grid, field: levels })
  // Filter sub-decimetre ripples. Rendered sediment adds small details.
  if (loop.length < 3 || loop.length > 3600) return []
  const filtered = loop.map((q, i) => {
    const l = loop[(i + loop.length - 1) % loop.length],
      r = loop[(i + 1) % loop.length]
    return { y: 0, x: (l.x + 2 * q.x + r.x) * 0.25, z: (l.z + 2 * q.z + r.z) * 0.25 }
  })
  return simplifyLine([...filtered, filtered[0]], 0.045)
    .slice(0, -1)
    .map(({ x, z }) => ({ x, z }))
}
