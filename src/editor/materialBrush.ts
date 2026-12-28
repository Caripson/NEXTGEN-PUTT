import { inPatch, isPatch, outline, toContourLocal, validContour } from '../course/contour'
import type { Finish } from '../course/finishes'
import { cellAt, contains, paintSupport, planeY, type Course } from '../course/geometry'
import { blend, clamp, distance, MAX_KNOTS, type Part, type Point } from '../course/model'
import { lineDistance2, perimeterDistance, type XZ } from '../course/triangulate'
import { withinBounds } from './selection'

export interface Nib {
  material: Finish
  radius: number
  target?: string
  color?: string
}
interface Contact extends Point {
  owner: Part
}

/** Work on the upper visible deck by default. An explicit target lets the
 * author run a putt along the lower level of an overpass. */
function deck(c: Course, q: Point, target?: string): Contact | undefined {
  const cell = cellAt(c, q.x, q.z)
  if (!cell) return
  let best: Contact | undefined
  for (const f of cell.faces) {
    if (f.roof || (target && f.owner.id !== target) || !contains(f, q.x, q.z)) continue
    const y = planeY(f, q.x, q.z)
    if (!best || y > best.y + 0.0000001) best = { x: q.x, z: q.z, y, owner: f.owner }
  }
  return best
}

/** Limit both spacing and work on a sparse drag. Group by physical deck,
 * even when two neighbours have the same appearance and elevation. */
function segments(c: Course, path: Point[], style: Nib) {
  const runs: Contact[][] = []
  const step = Math.min(0.071, style.radius * 0.5)
  let previous: Contact | undefined
  let count = 0
  for (let i = 0; i < path.length; i++) {
    const a = path[i - 1] ?? path[i],
      b = path[i]
    const n = Math.max(1, Math.ceil(distance(a, b) / step))
    for (let j = 1; j <= n; j++) {
      if (++count > 8192) return
      const contact = deck(c, blend(a, b, j / n), style.target)
      if (contact && withinBounds(contact)) {
        if (previous?.owner.id !== contact.owner.id) runs.push([])
        runs.at(-1)!.push(contact)
        previous = contact
      } else previous = undefined
    }
  }
  return runs
}

function simplify(path: Contact[], radius: number) {
  const result = [path[0]]
  const limit = Math.min(0.032, radius * 0.068) ** 2
  // Iterative Ramer-Douglas-Peucker. Preserve the points where the user
  // actually turned rather than every collinear pointer sample.
  const ranges = [[0, path.length - 1]]
  while (ranges.length) {
    const [a, b] = ranges.pop()!
    let max = limit,
      index = -1
    for (let i = a + 1; i < b; i++) {
      const d = lineDistance2(path[i], path[a], path[b])
      if (d > max) {
        max = d
        index = i
      }
    }
    if (index < 0) {
      if (distance(result.at(-1)!, path[b]) > 0.002) result.push(path[b])
    } else ranges.push([index, b], [a, index])
  }
  return result
}

/** Round end caps, mitred interior. A very tight bend or a self-crossing
 * is split into two independently editable lobes, never a self-intersecting
 * polygon. Consecutive lobes share one cap. */
function sweep(line: Contact[], radius: number) {
  const ring: XZ[] = []
  const polar = (p: XZ, a: number) => ({ x: p.x + Math.cos(a) * radius, z: p.z + Math.sin(a) * radius })
  if (line.length === 1) return Array.from({ length: 24 }, (_, i) => polar(line[0], (Math.PI * i) / 12))
  if (2 * (line.length - 2) + 22 > MAX_KNOTS) return
  const heading = (a: XZ, b: XZ) => Math.atan2(b.z - a.z, b.x - a.x)
  for (const path of [line, [...line].reverse()]) {
    const p = path[0],
      d = heading(p, path[1])
    for (let i = 0; i <= 10; i++) ring.push(polar(p, d - Math.PI * (0.5 + i / 10)))
    for (let i = 1; i < path.length - 1; i++) {
      const q = path[i],
        a = heading(path[i - 1], q),
        b = heading(q, path[i + 1])
      const scale = 1 + Math.cos(b - a)
      if (scale < 1.17) return
      ring.push({
        x: q.x - (radius * (Math.sin(a) + Math.sin(b))) / scale,
        z: q.z + (radius * (Math.cos(a) + Math.cos(b))) / scale,
      })
    }
  }
  return ring
}

