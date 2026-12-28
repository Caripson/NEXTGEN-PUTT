import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compile, R, movingWalls, phaseAt } from '../src/course/geometry'
import { DEG, distance, envelope, part, point, type DriveRoute, type Point } from '../src/course/model'
import {
  drivePoint,
  drivePlan,
  localPin,
  routeIssue,
  followRoute,
  driveLine,
} from '../src/course/motion'
import { orbit, maximumDriveArm } from '../src/course/kinematics'
import { moverRadius } from '../src/course/obstacles'
import { readCourse, writeCourse } from '../src/course/format'
import { preset, templates } from '../src/editor/motion'
import { Timing } from '../src/editor/timing'
import { reflect } from '../src/editor/selection'
import { launch, simulate, startBall, step } from '../src/simulation/physics'
import { commit, createRound } from '../src/rules/match'
import { Recorder, sample } from '../src/replay/timeline'
import { clockworkModel } from '../src/render/objects/clockwork'
import { lane } from './helpers'

const delta = (a: number, b: number, tolerance = 1e-6) =>
  assert(Math.abs(a - b) < tolerance, String(a) + ' differs from ' + b)
const same = (a: Point, b: Point, tol?: number) => {
  for (const k of ['x', 'y', 'z'] as const) delta(a[k], b[k], tol)
}
const bumper = { ...part('orbit', 'a', 0, -2.36), speed: 90, phase: 0 }

test('Both travel directions pass every pin, including the seam. Differentiated velocity and reach stay within the physical bounds', () => {
  let count = 0
  for (const shape of templates)
    for (const mirror of [true, false])
      for (const speed of [-240, 85]) {
        const route = preset(shape)
        route.pins[1].hold = 18
        const p = { ...bumper, x: -1.6, y: 0.22, yaw: 37.5, route, mirror, speed }
        const { legs, arm } = drivePlan(route)
        assert.equal(routeIssue(route), undefined)
        assert.equal(maximumDriveArm(p), arm)
        for (const [i, pin] of route.pins.entries()) {
          const { x, z } = localPin(p, drivePoint(p, pin))
          delta(x, pin.x)
          delta(z, pin.z)
          const stops = legs.filter((q) => q.source === i)
          delta(
            stops.reduce((s, q) => s + (q.start - q.arrival) * 100, 0),
            pin.hold ?? 0,
          )
          for (const q of stops) {
            const pos = drivePoint(p, pin)
            const arrival = followRoute(p, q.arrival * 360)
            same(arrival.at, pos)
            const mid = followRoute(p, (q.arrival + q.start) * 180)
            same(mid.at, pos)
            if (pin.hold) same(mid.velocity, point())
            const a = followRoute(p, q.arrival * 360 - 1e-7)
            const b = followRoute(p, q.arrival * 360 + 1e-7)
            same(a.velocity, b.velocity, 2e-6)
          }
        }
        const mirrored = reflect([p])[0]
        for (let i = 0; i < 720; ++i) {
          const phase = -502.335 + i * 1.871
          const { at, velocity } = followRoute(p, phase)
          same(at, followRoute(p, phase + 720).at)
          same(at, orbit(p, phase).a)
          const v = orbit(mirrored, phase)
          delta(v.a.x, 2 * p.x - at.x)
          delta(v.a.z, at.z)
          delta(v.velocity.x, -velocity.x)
          delta(v.velocity.z, velocity.z)
          assert.ok(distance(p, at) + v.radius <= moverRadius(p) + 1e-8)
          assert.ok(Math.hypot(velocity.x, velocity.z) <= arm * Math.abs(speed * DEG) + 1e-8)
          const dt = 1e-6
          const a = followRoute(p, phase - speed * dt).at,
            b = followRoute(p, phase + speed * dt).at
          for (const key of ['x', 'z'] as const)
            delta((b[key] - a[key]) / (dt * 2), velocity[key], 2e-5)
          count++
        }
      }
  assert.equal(count, 11520)
})

