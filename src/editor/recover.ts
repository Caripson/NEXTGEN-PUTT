import {
  DEG,
  distance,
  isArc,
  isTrack,
  normalAngle,
  offset,
  point,
  type Hole,
  type Part,
  type Point,
} from '../course/model'
import { normalize } from '../course/geometry'
import { MAX_STATIONS } from './freehand'
import { pathDefaults, planPath, cornerInset, endPad, minimumRun, type PathOptions } from './route'

export interface PathSource {
  hole: Hole
  pins: Point[]
  options: PathOptions
  parts: Part[]
}

export const inPath = (p: Part) => p.kind === 'tee' || p.kind === 'cup' || isTrack(p)
const straight = (p: Part) => p.kind === 'straight' || p.kind === 'bridge'
const epsilon = 0.000002
const close = (a = 0, b = 0) => Math.abs(a - b) < epsilon
const asPoint = (p: Point) => point(p.x, p.y, p.z)

/** Verify that re-planning recovers every dimension, rail opening, grade,
 * surface and arc in order, even after a rigid transform of the whole hole.
 * A bridge is a straight span with its own underside. We keep that type. */
export function sameRoute(a: Part[], b: Part[]) {
  return (
    a.length === b.length &&
    a.every((original, i) => {
      const p = normalize(original),
        q = b[i]
      if (
        (p.kind !== q.kind && !(straight(p) && straight(q))) ||
        distance(p, q) > epsilon ||
        !close(p.y, q.y) ||
        !close(normalAngle(p.yaw - q.yaw))
      )
        return false
      return (
        !isTrack(p) ||
        (p.walls === q.walls &&
          p.surface === q.surface &&
          close(p.length, q.length) &&
          close(p.width, q.width) &&
          close(p.rise, q.rise) &&
          close(p.turn, q.turn) &&
          close(p.bank, q.bank))
      )
    })
  )
}

type Turn = { tan: number; min: number; cut: number }
const radii = (pins: Point[], turns: Map<number, Turn>) => {
  const choices = new Set([pathDefaults(true).radius, 2.56])
  const add = (n: number) => {
    if (!Number.isFinite(n) || n < 0 || n > 10 + epsilon) return
    const tidy = Math.round(n * 1e8) / 1e8
    choices.add(Math.min(10, tidy))
  }
  for (const [i, t] of turns) {
    // Most paths include at least one unconstrained corner.
    add(t.cut / t.tan)
    const s = turns.get(i + 1)
    if (!s) continue
    // Two neighbouring fillets may share the same short straight. Invert
    // the proportional spare length allocation used by planPath. Try both
    // ends since the other elbow may be limited by its far neighbour.
    const a = pins[i],
      b = pins[i + 1]
    const space = distance(a, b) - minimumRun(b.y - a.y) - t.min - s.min
    for (const c of [s, t]) {
      const extra = c.cut - c.min
      const denom = extra * (t.tan + s.tan) - space * c.tan
      if (Math.abs(denom) > 1e-12) add((extra * (t.min + s.min) - space * c.min) / denom)
    }
  }
  add(0)
  add(10)
  return choices
}

/** Lossless inverse of Draw path. No hidden control points in exported
 * files, no dependence on ID prefixes, and no guess if a join has changed. */
export function readPath(hole: Hole): PathSource | undefined {
  const parts = hole.parts.filter(inPath)
  if (parts.length < 3 || parts.length > MAX_STATIONS * 2 + 4 || parts.some((p) => p.locked)) return
  const tee = parts[0],
    cup = parts.at(-1)!
  if (tee.kind !== 'tee' || cup.kind !== 'cup') return
  const round = parts.at(-2)?.kind === 'green'
  const body = parts.slice(1, round ? -2 : -1).map(normalize)
  if (!body.length || !straight(body[0]) || !straight(body.at(-1)!)) return
  const width = body[0].width!,
    surface = body[0].surface
  if (!surface || width < 0.8 || width > 5) return
  const rails = !!body[0].walls,
    bank = body.some((p) => p.kind === 'bank')
  const pins: Point[] = [asPoint(tee)]
  const turns = new Map<number, Turn>()
  for (let i = 1; i < body.length; i++) {
    const p = body[i],
      before = body[i - 1]
    if (!straight(before)) continue
    if (isArc(p)) {
      if (!p.turn || !body[i + 1] || !straight(body[i + 1])) return
      // Extend the tangent back to the original (unrounded) corner.
      const angle = Math.abs(p.turn) * DEG
      if (angle < DEG * 0.001 || angle > DEG * 165) return
      const tan = Math.tan(angle / 2),
        cut = (p.length! * tan) / angle
      turns.set(pins.length, { tan, cut, min: cornerInset(width, angle) })
      pins.push(offset(p, p.yaw, cut))
    } else if (straight(p)) {
      // The planner inserts a flat pad whenever the first or last
      // segment is sloped. Those seams are not user control points.
      if (i === 1 && p.rise && !before.rise && close(before.length, endPad)) continue
      if (i === body.length - 1 && !round && before.rise && !p.rise && close(p.length, endPad)) continue
      pins.push(asPoint(p))
    } else return
  }
  pins.push(asPoint(cup))
  if (pins.length > MAX_STATIONS) return
  for (const radius of radii(pins, turns)) {
    const options = { ...pathDefaults(true), width, radius, surface, rails, bank, round }
    const planned = planPath(pins, options, parts.length, false)
    if (!planned.problem && sameRoute(parts, planned.pieces)) return { hole, pins, options, parts }
  }
}
