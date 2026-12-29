import assert from 'node:assert/strict'
import { test } from 'node:test'
import { R, movingNear, movingWalls, nearestOnWall, type Course } from '../src/course/geometry'
import { inSweep } from '../src/course/sweep'
import { part, point, distance, type Point } from '../src/course/model'
import { phaseAt } from '../src/course/geometry'
import { pendulumSurface } from '../src/course/kinematics'
import { nextLie, step, simulate, startBall, atRest } from '../src/simulation/physics'
import { DT } from '../src/simulation/world'
import { acceptTurn, active, commit, createRound, resumeStroke, settle } from '../src/rules/match'
import { participant } from '../src/rules/setup'
import { recoverWaitingBalls } from '../src/rules/relief'
import { Recorder, sample } from '../src/replay/timeline'
import { lane, original } from './helpers'

const moving = (kind: 'rotor' | 'turnstile', speed = 94) =>
  lane({}, [{ ...part(kind, 'm', 0, -2), length: 1.55, height: 0.37, phase: 0, speed }])
function hit(c: Course, b: Point, time: number) {
  return c.movers.some((p) => {
    if (p.kind === 'pendulum') return pendulumSurface(p, phaseAt(p, time), b).distance < R
    return movingWalls(p, time, b.y).some((w) => {
      const q = nearestOnWall(w, b.x, b.z)
      return q.y + w.height >= b.y - R && q.y <= b.y + R + 0.001 && distance(q, b) < w.radius + R
    })
  })
}
for (const kind of ['rotor', 'turnstile'] as const) {
  test(
    kind + ': two players can hand off and reload before playing back out, without a free impulse',
    () => {
      const c = moving(kind)
      const r = createRound(
        'local',
        [c.hole],
        [participant(0, 'Alva'), participant(1, 'Johan')],
        c,
        312,
      )
      const shot = { yaw: 0, power: 0.18, tick: 0 }
      const s = commit(r, c, shot)!
      const record = new Recorder(c, r, s, 1)
      for (let i = 0; i < 78; i++) {
        step(c, s)
        record.append(s)
      }
      const retry = resumeStroke(structuredClone(r), c)!
      while (s.outcome === 'moving') {
        step(c, s)
        record.append(s)
      }
      while (retry.outcome === 'moving') step(c, retry)
      assert.equal(s.outcome, 'stopped')
      assert.ok(inSweep(c, s.ball))
      assert.ok(Array.from({ length: 460 }, (_, i) => hit(c, s.ball, i * DT)).some(Boolean))
      assert.deepEqual(nextLie(s), nextLie(retry))
      const clip = record.finish(s)
      assert.ok(distance(sample(clip, s.age).ball, s.ball) < 0.00001)
      assert.ok(settle(r, s, 1))
      assert.ok(!settle(r, s, 1))
      const saved = JSON.parse(JSON.stringify(r)) as typeof r
      assert.equal(saved.stage, 'handoff')
      const putt = saved.seats[0]
      assert.equal(putt.strokes, 1)
      assert.equal(putt.done, false)
      assert.equal(putt.ball.vz, 0)
      assert.equal(putt.ball.x, 0)
      assert.ok(putt.ball.z > s.ball.z && putt.ball.z < -0.96)
      assert.ok(!inSweep(c, putt.ball))
      assert.deepEqual(putt.ball, nextLie(s))
      assert.equal(saved.tick, 0)
      for (let i = 0; i < 940; i++) assert.equal(hit(c, putt.ball, i * DT), false)
      acceptTurn(saved)
      const other = commit(saved, c, shot)!
      while (other.outcome === 'moving') step(c, other)
      settle(saved, other, 2)
      assert.equal(saved.turn, 0)
      assert.equal(saved.stage, 'handoff')
      assert.deepEqual(active(saved).ball, saved.seats[1].ball)
      assert.equal(recoverWaitingBalls(saved, c), false)
      acceptTurn(saved)
      for (const tick of [0, 11, 45, 79, 119, 12409]) {
        const next = simulate(c, active(saved).ball, { yaw: 180, power: 0.08, tick }, 1)
        assert.ok(next.ball.z > putt.ball.z + 0.2)
        assert.equal(
          next.events.some((e) => e.kind === 'bank'),
          false,
        )
        assert.equal(next.relief, undefined)
      }
    },
  )
}
test('A rotating blade still transfers momentum during the stroke. Clear lies stay exactly where they stopped.', () => {
  const c = moving('rotor', -94)
  const s = simulate(c, startBall(c), { yaw: 0, power: 0.42, tick: 0 }, 42)
  assert.ok(s.events.some((e) => e.kind === 'bank' && e.material === 'rubber'))
  const slow = simulate(c, startBall(c), { yaw: 0, power: 0.12, tick: 0 }, 42)
  assert.equal(nextLie(slow), slow.ball)
  const still = moving('rotor', 0)
  assert.ok(!inSweep(still, point(0.25, R, -2)))
  assert.ok(!inSweep(c, point(0, 1.3, -2)))
  assert.ok(!inSweep(c, point(0, -1, -2)))
})
test('Legacy saved turns receive one free drop without touching score, rotation, weather or another deck', () => {
  const c = moving('rotor')
  const r = createRound('local', [c.hole], [participant(0, 'Alva'), participant(1, 'Johan')], c, 312)
  r.seats[0].ball = atRest(point(0, R, -1.23), [0, 1, 0, 0])
  r.seats[1].ball = atRest(point(0, 2 + R, -2))
  for (const s of r.seats) s.strokes = 3
  r.stage = 'handoff'
  const before = structuredClone(r)
  assert.ok(recoverWaitingBalls(r, c))
  assert.equal(recoverWaitingBalls(r, c), false)
  assert.ok(!inSweep(c, r.seats[0].ball))
  assert.ok(distance(r.seats[0].ball, before.seats[0].ball) < 0.25)
  assert.deepEqual(r.seats[0].ball.q, before.seats[0].ball.q)
  before.seats[0].ball = r.seats[0].ball
  assert.deepEqual(before, r)
})
test('The complete cycle covers every actual contact, leaves a clear island in an orbit and respects heights', () => {
  const orbit = { ...part('orbit', 'm', 0, -2), width: 2.6, length: 1.75, speed: 83, height: 0.27 }
  const route = original('neon-cascade').parts.find((p) => p.kind === 'orbit')!
  for (const raw of [
    orbit,
    route,
    part('slider', 's'),
    part('shutters', 'd'),
    part('gate', 'g'),
    part('pendulum', 'f'),
    part('rotor', 'm'),
    part('turnstile', 'm'),
  ]) {
    const c = lane({}, [{ ...raw, x: 0, z: -2, y: 0, yaw: 27, speed: -67 }])
    const p = c.movers[0]
    if (raw === orbit) assert.ok(!inSweep(c, point(0, R, -2)))
    let covered = 0
    for (let phase = 0; phase < 360; phase += 3) {
      const seconds = phase / 67
      for (const y of [R, 0.275, 1]) {
        for (const w of movingWalls(p, seconds, y)) {
          for (const node of [w.a, w.b]) {
            const q = point(node.x, y, node.z)
            if (!hit(c, q, seconds)) continue
            covered++
            assert.ok(inSweep(c, q), p.kind + ' ' + phase + ' ' + y)
          }
        }
      }
    }
    assert.ok(covered > 0, p.kind)
  }
})

