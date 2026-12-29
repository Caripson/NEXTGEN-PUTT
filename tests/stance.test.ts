import assert from 'node:assert/strict'
import { test } from 'node:test'
import { clear } from '../src/ai/navigation'
import { R, compile, trackSection } from '../src/course/geometry'
import { direction, normalAngle, offset, part, point } from '../src/course/model'
import { template } from '../src/editor/templates'
import { stance } from '../src/input/stance'
import { simulate, startBall } from '../src/simulation/physics'
import { original } from './helpers'

test('After a short putt with the flag behind the tee, face up the U and then follow both halves of the bend', () => {
  const c = compile(template('Round the bend', 'u'))
  const s = simulate(c, startBall(c), { power: 0.24, tick: 0, yaw: 0 }, 145)
  assert.equal(s.outcome, 'stopped')
  assert.ok(c.cup.z > c.tee.z)
  const pin = direction(s.ball, c.cup)
  assert.ok(pin > 125)
  const yaw = stance(c, s.ball)
  assert.ok(Math.abs(yaw) < 15, 'second putt ' + yaw)
  assert.ok(Math.abs(normalAngle(pin - yaw)) > 110)
  for (const progress of [0, 0.15, 0.25, 0.5, 0.75, 0.9]) {
    const a = trackSection(c.hole.parts[2], progress)
    const b = { ...a.center, y: a.center.y + R }
    const angle = stance(c, b)
    assert.ok(Math.abs(normalAngle(a.yaw - angle)) <= 25, progress + ' ' + angle)
    assert.ok(clear(c, a.center, offset(a.center, angle, 1.1)))
  }
  const last = trackSection(c.hole.parts[3], 0.53).center
  assert.equal(stance(c, { ...last, y: R }), direction(last, c.cup))
})

test('Last metres before the Waitomo bend keep following the bridge even when another route back is shorter', () => {
  const c = compile(original('jade-hollow'))
  const p = c.strips.find((s) => s.owner.id === 'p16')!.owner
  for (const progress of [0.05, 0.36, 0.7, 0.96]) {
    const here = trackSection(p, progress)
    for (const side of [-0.9, 0, 0.9]) {
      const at = offset(here.center, here.yaw, 0, side)
      const yaw = stance(c, { ...at, y: at.y + R })
      assert.ok(Math.abs(normalAngle(yaw - here.yaw)) < 31, yaw + ' ' + progress)
      assert.ok(Math.abs(normalAngle(yaw - direction(at, c.cup))) > 80)
    }
  }
})

test('Follow snapped pieces that were placed backwards and ignore a disconnected cup behind the player', () => {
  const h = template('Reverse', 'u')
  const bend = h.parts[2]
  const end = trackSection(bend, 1)
  h.parts[2] = { ...bend, ...end.center, yaw: normalAngle(end.yaw + 180), turn: -180 }
  h.parts.reverse()
  const c = compile(h)
  for (const progress of [0.05, 0.23, 0.5, 0.77, 0.95]) {
    const at = trackSection(bend, progress)
    const yaw = stance(c, { ...at.center, y: R })
    assert.ok(Math.abs(normalAngle(yaw - at.yaw)) < 30, progress + ' ' + yaw)
  }
  const isolated = template('Long jump', 'jump')
  isolated.parts = [
    isolated.parts[0],
    isolated.parts[1],
    part('straight', 'behind', 2, 14),
    part('cup', 'behindPin', 2, 12),
  ]
  const course = compile(isolated)
  assert.equal(stance(course, point(0, R, -1.7)), 0)
})

test('At the end of a hairpin on a disconnected course, look along the exit tangent, never across the void', () => {
  const h = template('Detached', 'u')
  h.parts.pop()
  h.parts.push(part('straight', 'distant', -3, 18), part('cup', 'pin', -3, 16))
  const c = compile(h),
    bend = h.parts[2]
  for (const progress of [0.2, 0.55, 0.88]) {
    const q = trackSection(bend, progress)
    const yaw = stance(c, { ...q.center, y: R })
    assert.ok(Math.abs(normalAngle(yaw - q.yaw)) < 22)
  }
})

test('Commit to the chosen side of a fork even when a shorter path leads back to the other route', () => {
  for (const [id, piece] of [
    ['krabi', 'p8'],
    ['vik', 'p3'],
  ] as const) {
    const c = compile(original(id))
    const branch = c.strips.find((s) => s.owner.id === piece)!.owner
    for (const t of [0.12, 0.4, 0.7]) {
      const q = trackSection(branch, t)
      for (const side of [-0.35, 0, 0.35]) {
        const b = offset(q.center, q.yaw, 0, branch.width! * side, R)
        const yaw = stance(c, b)
        assert.ok(Math.abs(normalAngle(yaw - q.yaw)) < 60, [id, t, side, yaw].join(' '))
      }
    }
  }
})

test('Face the take-off tangent at ramp lips where a direct ground path across the gap is impossible', () => {
  for (const id of ['krabi', 'jade-hollow', 'neon-cascade', 'cenote-dive'] as const) {
    const c = compile(original(id))
    const ramps = c.strips.filter((s) => s.owner.kind === 'ramp')
    assert.ok(ramps.length)
    for (const { owner } of ramps)
      for (const t of [0.7, 0.93]) {
        const q = trackSection(owner, t)
        for (const side of [-0.36, 0, 0.36]) {
          const b = offset(q.center, q.yaw, 0, owner.width! * side, R)
          const yaw = stance(c, b)
          assert.ok(Math.abs(normalAngle(yaw - q.yaw)) < 25, [id, owner.id, t, side, yaw].join(' '))
        }
      }
  }
})
