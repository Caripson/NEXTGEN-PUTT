import {
  DEG,
  normalAngle,
  offset,
  point,
  type DrivePin,
  type DriveRoute,
  type Part,
  type Point,
} from './model'

export const MAX_PINS = 12
export const PIN_LIMIT = 4
export const MAX_TRAVEL = 12
export const MAX_HOLD = 40
export const MIN_INTERVAL = 0.06
const TAU = Math.PI * 2
const dist = (a: DrivePin, b: DrivePin) => Math.hypot(a.x - b.x, a.z - b.z)
const norm = (p: DrivePin) => Math.hypot(p.x, p.z)
const direction = (a: DrivePin, b: DrivePin) => {
  const d = dist(a, b)
  return { x: (b.x - a.x) / d, z: (b.z - a.z) / d }
}
const add = (a: DrivePin, v: DrivePin, k: number) => ({ x: a.x + v.x * k, z: a.z + v.z * k })
const next = (route: DriveRoute, i: number) => route.pins[(i + 1) % route.pins.length]
export function routeIssue(r: DriveRoute) {
  const { pins, loop } = r
  if (pins.length < (loop ? 3 : 2) || pins.length > MAX_PINS) return 'count'
  let holds = 0,
    distance = 0
  for (const [i, p] of pins.entries()) {
    if (!Number.isFinite(p.x + p.z) || Math.max(Math.abs(p.x), Math.abs(p.z)) > PIN_LIMIT)
      return 'range'
    const hold = p.hold ?? 0
    if (!Number.isFinite(hold) || hold < 0 || hold > MAX_HOLD) return 'hold'
    holds += hold
    if (!loop && i === pins.length - 1) break
    const length = dist(p, next(r, i))
    if (length < MIN_INTERVAL - 1e-8) return 'short'
    distance += length
  }
  if (holds > MAX_HOLD + 1e-8) return 'hold'
  if (distance * (loop ? 1 : 2) > MAX_TRAVEL + 1e-8) return 'long'
}
export function localPin(p: Part, hit: Point): DrivePin {
  const s = Math.sin(p.yaw * DEG),
    c = Math.cos(p.yaw * DEG)
  const dx = hit.x - p.x,
    dz = hit.z - p.z
  const cm = (n: number) => Math.round(n * 100) / 100
  return { x: cm((p.mirror ? -1 : 1) * (dx * c + dz * s)), z: cm(dz * c - dx * s) }
}
export const drivePoint = (p: Part, pin: DrivePin) =>
  offset(p, p.yaw, -pin.z, p.mirror ? -pin.x : pin.x)

type Leg = {
  source: number
  a: DrivePin
  b: DrivePin
  c: DrivePin
  d: DrivePin
  arrival: number
  start: number
  end: number
}
export function spline(e: Leg, u: number) {
  const v = 1 - u
  const a = v * v * v,
    b = 3 * u * v * v,
    c = 3 * u * u * v,
    d = u * u * u
  return {
    x: a * e.a.x + b * e.b.x + c * e.c.x + d * e.d.x,
    z: a * e.a.z + b * e.b.z + c * e.c.z + d * e.d.z,
  }
}
function derivative(e: Leg, u: number) {
  const v = 1 - u
  const a = v * v,
    b = 2 * v * u,
    c = u * u
  return {
    x: 3 * (a * (e.b.x - e.a.x) + b * (e.c.x - e.b.x) + c * (e.d.x - e.c.x)),
    z: 3 * (a * (e.b.z - e.a.z) + b * (e.c.z - e.b.z) + c * (e.d.z - e.c.z)),
  }
}

/** Chord time gives the same rate on each leg. Average the neighbouring
 * unit chords to curve through the pins. Stop at reversing ends and held
 * pins. Both the position and the physical velocity then join continuously,
 * even at frame zero when a negative drive plays the route in reverse. */