function finish(c: Course, nib: Nib, line: Contact[], fresh: () => string) {
  const loop = sweep(line, nib.radius)
  if (!loop) return
  const first = line[0]
  // Retain a contact as the origin so even a concave loop on a steep hill
  // resolves to the same triangle after a portable export or group copy.
  let center = line[Math.floor((line.length - 1) / 2)]
  if (line.length === 2) {
    const mid = deck(c, blend(first, line[1], 0.5), first.owner.id)
    if (mid) center = mid
  }
  const { x, y, z, owner } = center
  const ink = nib.material
  const p: Part = {
    id: '',
    x,
    y,
    z,
    kind: ink === 'water' || ink === 'sand' ? ink : 'inlay',
    width: 1,
    length: 1,
    yaw: owner.yaw,
    drape: true,
  }
  if (p.kind === 'inlay') {
    if (ink !== 'sand' && ink !== 'water') p.surface = ink
    if (nib.color) p.color = nib.color
  }
  const local = loop.map((q) => toContourLocal(p, q.x, q.z))
  const width = Math.max(...local.map((q) => Math.abs(q.x))) * 2
  const length = Math.max(...local.map((q) => Math.abs(q.z))) * 2
  if (width > 24 || length > 48 || width < 0.1 || length < 0.05) return
  p.width = width
  p.length = length
  const neat = (n: number) => clamp(Math.round(n * 1e8) / 1e8, -0.5, 0.5)
  p.outline = local.map((q) => ({ x: neat(q.x / width), z: neat(q.z / length) }))
  if (!validContour(p) || paintSupport(c, p)?.id !== owner.id) return
  p.id = fresh()
  return p
}

export function paintDecks(c: Course, path: Point[], nib: Nib, fresh: () => string, limit: number) {
  const parts: Part[] = []
  const runs = segments(c, path, nib)
  if (!runs) return
  const place = (line: Contact[]): boolean => {
    if (parts.length >= limit) return false
    const shape = finish(c, nib, line, fresh)
    if (shape) {
      parts.push(shape)
      return true
    }
    if (line.length === 1) return false
    if (line.length === 2) {
      const mid = deck(c, blend(line[0], line[1], 0.5), line[0].owner.id)
      if (!mid || distance(mid, line[0]) < 0.003) return false
      return place([line[0], mid]) && place([mid, line[1]])
    }
    const half = Math.floor(line.length / 2)
    return place(line.slice(0, half + 1)) && place(line.slice(half))
  }
  for (const run of runs) {
    if (run[0].owner.locked) continue
    if (!place(simplify(run, nib.radius))) return
  }
  return parts
}

/** Erase editable inlays touched on this deck. This affects neither
 * the deck itself nor any hazard on a different physical level. */
export function eraseDecks(c: Course, parts: Part[], path: Point[], nib: Nib) {
  const hit = new Set<string>()
  const runs = segments(c, path, nib)
  if (!runs) return hit
  for (const p of parts) {
    if (p.locked || !isPatch(p)) continue
    const host = paintSupport(c, p)
    if (!host || host.locked) continue
    const ring = outline(p)
    for (const run of runs)
      if (
        run[0].owner.id === host.id &&
        run.some((q) => inPatch(p, q.x, q.z) || perimeterDistance(ring, q) <= nib.radius)
      ) {
        hit.add(p.id)
        break
      }
  }
  return hit
}
