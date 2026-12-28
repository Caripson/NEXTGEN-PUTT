import {
  DEG,
  LEFT,
  RIGHT,
  blend,
  clamp,
  direction,
  distance,
  normalAngle,
  offset,
  part,
  type Part,
  type Point,
} from '../course/model'
import { floorAt, planeY, trackSection, type Course } from '../course/geometry'
import { crossing, finite, routeSections, type Join, type PathOptions, type Plan } from './route'

interface Station extends Point {
  yaw: number
  width: number
}
interface Bend {
  first: number
  last: number
  heading: number
  run: number
  ra: number
  rb: number
  taper: number
  usable: number
}

const epsilon = 1e-7
const directed = (from: number, to: number, sign: number) => {
  const change = normalAngle(to - from)
  return Math.abs(change) < epsilon ? 0 : change * sign > 0 ? change : change + 360 * sign
}

/** Tangent between two oriented circles. With d their centre displacement,
 * d·right(heading) = signed radius B − signed radius A. The other solution
 * would require rolling backwards along the connecting straight. */
function tangent(
  a: Station,
  b: Station,
  ra: number,
  rb: number,
  sa: number,
  sb: number,
): Bend | undefined {
  const x = offset(a, a.yaw, 0, sa * ra),
    y = offset(b, b.yaw, 0, sb * rb)
  const span = distance(x, y),
    bias = sb * rb - sa * ra
  if (span + epsilon < Math.abs(bias)) return
  const heading =
    span < epsilon ? b.yaw : normalAngle(direction(x, y) - Math.asin(clamp(bias / span, -1, 1)) / DEG)
  const first = directed(a.yaw, heading, sa),
    last = directed(heading, b.yaw, sb)
  const run = Math.sqrt(Math.max(0, span * span - bias * bias))
  // A near-complete loop on the wrong side of an end is not a connector.
  // Leave enough inside length for a playable rail on both sides.
  if (Math.abs(first) > 180.001 || Math.abs(last) > 180.001 || Math.abs(first) + Math.abs(last) > 237)
    return
  const inner1 = Math.abs(first * DEG) * (ra - a.width / 2)
  const inner2 = Math.abs(last * DEG) * (rb - b.width / 2)
  if ((first && inner1 < 0.052) || (last && inner2 < 0.052) || (run > 0.00001 && run < 0.11)) return
  const diff = Math.abs(a.width - b.width)
  if (diff > 0.00001 && run < Math.max(0.38, diff * 0.487)) return
  const needed = Math.abs(b.y - a.y) / 0.37
  const room = Math.max(Math.max(0.38, 0.487 * diff), run + inner1 + inner2 - needed)
  const eased = Math.min(Math.max(1.165, diff * 1.59), room, run)
  const taper = diff < 0.00001 ? 0 : needed < epsilon || run - eased < 0.11 ? run : eased
  const slopeRun = run - taper
  if (slopeRun > epsilon && slopeRun < 0.11) return
  return { first, last, heading, ra, rb, run, taper, usable: slopeRun + inner1 + inner2 }
}

/** The flat change of width is an ordinary editable surface.
 * Open ends are real sockets in the exported file, with rails only on the
 * eased sides. A grade is carried by adjacent pieces. */
function transition(
  a: Point,
  heading: number,
  length: number,
  start: number,
  end: number,
  o: PathOptions,
) {
  const center = offset(a, heading, length * 0.5)
  const width = Math.max(start, end)
  const n = length > 0.87 ? 9 : 5
  const edge = (i: number, side: number) => {
    const u = i / n
    const span = start + (end - start) * u * u * (3 - 2 * u)
    const rail = o.rails && (side === 1 ? i < n : i > 0)
    return { x: side * 0.5 * (span / width), z: 0.5 - u, rail }
  }
  const right = Array.from({ length: n + 1 }, (_, i) => edge(i, 1))
  const left = Array.from({ length: n }, (_, i) => edge(n - i, -1))
  return {
    ...part('contour', '', center.x, center.z, a.y, heading),
    width,
    length,
    surface: o.surface,
    outline: [edge(0, -1), ...right, ...left],
  }
}

/** Solve one pair, spending the requested radius before shrinking it.
 * A tangential U and a tangent quarter-circle can have no straight at all. */
