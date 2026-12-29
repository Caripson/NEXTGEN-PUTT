/** Plan and perspective grips share their world-space edge, projection
 * and hit target. All lengths are evaluated from the pointer-down snapshot. */
import { normalize, trackSection, type Course } from '../course/geometry'
import { clamp, DEG, isTrack, normalAngle, offset, type Part, type Point } from '../course/model'
import { constrain } from './reshape'

export type Side = -1 | 1
export type EdgeKey = 'width' | 'length'
interface XY {
  x: number
  y: number
}
interface Area {
  left: number
  top: number
  right: number
  bottom: number
}
interface Grip {
  key: EdgeKey
  side: Side
  value: number
  at: Point
  fixed: Point
  yaw: number
  a: Point
  b: Point
}
export interface EdgeHandle extends Grip {
  name: string
  base: XY
  knob: XY
  line: [XY, XY]
  outward: XY
  cursor: string
  pixels: number
}
export function adjustable(p: Part) {
  if (p.locked || p.route || p.outline) return false
  return [
    'straight',
    'hill',
    'bridge',
    'ramp',
    'landing',
    'tunnel',
    'cross',
    'fork',
    'rail',
    'gate',
    'water',
    'inlay',
    'sand',
  ].includes(p.kind)
}
export function edges(source: Part) {
  const handles: Grip[] = []
  if (!adjustable(source)) return handles
  const p = normalize(source)
  const track = isTrack(p)
  const mid = track ? trackSection(p, 0.5) : undefined
  const half = (p.width ?? 0.11) * 0.5
  const section = (side: Side) => {
    if (track) return trackSection(p, side === 1 ? 1 : 0)
    const center = offset(p, p.yaw, p.length! * side * 0.5)
    return { center, left: offset(center, p.yaw, 0, -half), right: offset(center, p.yaw, 0, half) }
  }
  const i = section(-1),
    o = section(1)
  for (const side of [-1, 1] as const) {
    const edge = side === 1 ? o : i
    handles.push({
      key: 'length',
      side,
      value: p.length!,
      at: edge.center,
      fixed: (side === 1 ? i : o).center,
      yaw: p.yaw + (side === 1 ? 0 : 180),
      a: edge.left,
      b: edge.right,
    })
    if (p.kind === 'rail' || p.kind === 'fork' || p.kind === 'cross') continue
    const l = side === 1 ? 'right' : 'left'
    handles.push({
      key: 'width',
      side,
      value: p.width!,
      at: mid?.[l] ?? offset(p, p.yaw, 0, side * half),
      fixed: mid?.[side === 1 ? 'left' : 'right'] ?? offset(p, p.yaw, 0, -side * half),
      yaw: p.yaw + 90 * side,
      a: i[l],
      b: o[l],
    })
  }
  return handles
}
function span(a: XY, b: XY) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}
const cursors = ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize']
export function projectEdges(source: Part, project: (p: Point) => XY, area: Area, active?: string) {
  const out: EdgeHandle[] = []
  for (const g of edges(source)) {
    const name = g.key + (g.side === 1 ? '-end' : '-start')
    const base = project(g.at),
      far = project(offset(g.at, g.yaw, 0.1))
    const dx = far.x - base.x,
      dy = far.y - base.y
    const mag = Math.hypot(dx, dy)
    if (!Number.isFinite(mag) || mag < 0.0001) continue
    const outward = { x: dx / mag, y: dy / mag }
    // Small pieces keep a central move target. Pull the end grips out
    // on short leaders, leaving at least 44 CSS pixels between targets.
    const extra = Math.max(0, 44 - span(base, project(g.fixed)) * 0.5)
    const knob = { x: base.x + outward.x * extra, y: base.y + outward.y * extra }
    if (
      knob.x < area.left + 11 ||
      knob.x > area.right - 11 ||
      knob.y < area.top + 11 ||
      knob.y > area.bottom - 11
    ) {
      // A long side may extend beyond the canvas. Keep it draggable at
      // the actual edge and relocate its grip along the visible segment.
      const a = project(g.a),
        b = project(g.b)
      let low = 0,
        high = 1
      for (const [v, d, l, h] of [
        [a.x, b.x - a.x, area.left + 22, area.right - 22],
        [a.y, b.y - a.y, area.top + 22, area.bottom - 22],
      ]) {
        if (Math.abs(d) < 0.00001) {
          if (v < l || v > h) low = 2
        } else {
          const x = (l - v) / d,
            y = (h - v) / d
          low = Math.max(low, Math.min(x, y))
          high = Math.min(high, Math.max(x, y))
        }
      }
      if (high < low) {
        if (name !== active) continue
        // Keep showing the live dimension when dragging across a panel.
        knob.x = clamp(base.x, area.left + 22, area.right - 22)
        knob.y = clamp(base.y, area.top + 22, area.bottom - 22)
      } else {
        const f = (high + low) * 0.5
        knob.x = base.x = a.x + (b.x - a.x) * f
        knob.y = base.y = a.y + (b.y - a.y) * f
      }
    }
    const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4))
    const cursor = cursors[(angle + 4) % 4]
    out.push({
      ...g,
      name,
      base,
      knob,
      line: [project(g.a), project(g.b)],
      outward,
      cursor,
      pixels: mag * 10,
    })
  }
  return out
}

