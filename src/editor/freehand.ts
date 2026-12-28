import { blend, clamp, distance, isTrack, point, type Point } from '../course/model'
import { lineDistance2 } from '../course/triangulate'
import { simplifyLine } from './polyline'
import { planPath, routeSections, type PathOptions, type Plan } from './route'

export const MAX_STATIONS = 36
export type Smoothing = 'trace' | 'flow' | 'simple'

/** One uncommitted pen stroke. Long sessions decimate intermediate samples
 * while retaining both ends and keeping the pointer capture's memory bounded. */
export class Freehand {
  readonly path: Point[]
  private spacing = 0.026
  constructor(start: Point) {
    this.path = [start]
  }
  add(q: Point, end = false) {
    const path = this.path
    const d = distance(path.at(-1)!, q)
    if (d < this.spacing) {
      if (end && path.length > 1) path[path.length - 1] = q
      return
    }
    if (path.length >= 512) {
      const simple = simplifyLine(path, this.spacing * 0.6)
      this.spacing *= 1.24
      if (simple.length < 460) path.splice(0, path.length, ...simple)
      else path.splice(0, path.length, ...path.filter((_, i) => !(i % 2)))
    }
    path.push(q)
  }
}

export interface Ink {
  source: readonly Point[]
  smoothing: Smoothing
  error: number
  issue: boolean
  suggestion?: { width: number; radius: number }
}
interface Fit {
  pins: Point[]
  score: number
  issue: boolean
}

/** Equal arclength spacing avoids weighting the fit towards a bend where
 * the hand slowed down, or towards a device that sends coalesced events. */
function resample(raw: readonly Point[]) {
  const at = [0]
  for (let i = 1; i < raw.length; i++) at.push(at[i - 1] + distance(raw[i], raw[i - 1]))
  const length = at.at(-1)!
  const n = clamp(Math.ceil(length / 0.123), 2, 256)
  const path = [raw[0]]
  for (let i = 1, k = 1; i < n; i++) {
    const d = (i / n) * length
    while (k < at.length - 1 && at[k] < d) k++
    const q = blend(raw[k - 1], raw[k], (d - at[k - 1]) / Math.max(1e-8, at[k] - at[k - 1]))
    path.push(q)
  }
  path.push(raw.at(-1)!)
  return { path, step: length / n }
}
function smooth(path: Point[], step: number, reach: number) {
  const n = Math.min(18, Math.max(1, Math.ceil(reach / Math.max(0.05, step))))
  return path.map((p, i) => {
    const count = Math.min(n, i, path.length - 1 - i)
    if (!count) return p
    let x = p.x,
      z = p.z,
      total = 1
    for (let j = 1; j <= count; j++) {
      const w = 1 - j / (count + 1)
      x += (path[i - j].x + path[i + j].x) * w
      z += (path[i - j].z + path[i + j].z) * w
      total += 2 * w
    }
    return point(x / total, p.y, z / total)
  })
}

/** Most fillets cut inside the user's stroke. A second fit shifts each
 * corner out, perpendicular to its neighbours' chord, before measuring the
 * actual curved centreline. The tee and cup never move. */
function widen(nodes: Point[], gain: number, width: number) {
  return nodes.map((p, i) => {
    if (!i || i === nodes.length - 1) return p
    const a = nodes[i - 1],
      b = nodes[i + 1]
    const dx = b.x - a.x,
      dz = b.z - a.z
    const t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / Math.max(1e-8, dx * dx + dz * dz), 0, 1)
    const middle = blend(a, b, t)
    return blend(p, middle, -Math.min(gain, (width * 0.32) / Math.max(0.02, distance(p, middle))))
  })
}
function measure(path: readonly Point[], plan: Plan, degrees = 9) {
  const line: Point[] = []
  for (const p of plan.pieces)
    if (isTrack(p) && p.kind !== 'green') {
      const centres = routeSections(p, degrees)
      if (!line.length) line.push(centres[0].center)
      for (let i = 1; i < centres.length; i++) line.push(centres[i].center)
    }
  // Clip the flat aprons behind the tee and beyond the target.
  line[0] = path[0]
  line[line.length - 1] = path.at(-1)!
  let sum = 0,
    maximum = 0
  const sample = (p: Point, curve: readonly Point[]) => {
    let d = Infinity
    for (let i = 1; i < curve.length; i++) d = Math.min(d, lineDistance2(p, curve[i - 1], curve[i]))
    sum += d
    maximum = Math.max(maximum, d)
  }
  for (const p of path) sample(p, line)
  for (const p of line) sample(p, path)
  return { peak: Math.sqrt(maximum), rms: Math.sqrt(sum / (path.length + line.length)) }
}

