import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { R, movingWalls, phaseAt } from '../src/course/geometry'
import { leaves, orbit, pendulum, pendulumSurface } from '../src/course/kinematics'
import { envelope, offset, part, point, type Part, type Point } from '../src/course/model'
import { readCourse, writeCourse } from '../src/course/format'
import { validate } from '../src/course/validate'
import { v3 } from '../src/render/art'
import { clockworkModel } from '../src/render/objects/clockwork'
import { slidingGuard } from '../src/render/objects/obstacles'
import { launch, simulate, startBall, step } from '../src/simulation/physics'
import { windAt } from '../src/simulation/world'
import { lane, original } from './helpers'

const delta = (a: number, b: number) => assert(Math.abs(a - b) < 1e-6, `${a} differs from ${b}`)
function velocity(path: (phase: number) => Point, phase: number, speed: number, v: Point) {
  const a = path(phase - 0.00001 * speed),
    b = path(phase + 0.00001 * speed)
  for (const key of ['x', 'y', 'z'] as const) delta((b[key] - a[key]) / 0.00002, v[key])
}
test('Both independent leaves meet at zero and the clear width is exact half a revolution later', () => {
  const p = part('shutters', 'door', -0.3, 1, 1.1, 47)
  for (const phase of [0, 33, 90, 158, 180, 305]) {
    const [l, r] = leaves(p, phase)
    const gap = Math.hypot(l.a.x - r.a.x, l.a.z - r.a.z) - 2 * l.radius
    if (phase === 0) delta(gap, 0)
    if (phase === 180) delta(gap, p.width!)
    velocity((t) => leaves(p, t)[0].b, phase, p.speed!, l.velocity)
    velocity((t) => leaves(p, t)[1].a, phase, p.speed!, r.velocity)
    delta(l.velocity.x, -r.velocity.x)
    delta(l.velocity.z, -r.velocity.z)
  }
})
test('Rio shutters and slider have a single top surface across each rounded joint', () => {
  function check(p: Part, base: T.Group) {
    base.updateMatrixWorld(true)
    for (const { a, b, height, radius } of movingWalls(p, 0, R)) {
      for (const [end, other] of [
        [a, b],
        [b, a],
      ]) {
        const inward = v3(other).sub(v3(end)).normalize()
        const across = new T.Vector3(-inward.z, 0, inward.x)
        // Sample both sides of the joint, off the cap's radial triangle edges.
        for (const t of [0.6, 0.08, -0.08, -0.96]) {
          const origin = v3(end)
            .addScaledVector(inward, t * radius)
            .addScaledVector(across, 0.13 * radius)
          origin.y += height + 1
          const ray = new T.Raycaster(origin, new T.Vector3(0, -1, 0), 0, 1.00001)
          const hits = ray.intersectObject(base)
          assert.equal(hits.length, 1, `${p.kind} at ${t} radii inside the joint`)
          delta(hits[0].point.y, end.y + height)
        }
      }
    }
  }
  const rio = original('sugarloaf')
  const doors = rio.parts.find((p) => p.kind === 'shutters')!
  for (const detail of ['low', 'high'] as const) {
    const model = clockworkModel(doors, detail === 'high')
    model.drive(phaseAt(doors, 0), {
      seconds: 0,
      tick: 0,
      wind: windAt(rio.conditions, 1, 0),
      daylight: 1,
      detail,
      reduced: false,
    })
    check(doors, model.base)
  }
  const slider = part('slider', 'guard')
  check(slider, slidingGuard(slider))
})
test('Orbit and pendulum velocities include orientation, direction and physical dimensions', () => {
  const o = { ...part('orbit', 'o', 0.72, -2, 0.33, -70), speed: -148, width: 3.64, length: 1.55 }
  const p = { ...part('pendulum', 'p', 0.3, -4, 0.71, 75), speed: 141 }
  for (let phase = 0; phase < 360; phase += 3) {
    velocity((t) => orbit(o, t).a, phase, o.speed, orbit(o, phase).velocity)
    const { velocity: v, centre, axle, radius, arm } = pendulum(p, phase)
    velocity((t) => pendulum(p, t).centre, phase, p.speed, v)
    delta(Math.hypot(centre.x - axle.x, centre.y - axle.y, centre.z - axle.z), arm)
    assert(centre.y - radius > p.y)
    assert(Math.hypot(centre.x - p.x, centre.z - p.z) + radius < p.width! * 0.5)
    const mid = point((centre.x + axle.x) * 0.5, (centre.y + axle.y) * 0.5, (centre.z + axle.z) * 0.5)
    const body = pendulumSurface(p, phase, mid)
    assert(body.distance < 0)
    delta(body.velocity.y, v.y * 0.5)
  }
})
test('A counterweight strikes a rolling ball, swings above it and rejects a high shot with its shaft', () => {
  const p = { ...part('pendulum', 'p', 0, -2), speed: 0 }
  const c = lane({}, [p])
  const down = simulate(c, startBall(c), { power: 0.58, yaw: 0, tick: 0 })
  assert.equal(down.events[1].kind, 'bank')
  assert.equal(down.events[1].material, 'brass')
  assert(down.ball.z > 0)
  const open = lane({}, [{ ...p, phase: 90 }])
  const free = simulate(open, startBall(open), { power: 0.58, yaw: 0, tick: 0 })
  assert(free.ball.z < -4)
  assert(!free.events.some((e) => e.kind === 'bank'))
  const high = launch(c, startBall(c), { power: 1, yaw: 0, tick: 0 }, 47)
  Object.assign(high.ball, { y: 0.91, z: -1.879, ground: false })
  step(c, high)
  assert(high.ball.vz > 3)
  const { centre, radius } = pendulum(p, 0)
  const slice = movingWalls(p, 0, R)[0]
  const edge = offset(slice.a, p.yaw, slice.radius + R)
  delta(Math.hypot(edge.x - centre.x, edge.y - centre.y, edge.z - centre.z), radius + R)
})
for (const kind of ['shutters', 'orbit', 'pendulum'] as const) {
  test(kind + ' has timed, reproducible physical openings after ordinary import', () => {
    const p = { ...part(kind, 'm', 0, -2.36), speed: 90, phase: 0 }
    const course = lane({}, [p])
    assert.deepEqual(validate(course.hole), [])
    const h = readCourse(writeCourse(envelope([course.hole]))).holes[0]
    assert.deepEqual(h, course.hole)
    const start = startBall(course)
    const results = new Set<boolean>()
    for (let tick = 0; tick < 480; tick += 10) {
      const shot = { yaw: 0, power: 0.5, tick }
      const s = simulate(course, start, shot, 2026)
      assert.notEqual(s.outcome, 'fault')
      if (tick % 80 === 0) assert.deepEqual(simulate(course, start, shot, 2026), s)
      results.add(s.events.some((e) => e.kind === 'bank' && Math.abs(e.z - p.z) < 1))
    }
    assert.deepEqual(results, new Set([true, false]))
  })
}
test('A moving door hits a grazing ball with the velocity of the correct leaf', () => {
  const p = { ...part('shutters', 'doors', 0, -2), speed: -173, phase: 90 }
  const c = lane({}, [p])
  const [left, right] = leaves(p, p.phase)
  for (const [wall, sign] of [
    [left, -1],
    [right, 1],
  ] as const) {
    const shot = launch(c, startBall(c), { power: 0, yaw: 0, tick: 0 }, 1)
    Object.assign(shot.ball, { x: wall.a.x - sign * (wall.radius + R + 0.001), z: p.z })
    step(c, shot)
    assert(shot.ball.vx * sign < -0.8)
    assert.equal(shot.events[1].kind, 'bank')
  }
})