export function hitEdge(grips: readonly EdgeHandle[], at: XY, touch = false) {
  let nearest: EdgeHandle | undefined,
    score = Infinity
  for (const g of grips) {
    const d = span(g.knob, at)
    if (d <= (touch ? 24 : 16) && d < score) {
      nearest = g
      score = d
    }
  }
  if (nearest) return nearest
  for (const g of grips) {
    const [a, b] = g.line
    const dx = b.x - a.x,
      dy = b.y - a.y
    const t = clamp(((at.x - a.x) * dx + (at.y - a.y) * dy) / Math.max(1, dx * dx + dy * dy), 0, 1)
    const d = span(at, { x: a.x + t * dx, y: a.y + t * dy })
    const threshold = Math.min(touch ? 14 : 8, g.pixels * g.value * 0.24)
    if (d <= threshold && d < score) {
      nearest = g
      score = d
    }
  }
  return nearest
}

/** Project onto the real lane tangent at the grabbed elevation. A near
 * socket wins over the grid only when both direction and height agree. */
export function dragEdge(
  source: Part,
  grip: EdgeHandle,
  from: Point,
  to: Point,
  grid: boolean,
  fine: boolean,
  snap?: Course,
  following?: ReadonlySet<string>,
) {
  const u = Math.sin(grip.yaw * DEG),
    v = -Math.cos(grip.yaw * DEG)
  const displacement = (to.x - from.x) * u + (to.z - from.z) * v
  const delta = displacement * (fine ? 0.28 : 1)
  const step = fine ? 0.005 : grid ? 0.05 : 0.01
  let value =
    Math.abs(delta) < 0.00001
      ? grip.value
      : +(Math.round((grip.value + delta) / step) * step).toFixed(4)
  let joined = false
  if (!fine && snap && isTrack(source) && grip.key === 'length' && Math.abs(delta) > 0.001) {
    let best = Math.min(0.35, 12 / grip.pixels)
    for (const q of snap.sockets) {
      if (
        q.id === source.id ||
        following?.has(q.id) ||
        Math.abs(q.y - grip.at.y) > 0.012 ||
        Math.abs(normalAngle(grip.yaw + 180 - q.yaw)) > 0.32
      )
        continue
      const x = q.x - grip.at.x,
        z = q.z - grip.at.z
      if (Math.abs(x * v - z * u) > 0.012) continue
      const span = x * u + z * v
      const error = Math.abs(span - delta)
      if (error >= best || Math.abs(span) < 0.0001) continue
      const next = grip.value + span
      if (constrain(source, grip.key, next) !== next) continue
      best = error
      value = next
      joined = true
    }
  }
  return { value: constrain(source, grip.key, value), joined }
}
