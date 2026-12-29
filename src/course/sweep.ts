/** NEXTGEN PUTT · Areas swept by live obstacles over one complete cycle.
 * The physics clock restarts on every turn. A resting place must therefore
 * be playable at every phase, including when another golfer takes over.
 * Never use these envelopes as colliders during a stroke. */
import { R, movingMargin, movingNear, type Course } from './geometry'
import { DEG, clamp, type Part, type Point } from './model'
import { drivePlan, drivePoint, spline } from './motion'
import { leaves, orbit, orbitRadius, pendulumFrame } from './kinematics'
import { gateRadius, rotorRadius, sliderRadius, isRotating } from './obstacles'

type Test = (ball: Point, buffer: number) => boolean
const paths = new WeakMap<Course, Test[]>()

/** Bound the distance between each curve and its chords by 2 mm. This
 * preserves the open centre of an orbit, including a hand-drawn one. */
function orbitTest(p: Part): Test {
  const tolerance = 0.002
  const path: Point[] = []
  if (p.route) {
    for (const leg of drivePlan(p.route).legs) {
      const { a, b, c, d } = leg
      if (!path.length) path.push(drivePoint(p, a))
      // Max second derivative of this cubic, times squared interval / 8.
      const bend =
        6 *
        Math.max(
          Math.hypot(a.x - 2 * b.x + c.x, a.z - 2 * b.z + c.z),
          Math.hypot(b.x - 2 * c.x + d.x, b.z - 2 * c.z + d.z),
        )
      const n = Math.max(1, Math.ceil(Math.sqrt(bend / (8 * tolerance))))
      for (let j = 1; j <= n; j++) path.push(drivePoint(p, spline(leg, j / n)))
    }
  } else {
    const n = Math.ceil(Math.PI * Math.sqrt(Math.max(p.width!, p.length!) / (4 * tolerance)))
    for (let i = 0; i <= n; i++) path.push(orbit(p, (i * 360) / n).a)
  }
  const radius = orbitRadius(p) + tolerance
  const edges = path.slice(1).map((b, i) => {
    const a = path[i],
      x = b.x - a.x,
      z = b.z - a.z
    return { a, x, z, inv: 1 / (x * x + z * z || 1) }
  })
  return (b, pad) => {
    const limit = (radius + pad) ** 2
    for (const { a, x, z, inv } of edges) {
      const dx = b.x - a.x,
        dz = b.z - a.z
      const u = clamp((dx * x + dz * z) * inv, 0, 1)
      if ((dx - u * x) ** 2 + (dz - u * z) ** 2 < limit) return true
    }
    return false
  }
}
function volume(p: Part): Test {
  const c = Math.cos(p.yaw * DEG),
    s = Math.sin(p.yaw * DEG)
  if (isRotating(p.kind)) {
    const radius = p.length! / 2 + rotorRadius
    return (b, pad) => (b.x - p.x) ** 2 + (b.z - p.z) ** 2 < (radius + pad) ** 2
  }
  if (p.kind === 'orbit') return orbitTest(p)
  if (p.kind === 'pendulum') {
    const { arm, arc, radius, rod } = pendulumFrame(p)
    return (b, pad) => {
      const x = (b.x - p.x) * c + (b.z - p.z) * s
      const z = -(b.x - p.x) * s + (b.z - p.z) * c
      const y = p.y + p.height! - b.y
      const angle = clamp(Math.atan2(x, y), -arc, arc)
      const dx = Math.sin(angle),
        dy = Math.cos(angle)
      const u = clamp(x * dx + y * dy, 0, arm)
      return (
        z * z + (x - arm * dx) ** 2 + (y - arm * dy) ** 2 < (radius + pad) ** 2 ||
        z * z + (x - u * dx) ** 2 + (y - u * dy) ** 2 < (rod + pad) ** 2
      )
    }
  }
  const radius =
    p.kind === 'gate' ? gateRadius : p.kind === 'shutters' ? leaves(p, 0)[0].radius : sliderRadius
  const reach = p.kind === 'shutters' ? p.width! / 2 + p.length! - radius : (p.width! + p.length!) / 2
  return (b, pad) => {
    // The windmill rotates vertically. Only the horizontal slice at
    // this ball height can make contact with a grounded ball.
    let half = reach
    if (p.kind === 'gate') {
      const length = p.height! - 0.02
      const projection = (p.y + p.height! - b.y) / (length + R)
      if (Math.abs(projection) > 1) return false
      half = length * Math.sqrt(1 - projection * projection)
    }
    const x = Math.abs((b.x - p.x) * c + (b.z - p.z) * s)
    const z = -(b.x - p.x) * s + (b.z - p.z) * c
    return Math.max(0, x - half) ** 2 + z * z < (radius + pad) ** 2
  }
}
const slack = 0.13
function build(p: Part, radius: number): Test {
  const test = volume(p),
    reach = radius + slack
  const top = p.y + p.height! * (p.kind === 'gate' ? 2 : 1)
  return (b, pad) =>
    b.y + R >= p.y - 0.001 &&
    b.y - R <= top &&
    Math.abs(b.x - p.x) < reach + pad &&
    Math.abs(b.z - p.z) < reach + pad &&
    test(b, pad)
}
const stationary: Test = () => false
export function inSweep(c: Course, b: Point, clearance = 0) {
  if (!c.movers.length) return false
  let tests = paths.get(c)
  if (!tests) {
    tests = c.reaches.map(({ part, radius }) => (part.speed ? build(part, radius) : stationary))
    paths.set(c, tests)
  }
  const pad = R + clearance
  const bodies = pad + slack <= movingMargin ? movingNear(c, b) : c.reaches
  for (const body of bodies) if (tests[body.index](b, pad)) return true
  return false
}