function solve(path: Point[], step: number, o: PathOptions, capacity: number, style: Smoothing): Fit {
  const width = o.width
  const price = { trace: 0.006, flow: 0.024, simple: 0.093 }[style] * Math.min(3, width)
  const noise = Math.max(0.107, 0.064 * width)
  const reference = smooth(path, step, noise)
  const run = reference.slice(1).reduce((s, p, i) => s + distance(p, reference[i]), 0)
  const seen = new Set<string>()
  let best: Fit | undefined
  const accept = (nodes: Point[]) => {
    if (nodes.length < 2 || nodes.length > MAX_STATIONS || nodes.length > capacity + 1) return
    const code = nodes.map((q) => Math.round(q.x * 200) + ',' + Math.round(q.z * 200)).join('/')
    if (seen.has(code)) return
    seen.add(code)
    const plan = planPath(nodes, o, capacity, false)
    if (plan.problem) return
    const { peak, rms } = measure(reference, plan)
    const score = rms + 0.248 * peak + price * (nodes.length - 2) + 0.04 * Math.abs(run - plan.length)
    // Do not turn a tight U into a short straight, even if it would pass validation.
    if (peak > Math.max(0.5, width * 0.47 + 0.23) || plan.length < 0.726 * run) return
    if (!best || score < best.score) best = { pins: nodes, score, issue: false }
  }
  for (const span of [noise, 0.263 * width, 0.54 * width]) {
    const curve = span === noise ? reference : smooth(path, step, span)
    for (const factor of [0.46, 0.83, 1.31, 2.1, 3.55, 5.75, 9.3]) {
      const nodes = simplifyLine(curve, noise * factor)
      if (nodes.length < 2 || nodes.length > MAX_STATIONS) continue
      accept(nodes)
      if (nodes.length > 2) accept(widen(nodes, 0.334, width))
    }
  }
  if (best) return best
  let gap = noise * 1.74,
    fallback = simplifyLine(reference, gap)
  while (fallback.length > MAX_STATIONS) fallback = simplifyLine(reference, (gap *= 1.45))
  if (fallback.length < 2) fallback = [path[0], path.at(-1)!]
  return { pins: fallback, score: Infinity, issue: true }
}

export function fitStroke(
  raw: readonly Point[],
  options: PathOptions,
  capacity: number,
  smoothing: Smoothing = 'flow',
) {
  if (raw.length < 2) throw new RangeError('stroke')
  const { path, step } = resample(raw)
  const fit = solve(path, step, options, capacity, smoothing)
  const ink: Ink = {
    source: raw.length > 512 ? path : raw.slice(),
    smoothing,
    // Compare the accepted centreline to the pen samples shown in the overlay,
    // including sharp corners that fell between the search samples.
    error: fit.issue
      ? 0
      : measure(raw.length > 512 ? path : raw, planPath(fit.pins, options, capacity, false), 2).peak,
    issue: fit.issue,
  }
  if (fit.issue) {
    // Try the same width first. A player can accept a tighter radius
    // independently of narrowing the lane. Keep any choice explicit.
    const widths = [
      options.width,
      Math.floor(options.width * 8) / 10,
      Math.floor(options.width * 6) / 10,
      0.8,
    ]
    for (const width of new Set(widths)) {
      if (width < 0.8) continue
      const radii = [options.radius, Math.floor(width * 7) / 10, 0]
      for (const radius of new Set(radii)) {
        if (radius > options.radius || (radius === options.radius && width === options.width)) continue
        if (!solve(path, step, { ...options, width, radius }, capacity, smoothing).issue) {
          ink.suggestion = { width, radius }
          break
        }
      }
      if (ink.suggestion) break
    }
  }
  return { pins: fit.pins, active: fit.pins.length - 1, ink }
}