test('A ball on top of a bridge can stop directly above a live rotor', () => {
  const c = lane({ y: 1.55 }, [
    { ...part('rotor', 'm', 0, -1.2), length: 1.55, height: 0.37, phase: 0, speed: 94 },
  ])
  const from = atRest(point(0, 1.55 + R, 0))
  const s = simulate(c, from, { yaw: 0, power: 0.18, tick: 0 }, 312)
  assert.equal(s.outcome, 'stopped')
  assert.ok(distance(s.ball, c.movers[0]) < 0.015)
  assert.ok(!s.relief && nextLie(s) === s.ball)
})
test('Sweep over slow and fast strikes with both spin directions leaves no playable ball in the rotating arms', () => {
  for (const kind of ['rotor', 'turnstile'] as const)
    for (const speed of [94, -94]) {
      const c = moving(kind, speed)
      let drops = 0
      for (let tick = 0; tick < 200; tick += 4)
        for (let k = 18; k < 32; k++) {
          const s = simulate(c, startBall(c), { power: k / 100, tick, yaw: 0 }, 120)
          if (s.outcome !== 'stopped') continue
          const lie = nextLie(s)
          assert.ok(distance(lie, c.movers[0]) >= 1.55 / 2 + 0.078 + R)
          if (s.relief) drops++
        }
      assert.ok(drops > 15)
    }
})

test('A dense custom lane keeps identical collisions, events and free drops when distant movers are culled', () => {
  const tools = [
    'turnstile',
    'slider',
    'rotor',
    'pendulum',
    'orbit',
    'shutters',
    'gate',
    'rotor',
  ] as const
  const course = lane(
    {},
    tools.map((kind, i) => ({
      ...part(kind, 'm' + i, i % 2 ? 0.18 : 0, -2 - i * 3.75),
      speed: i === 7 ? 0 : i % 2 ? -74 : 94,
    })),
  )
  assert.ok(course.movingGrid)
  const scan = { ...course }
  delete scan.movingGrid
  let candidates = 0,
    samples = 0
  for (let z = 1; z >= -34; z -= 0.25)
    for (const x of [-1.5, -0.4, 0, 0.7, 1.5]) {
      const p = point(x, R, z)
      candidates += movingNear(course, p).length
      samples++
      for (const clearance of [0, 0.003, R, 0.32])
        assert.equal(inSweep(course, p, clearance), inSweep(scan, p, clearance))
    }
  assert.ok(candidates < (samples * course.movers.length) / 3, 'expected mostly local candidates')
  for (const [i, p] of course.movers.entries()) {
    const b = atRest(point(0, R, p.z + 1.86))
    for (const tick of [0, 63, 347])
      for (const power of [0.18, 0.52, 0.935]) {
        const shot = { power, tick, yaw: i % 2 === 0 ? -6 : 8 }
        const exact = simulate(scan, b, shot, 77)
        assert.deepEqual(simulate(course, b, shot, 77), exact, p.kind + ' at ' + tick)
      }
  }
})