function solve(a: Station, b: Station, o: PathOptions): Plan {
  const empty = (problem: Plan['problem']): Plan => ({ pieces: [], length: 0, slope: 0, problem })
  const d = distance(a, b)
  if (d < 0.21) return empty('short')
  if (d > 44 || !finite(a) || !finite(b)) return empty('bounds')
  const rise = b.y - a.y
  let grade = false,
    selected: Bend | undefined
  const minA = a.width * 0.5 + 0.166,
    minB = b.width * 0.5 + 0.166
  const scales = [1, 0.94, 0.87, 0.79, 0.69, 0.58, 0.47, 0.36, 0.25, 0.125, 0]
  for (const s of scales) {
    const ra = minA + Math.max(0, o.radius - minA) * s,
      rb = minB + Math.max(0, o.radius - minB) * s
    let best = Infinity
    for (const sa of [1, -1])
      for (const sb of [1, -1]) {
        const arc = tangent(a, b, ra, rb, sa, sb)
        if (!arc) continue
        if (Math.abs(rise) > arc.usable * 0.37 + epsilon) {
          grade = true
          continue
        }
        const cost = arc.run + DEG * (ra * Math.abs(arc.first) + rb * Math.abs(arc.last))
        if (cost < best) {
          best = cost
          selected = arc
        }
      }
    if (selected) break
  }
  if (!selected) return empty(grade ? 'grade' : 'connect')
  const { first, last, heading, ra, rb, run, taper, usable } = selected
  const slope = Math.abs(rise) < epsilon ? 0 : rise / usable
  let from: Point = a,
    length = 0
  const pieces: Part[] = []
  const walls = o.rails ? LEFT | RIGHT : 0
  const append = (q: Part) => {
    pieces.push(q)
    length += Math.hypot(q.length!, q.rise ?? 0)
    from = trackSection(q, 1).center
  }
  const corner = (turn: number, yaw: number, r: number, w: number) => {
    if (!turn) return
    const l = Math.abs(turn * DEG) * r,
      inside = l - Math.abs(turn * DEG) * w * 0.5
    const q = part(o.bank ? 'bank' : 'curve', '', from.x, from.z, from.y, normalAngle(yaw))
    const bank = o.bank ? Math.min(0.12, (0.72 * inside) / (Math.PI * w)) : 0
    append({
      ...q,
      turn,
      width: w,
      walls,
      length: l,
      bank,
      surface: o.surface,
      ...(slope ? { rise: slope * inside } : {}),
    })
  }
  corner(first, a.yaw, ra, a.width)
  if (run - taper > 0.00001) {
    const l = run - taper
    const q = part('straight', '', from.x, from.z, from.y, heading)
    append({
      ...q,
      length: l,
      width: a.width,
      walls,
      surface: o.surface,
      ...(slope ? { rise: slope * l } : {}),
    })
  }
  if (taper) {
    pieces.push(transition(from, heading, taper, a.width, b.width, o))
    length += taper
    from = offset(from, heading, taper)
  }
  corner(last, heading, rb, b.width)
  if (!pieces.length || distance(from, b) > 0.0001 || Math.abs(from.y - b.y) > 0.0001)
    return empty('connect')
  if (pieces.some((p) => !finite(p) || p.length! > 48 || Math.abs(p.rise ?? 0) > 12))
    return empty('bounds')
  return { pieces, length, slope: Math.abs(slope) }
}

/** Intersections are advisory. A craftsperson may be building a deliberate
 * crossing. Probe the centre and the shoulders against the existing decks. */
function overlap(c: Course, pieces: Part[], start: Join, end: Join) {
  function intersects(q: Point) {
    const floor = floorAt(c, q.x, q.z, q.y + 0.46)
    if (!floor || Math.abs(planeY(floor, q.x, q.z) - q.y) > 0.46) return false
    for (const port of [start, end])
      if (floor.owner.id === port.id && (distance(port, q) < 0.11 || floor.owner.kind === 'green'))
        return false
    return true
  }
  for (const p of pieces) {
    const n = Math.max(2, Math.ceil(p.length! / 0.27))
    const rim = p.kind === 'contour' ? routeSections(p) : undefined
    for (let i = 1; i < n; i++) {
      const v = i / n
      const t = rim ? v * (rim.length - 1) : 0,
        k = Math.floor(t)
      const { left, right } = rim
        ? {
            left: blend(rim[k].left, rim[k + 1].left, t - k),
            right: blend(rim[k].right, rim[k + 1].right, t - k),
          }
        : trackSection(p, v)
      if (
        intersects(blend(left, right, 0.5)) ||
        intersects(blend(left, right, 0.035)) ||
        intersects(blend(left, right, 0.965))
      )
        return true
    }
  }
  return false
}

export function connector(
  c: Course,
  start: Join,
  end: Join,
  via: readonly Point[],
  options: PathOptions,
  capacity: number,
): Plan {
  const from: Station = { ...start, yaw: normalAngle(start.yaw) }
  const to: Station = { ...end, yaw: normalAngle(end.yaw + 180) }
  const pins = [from, ...via, to]
  let a = from
  const pieces: Part[] = []
  let length = 0,
    slope = 0
  for (let i = 1; i < pins.length; i++) {
    const q = pins[i]
    const inbound = direction(pins[i - 1], q)
    const b: Station =
      i === pins.length - 1
        ? to
        : {
            ...q,
            width: a.width,
            yaw: normalAngle(inbound + 0.5 * normalAngle(direction(q, pins[i + 1]) - inbound)),
          }
    const segment = solve(a, b, options)
    if (segment.problem) return { ...segment, at: i }
    for (const p of segment.pieces) pieces.push({ ...p, id: 'path-' + pieces.length })
    if (pieces.length > capacity) return { pieces: [], length: 0, slope: 0, problem: 'limit', at: i }
    length += segment.length
    slope = Math.max(slope, segment.slope)
    a = b
  }
  return { pieces, length, slope, crossing: crossing(pieces) || overlap(c, pieces, start, end) }
}
