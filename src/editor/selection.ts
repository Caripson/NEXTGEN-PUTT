import { normalize, socketsFor, trackSection, type Course } from '../course/geometry'
import {
  DEG,
  LEFT,
  RIGHT,
  distance,
  isArc,
  isTrack,
  normalAngle,
  point,
  type Part,
  type Point,
} from '../course/model'
import { isMovingTool } from '../course/obstacles'

/** Track origins are sockets. Treat their midpoint as the handle when
 * selecting by area, aligning objects or finding a stable rotation centre. */
export const middle = (p: Part): Point =>
  isTrack(p) && p.kind !== 'green' && p.kind !== 'contour'
    ? trackSection(p, 0.5).center
    : point(p.x, p.y, p.z)

export function pivot(parts: readonly Part[]) {
  const at = point()
  for (const p of parts) {
    const m = middle(p)
    at.x += m.x / parts.length
    at.y += m.y / parts.length
    at.z += m.z / parts.length
  }
  return at
}
export const withinBounds = (p: Point) =>
  Math.abs(p.x) <= 80 && Math.abs(p.z) <= 80 && p.y >= -8 && p.y <= 24
export const plus = (p: Part, dx = 0, dz = 0, dy = 0): Part => ({
  ...p,
  x: p.x + dx,
  z: p.z + dz,
  y: p.y + dy,
})
export const moveBy = (parts: readonly Part[], dx = 0, dz = 0, dy = 0) =>
  parts.map((p) => plus(p, dx, dz, dy))
export function rotateAround(parts: readonly Part[], degrees: number, at = pivot(parts)) {
  const c = Math.cos(degrees * DEG),
    s = Math.sin(degrees * DEG)
  return parts.map((p): Part => {
    const dx = p.x - at.x,
      dz = p.z - at.z
    return {
      ...p,
      x: at.x + dx * c - dz * s,
      z: at.z + dx * s + dz * c,
      yaw: normalAngle(p.yaw + degrees),
    }
  })
}
export function reflect(parts: readonly Part[]) {
  const { x } = pivot(parts)
  return parts.map((p): Part => {
    const next = { ...p, x: 2 * x - p.x, yaw: normalAngle(-p.yaw), mirror: !p.mirror }
    const full = normalize(p)
    if (isTrack(p) && p.kind !== 'contour') {
      const w = full.walls!
      next.walls = (w & 12) | ((w & LEFT) << 1) | ((w & RIGHT) >> 1)
      if (isArc(p)) next.turn = -full.turn!
      else if (full.bank) next.bank = -full.bank
    }
    if (isMovingTool(p.kind) && !p.route) {
      next.speed = -(full.speed ?? 0)
      next.phase = -(full.phase ?? 0)
    }
    return next
  })
}

/** Alignment works on visible centres. Distribution keeps both outermost
 * objects fixed and spaces the remaining centres uniformly. */
export function arrange(parts: readonly Part[], axis: 'x' | 'z' | 'y', space = false) {
  if (parts.length < 2 || (space && parts.length < 3)) return [...parts]
  const order = parts.map((p) => ({ p, at: middle(p)[axis] })).sort((a, b) => a.at - b.at)
  const lo = order[0].at,
    hi = order[order.length - 1].at
  const centre = pivot(parts)[axis]
  const adjusted = new Map<string, Part>()
  for (const [i, { p, at }] of order.entries()) {
    const n = space ? lo + ((hi - lo) * i) / (order.length - 1) : centre
    adjusted.set(p.id, { ...p, [axis]: p[axis] + n - at })
  }
  return parts.map((p) => adjusted.get(p.id)!)
}

/** A drag moves the whole selection by the same vector, even on a bridge.
 * Snap a free connector to a matching external one without twisting the rest. */
export function snapGroup(parts: Part[], course: Course, range = 0.28) {
  const ids = new Set(parts.map((p) => p.id))
  const outer = course.sockets.filter((q) => !ids.has(q.id))
  if (!outer.length) return parts
  const all = parts.flatMap(socketsFor)
  let delta: Point | undefined
  for (const pin of all) {
    if (all.some((q) => q.id !== pin.id && distance(q, pin) < 0.03 && Math.abs(q.y - pin.y) < 0.03))
      continue
    for (const q of outer) {
      const d = distance(pin, q)
      if (
        d < range &&
        Math.abs(q.y - pin.y) < 0.65 &&
        Math.abs(normalAngle(pin.yaw - q.yaw + 180)) < 0.1
      ) {
        delta = point(q.x - pin.x, q.y - pin.y, q.z - pin.z)
        range = d
      }
    }
  }
  return delta ? moveBy(parts, delta.x, delta.z, delta.y) : parts
}

/** Array offsets are incremental. Rotation affects each repeated set about
 * its own pivot, so a sequence of arches can turn without losing spacing. */
export function repeat(parts: readonly Part[], count: number, step: Point, angle = 0) {
  if (!Number.isInteger(count) || count < 1 || count > 32) return []
  const copies: Part[] = []
  for (let i = 1; i <= count; i++) {
    const group = angle ? rotateAround(parts, angle * i) : parts
    copies.push(...moveBy(group, step.x * i, step.z * i, step.y * i))
  }
  return copies
}