function compileRoute(r: DriveRoute) {
  const issue = routeIssue(r)
  if (issue) throw new RangeError(issue)
  const order = r.pins.map((_, i) => i)
  if (!r.loop) order.push(...order.slice(1, -1).reverse())
  const n = order.length
  const pins = order.map((i) => r.pins[i])
  const chords = pins.map((p, i) => dist(p, pins[(i + 1) % n]))
  const total = chords.reduce((s, c) => s + c, 0)
  const hold = r.pins.reduce((s, c) => s + (c.hold ?? 0), 0) / 100
  const tangents = pins.map((q, i) => {
    const a = direction(pins[(i + n - 1) % n], q),
      b = direction(q, pins[(i + 1) % n])
    return q.hold ? { x: 0, z: 0 } : { x: (a.x + b.x) * 0.5, z: (a.z + b.z) * 0.5 }
  })
  let elapsed = 0,
    reach = 0,
    arm = 0
  const legs: Leg[] = []
  for (let i = 0; i < n; ++i) {
    const j = (i + 1) % n,
      source = order[i]
    const a = pins[i],
      d = pins[j]
    const b = add(a, tangents[i], chords[i] / 3),
      c = add(d, tangents[j], -chords[i] / 3)
    const once = r.loop || source === 0 || source === r.pins.length - 1
    const start = elapsed + (a.hold ?? 0) / (once ? 100 : 200)
    const end = i === n - 1 ? 1 : start + ((1 - hold) * chords[i]) / total
    legs.push({ source, a, b, c, d, arrival: elapsed, start, end })
    elapsed = end
    // Bézier curves lie in their control hulls. The same applies to the
    // three control vectors of the derivative, scaled here per radian.
    reach = Math.max(reach, norm(a), norm(b), norm(c))
    arm = Math.max(arm, (3 * Math.max(dist(a, b), dist(b, c), dist(c, d))) / (TAU * (end - start)))
  }
  return { legs, reach, arm, total, hold }
}
// Edits replace the route object. Workers compile their own copy once.
const cache = new WeakMap<DriveRoute, ReturnType<typeof compileRoute>>()
export function drivePlan(r: DriveRoute) {
  let plan = cache.get(r)
  if (!plan) {
    plan = compileRoute(r)
    cache.set(r, plan)
  }
  return plan
}
export function driveLine(p: Part) {
  const route = p.route!
  const { legs } = drivePlan(route)
  const points: Point[] = []
  const count = route.pins.length - (route.loop ? 0 : 1)
  for (const leg of legs.slice(0, count)) {
    for (let n = 0; n < 12; n++) points.push(drivePoint(p, spline(leg, n / 12)))
  }
  points.push(drivePoint(p, legs[count - 1].d))
  return points
}
export function followRoute(p: Part, phase: number) {
  const { legs } = drivePlan(p.route!)
  const t = phase / 360 - Math.floor(phase / 360)
  const leg = legs.find((e) => e.end > t) ?? legs[0]
  if (t <= leg.start) return { at: drivePoint(p, leg.a), velocity: point() }
  const dt = leg.end - leg.start
  const u = (t - leg.start) / dt
  const v = derivative(leg, u)
  const rate = (p.speed ?? 0) / (360 * dt)
  const velocity = offset(point(), p.yaw, -v.z * rate, (p.mirror ? -1 : 1) * v.x * rate)
  return { at: drivePoint(p, spline(leg, u)), velocity }
}

/** A short turning interval spans a pause or the reversing end of a
 * shuttle. Directions come from the same spline as the position. Stateless
 * evaluation makes a scrub backwards or a jump in a replay reproducible. */
export function routeYaw(route: DriveRoute, phase: number) {
  const { legs } = drivePlan(route)
  const t = phase / 360 - Math.floor(phase / 360)
  const i = Math.max(
    0,
    legs.findIndex((e) => e.end > t),
  )
  const e = legs[i]
  const window = (leg: Leg) => Math.min(0.041, (leg.end - leg.start) * 0.225)
  const yaw = (leg: Leg, time: number) => {
    const v = derivative(leg, (time - leg.start) / (leg.end - leg.start))
    return Math.atan2(v.x, -v.z) / DEG
  }
  if (t >= e.start + window(e) && t <= e.end - window(e)) return yaw(e, t)
  const j = t < e.start + window(e) ? i : (i + 1) % legs.length
  const to = legs[j],
    from = legs[(j + legs.length - 1) % legs.length]
  const start = from.end - window(from),
    end = to.start + window(to)
  const a = yaw(from, start),
    b = yaw(to, end)
  const span = window(from) + (to.start - to.arrival) + window(to)
  const k = (t - to.arrival + window(from) + (j === 0 && i !== j ? -1 : 0)) / span
  const delta = normalAngle(b - a)
  // Always make a hairpin turn to the same side in local coordinates.
  return a + (Math.abs(delta) > 179.99 ? 180 : delta) * k * k * (3 - 2 * k)
}