test('Draw, add holds and edit the path in one transaction. A lost pointer cancels the last gesture, and locked drives cannot change', () => {
  const c = lane({}, [bumper, { ...bumper, id: 'b', locked: true, z: -5 }])
  const m = new Timing(c)
  const pen = m.motion
  pen.shape('line')
  pen.split()
  assert.equal(pen.index, 1)
  pen.edit({ hold: 12 })
  const pins = pen.points
  m.begin()
  pen.edit({ x: 0.12, z: -0.46 })
  pen.edit({ x: 0.23, z: -0.58 })
  m.finish(true)
  assert.deepEqual(pen.points, pins)
  assert.equal(pen.selected?.hold, 12)
  m.begin()
  pen.move(point(0.2, 0, -2.74))
  pen.move(point(0.3, 0, -2.88))
  m.finish()
  const changed = pen.points
  m.back()
  assert.deepEqual(pen.points, pins)
  m.forward()
  assert.deepEqual(pen.points, changed)
  assert.equal(pen.extend(point(0, 0, -2.05)), true)
  pen.loop()
  assert.ok(pen.route?.loop)
  assert.equal(pen.points.length, 4)
  pen.remove()
  pen.focus(1)
  assert.equal(pen.points.length, 3)
  assert.equal(m.edits.length, 1)
  m.seek(1.075)
  for (const speed of [0, -145, 157]) {
    m.set({ speed })
    m.set({ phase: pen.phaseAt(m.time) })
    same(orbit(m.active, m.phases[0]).a, pen.points[1])
  }
  assert.equal(pen.edit({ hold: 42 }), false)
  assert.equal(pen.issue, 'hold')
  assert.equal(pen.edit({ x: 4.5 }), false)
  assert.equal(pen.issue, 'range')
  const preview = readCourse(writeCourse(envelope([m.preview]))).holes[0]
  assert.deepEqual(preview.parts.at(-2)?.route, m.active.route)
  assert.equal(driveLine(m.active).length, 37)
  assert.equal(c.hole.parts.at(-2)!.route, undefined)
  m.focus(1)
  assert.equal(pen.shape('eight'), false)
  assert.equal(m.edits.length, 1)
  m.reset()
  assert.equal(m.edits.length, 0)
})
test('Import limits protect the drive integrator, including zero duration, extreme travel, too many holds, wrong owner and non-finite offsets', () => {
  const line = preset('line')
  const invalid: DriveRoute[] = [
    { ...line, loop: true },
    {
      loop: false,
      pins: [
        { x: 0, z: 0 },
        { x: 0, z: 0 },
      ],
    },
    {
      loop: true,
      pins: [
        { x: 0, z: 0 },
        { x: 0.5, z: 0.1 },
        { x: 0, z: 0.02 },
      ],
    },
    {
      loop: false,
      pins: [
        { x: -3.6, z: 0 },
        { x: 3, z: 0 },
      ],
    },
    {
      loop: false,
      pins: [
        { x: -1, z: 0, hold: 21 },
        { x: 1, z: 0, hold: 20 },
      ],
    },
    {
      loop: false,
      pins: [
        { x: Infinity, z: 0 },
        { x: 0, z: 1 },
      ],
    },
    { loop: false, pins: Array.from({ length: 13 }, (_, i) => ({ x: i / 10, z: 0 })) },
  ]
  const bad = (kind: 'orbit' | 'bumper', route: DriveRoute) =>
    assert.throws(() =>
      writeCourse(envelope([{ ...lane().hole, parts: [{ ...bumper, kind, route }] }])),
    )
  for (const route of invalid) {
    assert.ok(routeIssue(route))
    bad('orbit', route)
  }
  bad('bumper', line)
})
test('The live Studio drive, stepped collision walls and recorded replay agree for a curved, reversing bumper on a normal shot', () => {
  const route = preset('bend')
  route.pins[1].hold = 14
  const p = { ...bumper, route, speed: -135 }
  const c = compile(readCourse(writeCourse(envelope([lane({}, [p]).hole]))).holes[0])
  const results = new Set<boolean>()
  let target = 0
  for (let tick = 0; tick < 320; tick += 4) {
    const s = simulate(c, startBall(c), { yaw: 0, power: 0.57, tick }, 2026)
    const impact = s.events.some((e) => e.kind === 'bank' && e.material === 'rubber')
    assert.notEqual(s.outcome, 'fault')
    if (impact) target = tick
    results.add(impact)
  }
  assert.deepEqual(results, new Set([true, false]))
  const round = createRound(
    'local',
    [c.hole],
    [{ name: 'Sam', color: '#ffffff', pattern: 'classic' }],
    c,
    48,
  )
  round.tick = target
  const live = commit(round, c, { yaw: 0, power: 0.57, tick: target })!
  const tape = new Recorder(c, round, live, 1)
  const q = c.movers[0]
  while (live.outcome === 'moving') {
    step(c, live)
    tape.append(live)
  }
  const clip = tape.finish(live)
  assert.ok(clip.events.some((e) => e.kind === 'bank' && e.material === 'rubber'))
  const view = clockworkModel(bumper, false)
  const saved = clockworkModel(clip.hole.parts.at(-1)!, true)
  const drives = new Map([[q.id, q]])
  for (let f = 0; f <= clip.length; f += 0.5) {
    const { time } = sample(clip, f)
    const seconds = (target + f) / 120
    const w = movingWalls(q, seconds, R)[0]
    const common = { ...time, reduced: false, detail: 'low' as const }
    view.drive(phaseAt(q, seconds), { ...common, drives })
    saved.drive(time.phases[0], common)
    same(w.a, view.base.position)
    same(w.a, saved.base.position, 3e-6)
  }
})
test('A prescribed crossing transfers momentum to a stationary ball and a hold has zero velocity', () => {
  const p = { ...bumper, phase: 90, route: preset('line'), speed: 180 }
  const c = lane({}, [p])
  const s = launch(c, startBall(c), { power: 0, yaw: 0, tick: 0 }, 52)
  const initial = orbit(p, 90)
  Object.assign(s.ball, { x: initial.a.x + initial.radius + R + 0.001, z: p.z })
  step(c, s)
  assert.ok(s.ball.vx > 1.5)
  assert.equal(s.events[1]?.kind, 'bank')
  p.route.pins[0].hold = 20
  same(orbit({ ...p, route: structuredClone(p.route) }, 10).velocity, point())
})
