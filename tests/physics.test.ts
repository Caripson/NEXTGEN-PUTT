import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DECK, R, WATER, compile, floorAt, planeY } from '../src/course/geometry'
import { direction, part, point, surfaces } from '../src/course/model'
import {
  MAX_SPEED,
  StepClock,
  launch,
  materials,
  simulate,
  startBall,
  step,
  type Shot,
} from '../src/simulation/physics'
import { windAt } from '../src/simulation/world'
import { lane, original } from './helpers'
const krabi = compile(original('krabi'))
const direct = { yaw: -1.3, power: 0.8, tick: 120 }
const drive = (power: number, yaw = 0): Shot => ({ power, yaw, tick: 120 })

test('the first frame for a new player starts at tick zero even after a slow 4× frame', () => {
  const clock = new StepClock()
  let ticks = 0
  const advance = () => {
    ticks++
    if (ticks === 12) return false
  }
  assert.equal(clock.advance(4 * 0.2 + 1 / 240, advance), 0)
  assert.equal(ticks, 12)
  assert.equal(clock.advance(1 / 240, advance), 0.5)
  assert.equal(ticks, 12)
  assert.equal(clock.advance(1 / 240, advance), 0)
  assert.equal(ticks, 13)
})

test('Last Light jump, landing and one final cup event', () => {
  const s = simulate(krabi, startBall(krabi), direct)
  assert.equal(s.outcome, 'sunk')
  assert.ok(s.events.some((e) => e.kind === 'land' && e.z < -9))
  for (let i = 0; i < 50; i++) step(krabi, s)
  assert.equal(s.events.filter((e) => e.kind === 'cup').length, 1)
  assert.ok(s.ball.y < krabi.cup.y)
})
test('Last Light safe pier route reaches the cup without a jump', () => {
  const first = simulate(krabi, startBall(krabi), drive(0.87, 12))
  assert.equal(first.outcome, 'stopped')
  assert.ok(first.events.filter((e) => e.kind === 'bank').length >= 2)
  assert.ok(!first.events.some((e) => e.kind === 'land'))
  const next = simulate(krabi, first.ball, drive(0.27, direction(first.ball, krabi.cup)))
  assert.equal(next.outcome, 'sunk')
})
test('Missed jump drops into water, no spontaneous launch across the ramp seam', () => {
  const s = simulate(krabi, startBall(krabi), drive(0.65), 1, (state) => {
    if (state.ball.z > -6.099) assert.ok(state.ball.ground)
  })
  assert.equal(s.outcome, 'water')
})
test('Five predictable stopping distances within 3 cm of rolling model', () => {
  const lengths = new Set()
  for (const surface of surfaces) {
    const c = lane({ surface })
    const s = simulate(c, startBall(c), drive(0.45))
    const expected = (0.45 * MAX_SPEED) ** 2 / (2 * materials[surface].roll)
    assert.equal(s.outcome, 'stopped')
    assert.ok(Math.abs(-s.ball.z - expected) < 0.03)
    lengths.add(Math.round(-s.ball.z * 10))
  }
  assert.equal(lengths.size, 5)
})
test('Thin rail rejects a full speed impact and keeps the predicted reflection angle', () => {
  const c = lane({}, [{ ...part('rail', 'thin', 0.66, -1), width: 0.015, length: 3, trim: 'brass' }])
  const s = launch(c, startBall(c), drive(1, 45), 1)
  while (s.events.length === 1 && s.outcome === 'moving') step(c, s)
  assert.equal(s.events[1].kind, 'bank')
  assert.ok(s.ball.x < 0.66 && s.ball.vx < 0)
  assert.ok(Math.abs(s.ball.vx / s.ball.vz - 0.88 / 0.94) < 0.01)
})
test('Upper deck and lower lane coexist', () => {
  const c = lane({}, [{ ...part('bridge', 'upper', -3, -3, 1.4, 90), length: 6 }])
  const top = floorAt(c, 0, -3)!
  assert.equal(planeY(top, 0, -3), 1.4)
  assert.equal(floorAt(c, 0, -3, R)?.owner.id, 'mat')
  const s = simulate(c, startBall(c), drive(0.34))
  assert.ok(s.ball.z < -4 && s.ball.y === R)
  c.tee = part('tee', 'second', -2, -3, 1.4, 90)
  const upper = simulate(c, startBall(c), drive(0.26, 90))
  assert.ok(upper.ball.x > 0 && upper.ball.y > 1)
})
test('A low bridge cup only counts a ball that actually enters from above', () => {
  const y = DECK + 2 * R + 0.01
  const { hole } = lane({}, [{ ...part('bridge', 'upper', -3, -3, y, 90), length: 6, surface: 'felt' }])
  Object.assign(hole.parts[2], { y, z: -3 })
  const c = compile(hole)
  const under = simulate(c, startBall(c), drive(0.34))
  assert.equal(under.outcome, 'stopped')
  assert.ok(under.ball.z < -4 && under.ball.y === R)
  assert.ok(!under.events.some((e) => e.kind === 'lip' || e.kind === 'cup'))
  c.tee = part('tee', 'second', -2, -3, y, 90)
  const above = simulate(c, startBall(c), drive(0.255, 90))
  assert.equal(above.outcome, 'sunk')
  assert.equal(above.events.filter((e) => e.kind === 'cup').length, 1)
  assert.ok(above.ball.y - R >= y - DECK)
})
test('A cup cut into a low green stays dry below the waterline, the open edge does not', () => {
  const { hole } = lane({ walls: 0 })
  for (const p of hole.parts) p.y = WATER + 0.065
  hole.parts[2].z = -4
  const c = compile(hole)
  const sink = simulate(c, startBall(c), drive(0.35))
  assert.equal(sink.outcome, 'sunk')
  assert.equal(sink.events.filter((e) => e.kind === 'cup').length, 1)
  assert.ok(!sink.events.some((e) => e.kind === 'splash'))
  const hard = simulate(c, startBall(c), drive(0.77))
  assert.ok(hard.ball.z < -4.5 && hard.outcome === 'stopped')
  assert.equal(simulate(c, startBall(c), drive(0.6, 90)).outcome, 'water')
})
test('Slow entry, lip contact and high-speed overrun', () => {
  const c = lane()
  c.cup = part('cup', 'cup', 0, -4)
  const slow = simulate(c, startBall(c), drive(0.35))
  assert.equal(slow.outcome, 'sunk')
  const fast = simulate(c, startBall(c), drive(0.77))
  assert.notEqual(fast.outcome, 'sunk')
  assert.ok(fast.ball.z < -4.5)
  assert.ok(fast.events.some((e) => e.kind === 'lip'))
  const edge = simulate(c, startBall(c), drive(0.38, 1.87))
  assert.ok(edge.events.some((e) => e.kind === 'lip'))
  const miss = simulate(c, startBall(c), drive(0.4, 2.4))
  assert.ok(!miss.events.some((e) => e.kind === 'lip' || e.kind === 'cup'))
})
test('Wind is seeded, shelter removes lateral drift, resting balls stay put', () => {
  const c = lane()
  const env = c.hole.conditions
  env.wind = 10
  env.bearing = 90
  assert.deepEqual(windAt(env, 42, 10), windAt(env, 42, 10))
  assert.notDeepEqual(windAt(env, 42, 10), windAt(env, 43, 10))
  const s = simulate(c, startBall(c), drive(0.4))
  assert.ok(s.ball.x > 0.3)
  c.hole.parts[1].shelter = 1
  const covered = compile(c.hole)
  assert.equal(simulate(covered, startBall(covered), drive(0.4)).ball.x, 0)
  const stationary = simulate(c, startBall(c), drive(0))
  assert.deepEqual(point(stationary.ball.x, stationary.ball.y, stationary.ball.z), point(0, R, 0))
})
test('30, 60 and 120 fps give identical state and event timestamps', () => {
  for (const command of [direct, drive(0.66), drive(0.87, 12)]) {
    const reference = simulate(krabi, startBall(krabi), command, 1)
    for (const fps of [30, 60, 120]) {
      const clock = new StepClock()
      const s = launch(krabi, startBall(krabi), command, 1)
      while (s.outcome === 'moving') clock.advance(1 / fps, () => step(krabi, s))
      assert.deepEqual(s, reference)
    }
  }
})
test('A grazing ball can circle the lip, then drop once. A slightly faster one lips out.', () => {
  const c = lane()
  c.cup = part('cup', 'centre', 0, -4)
  let swept = 0,
    last: number | undefined
  const rim = simulate(c, startBall(c), drive(0.446, 1.061), 1, ({ ball: b }) => {
    if (Math.hypot(b.x, b.z + 4) > 0.164 || b.y < -0.008) return
    const a = Math.atan2(b.x, b.z + 4)
    if (last !== undefined) swept += Math.atan2(Math.sin(a - last), Math.cos(a - last))
    last = a
  })
  assert.ok(swept > Math.PI * 1.72)
  assert.equal(rim.outcome, 'sunk')
  assert.equal(rim.events.filter((e) => e.kind === 'cup').length, 1)
  assert.equal(simulate(c, startBall(c), drive(0.447, 1.061)).outcome, 'stopped')
})
test('Gate timing, physical lintel and unguarded openings agree with the course', () => {
  const c = compile(original('kinderdijk'))
  const hit = (tick: number) => simulate(c, startBall(c), { yaw: 0, power: 0.61, tick }, 1729)
  const blade = (e: { kind: string; material?: string }) => e.kind === 'bank' && e.material === 'stone'
  assert.ok(hit(170).events.some(blade))
  assert.ok(!hit(60).events.some(blade))
  assert.deepEqual(hit(170), hit(170))
  assert.ok(c.walls.some((w) => w.owner.kind === 'gate' && w.a.y > 1.5))
  const open = lane({ walls: 0 })
  assert.equal(simulate(open, startBall(open), drive(0.68, 90)).outcome, 'water')
})
test('No slip on an inclined floor. Spin matches tangent speed and stays normalized.', () => {
  const c = lane({ rise: 2 })
  const s = launch(c, startBall(c), drive(0.6, 9), 13)
  for (let i = 0; i < 60; i++) step(c, s)
  const b = s.ball
  assert.ok(
    Math.abs(Math.hypot(b.omegaX, b.omegaY, b.omegaZ) * R - Math.hypot(b.vx, b.vy, b.vz)) < 1e-8,
  )
  assert.ok(Math.abs(b.omegaY) > 0.01)
  assert.ok(Math.abs(Math.hypot(...b.q) - 1) < 1e-10)
})
