import { projector } from '../course/beam'
import { normalize, trackSection } from '../course/geometry'
import { clamp, isTrack, normalAngle, offset, DEG, type Point, type Part } from '../course/model'
import { middle } from './selection'
import { dimensionValue, type Dimension } from './reshape'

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
interface Gauge {
  base: XY
  end: XY
  drag: XY
  vector: XY
  unitsPerPixel: number
  value: number
  key: Dimension
}
const delta = (a: XY, b: XY) => ({ x: b.x - a.x, y: b.y - a.y })
const length = (p: XY) => Math.hypot(p.x, p.y)
const advance = (a: XY, d: XY, k: number) => ({ x: a.x + d.x * k, y: a.y + d.y * k })
const vertical = (key: Dimension) => key === 'height' || key === 'y' || key === 'rise' || key === 'bank'

/** Screen-space dimension tied to the real cross-section. Extend the lever
 * on a short rail so that a thumb still has a 48 px target. */
export function gauge(source: Part, key: Dimension, project: (p: Point) => XY, area: Area): Gauge {
  const p = normalize(source)
  const value = dimensionValue(p, key)
  const m = middle(p),
    track = isTrack(p) && p.kind !== 'green' && p.kind !== 'contour'
  const mid = track ? trackSection(p, 0.5) : undefined
  const pixels = Math.max(
    2,
    length(delta(project(m), project(offset(m, p.yaw, 0, 1)))),
    length(delta(project(m), project(offset(m, p.yaw, 1)))),
  )
  let base = project(p)
  let end: XY
  let scale = 1 / pixels
  let dir = { x: 1, y: 0 }
  if (key === 'length' || key === 'width') {
    if (key === 'length') {
      if (track) end = project(trackSection(p, 1).center)
      else {
        base = project(offset(p, p.yaw, -value / 2))
        end = project(offset(p, p.yaw, value / 2))
      }
    } else {
      base = project(mid?.left ?? offset(p, p.yaw, 0, -value / 2))
      end = project(mid?.right ?? offset(p, p.yaw, 0, value / 2))
    }
    const span = delta(base, end),
      len = length(span)
    if (len > 1) dir = { x: span.x / len, y: span.y / len }
    scale = Math.min(3 / pixels, value / Math.max(1, len)) * (key === 'length' && track ? 1 : 2)
  } else if (key === 'yaw') {
    const a = delta(base, project(offset(p, p.yaw, 1)))
    dir = { x: a.x / (length(a) || 1), y: a.y / (length(a) || 1) }
    end = advance(base, dir, Math.max(68, Math.min(126, pixels * 0.86)))
  } else if (key === 'turn') {
    base = project(m)
    end = track
      ? project(trackSection(p, 1).center)
      : project(offset(p, p.yaw + value / 2, value ? p.width! * 0.5 : 0.4))
    scale = 0.75
  } else {
    const origin =
      key === 'rise'
        ? trackSection(p, 1).center
        : key === 'bank'
          ? mid!.left
          : key === 'height' && p.kind === 'hill'
            ? m
            : p
    const basePt = {
      ...origin,
      y:
        key === 'y'
          ? 0
          : key === 'height' && p.kind !== 'hill'
            ? p.y
            : p.y + (key === 'bank' ? 0.5 * (p.rise ?? 0) : 0),
    }
    base = project(basePt)
    end = project(key === 'height' && p.kind !== 'hill' ? offset(p, 0, 0, 0, value) : origin)
    dir = { x: 0, y: -1 }
    scale = key === 'bank' ? 0.006 : Math.min(0.025, scale)
  }
  let drag = end
  if (vertical(key)) {
    drag = { x: end.x + 26, y: end.y - 37 }
  } else if (key === 'turn') drag = { x: end.x + 29, y: end.y - 22 }
  else if (length(delta(base, end)) < 46) drag = advance(base, dir, 48)
  const edge = (x: number, l: number, r: number) =>
    r - l > 52 ? clamp(x, l + 25, r - 25) : (l + r) / 2
  drag = { x: edge(drag.x, area.left, area.right), y: edge(drag.y, area.top, area.bottom) }
  return { base, end, drag, vector: dir, unitsPerPixel: scale, key, value }
}
export function beamGauge(p: Part, project: (p: Point) => XY, area: Area) {
  const light = projector(p)
  const end = project(light.target),
    start = project(p)
  const diff = delta(start, end)
  const len = length(diff)
  const intended =
    len > 1
      ? advance(start, { x: diff.x / len, y: diff.y / len }, Math.max(len, 51))
      : { x: start.x + 51, y: start.y }
  const pin = (x: number, l: number, r: number) =>
    r - l > 52 ? clamp(x, l + 25, r - 25) : (l + r) * 0.5
  const drag = { x: pin(intended.x, area.left, area.right), y: pin(intended.y, area.top, area.bottom) }
  return { ...light, end, drag }
}

export function dimensionDrag(g: Gauge, start: XY, to: XY, fine = false) {
  const d = delta(start, to)
  if (length(d) < 2) return g.value
  const k = g.key
  const diff =
    k === 'yaw'
      ? normalAngle(
          (Math.atan2(to.y - g.base.y, to.x - g.base.x) -
            Math.atan2(start.y - g.base.y, start.x - g.base.x)) /
            DEG,
        )
      : (d.x * g.vector.x + d.y * g.vector.y) * g.unitsPerPixel
  const step = (k === 'turn' || k === 'yaw' ? 1 : k === 'bank' ? 0.01 : 0.05) * (fine ? 0.1 : 1)
  return +(Math.round((g.value + diff * (fine ? 0.25 : 1)) / step) * step).toFixed(4)
}

/** A plan has a constant metric scale on the grid plane even after a
 * pan or lens offset. Choose graduations from a surveyor's 1/2/5 series. */
function roundDown(value: number) {
  const unit = 10 ** Math.floor(Math.log10(value))
  return unit * (value >= 5 * unit ? 5 : value >= 2 * unit ? 2 : 1)
}
export function planScale(area: Area, metre: number, avoid: readonly XY[] = []) {
  const { left, right, top, bottom } = area
  const w = right - left
  if (w < 280 || bottom - top < 192 || !(metre > 0) || !Number.isFinite(metre)) return
  const limit = Math.min(w * 0.307, 116)
  const metres = roundDown(limit / metre)
  const pixels = metres * metre
  const y = Math.floor(bottom) - 13.5
  const label = metres < 0.999 ? Math.round(metres * 100) + ' cm' : Math.round(metres) + ' m'
  for (const x of [Math.ceil(left) + 18.5, Math.floor(right) - 18.5 - pixels]) {
    if (avoid.some((p) => p.x >= x - 25 && p.x <= x + pixels + 25 && p.y > y - 45 && p.y < y + 29))
      continue
    return { x, y, pixels, label, metres }
  }
}

/** Measure across the part, not along its visual grip extension. Keep
 * marks from bunching up on distant or foreshortened surfaces. */
export function graduations(value: number, span: number) {
  if (!(span > 72) || !Number.isFinite(span) || !(value > 0) || !Number.isFinite(value)) return []
  const step = Math.max(0.05, 1 / roundDown(Math.min(96 / value, span / (value * 7.5))))
  const result = []
  for (let n = 1; n * step < value - 1e-6 && n <= 96; n++) {
    const metres = n * step
    const t = metres / value
    if (t * span < 11 || (1 - t) * span < 15) continue
    const major = step <= 0.5 ? Math.abs(metres - Math.round(metres)) < 0.00001 : n % 5 === 0
    result.push({ metres, t, major })
  }
  return result
}
