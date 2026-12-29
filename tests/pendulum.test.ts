import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Charge } from '../src/input/controls'
import { BallPull } from '../src/input/pull'
import { centre, swingAt, swingPeriod } from '../src/input/pendulum'

function drag(timed: boolean) {
  const grip = { x: 300, y: 315, width: 600, height: 640, radius: 14, back: { x: 0, y: 1 } }
  const charge = new Charge()
  charge.begin(7, grip.y, timed)
  charge.pull = new BallPull(grip, grip)
  charge.drag(7, 475, charge.pull.reach, 373)
  return charge
}
test('Timing has a true centre and symmetric misses at every strength', () => {
  for (const power of [0.05, 0.4, 0.7, 1]) {
    const right = swingAt(0, power)
    assert.equal(right.degrees, -swingAt(swingPeriod / 2, power).degrees)
    assert.ok(right.degrees > 0 && right.degrees <= 8)
    for (const lead of [-0.055, 0, 0.055]) {
      const centrePass = swingAt(swingPeriod / 4 + lead, power)
      assert.ok(Math.abs(centrePass.phase) < centre)
      assert.equal(centrePass.degrees, 0)
    }
  }
  assert.ok(swingAt(0, 1).degrees > swingAt(0, 0.15).degrees)
})
test('Direct strokes remain on the drag axis. Timed strokes can wait and release dead straight.', () => {
  const direct = drag(false)
  const timed = drag(true)
  const initial = direct.turn
  assert.ok(!direct.swing && initial < 0)
  assert.ok(timed.turn > initial)
  const power = timed.effective
  for (let i = 0; i < 165; i++) {
    timed.tick(1 / 60)
    direct.tick(1 / 60)
    assert.equal(timed.effective, power)
    assert.equal(direct.turn, initial)
  }
  assert.ok(timed.swing?.centred)
  assert.equal(timed.turn, initial)
  assert.equal(timed.release(7), power)
  assert.equal(timed.release(7), 0)
  assert.equal(timed.turn, 0)
  assert.equal(timed.swing, undefined)
})
test('Returning to zero, losing capture or cancelling the keyboard also resets the pendulum', () => {
  const timed = drag(true)
  timed.tick(30)
  assert.ok(timed.swing && timed.swing.phase > 0.94)
  timed.drag(7, 315, 200, 300)
  assert.equal(timed.swing, undefined)
  assert.equal(timed.release(7), 0)
  timed.select(620, true)
  for (let i = 0; i < 33; i++) timed.tick(1 / 30)
  assert.ok(timed.turn < 0)
  timed.cancel()
  assert.equal(timed.release('keys'), 0)
  timed.begin('space', 0, true)
  for (let i = 0; i < 240; i++) timed.tick(1 / 120)
  assert.equal(timed.effective, 1)
  assert.ok(timed.swing)
  timed.cancel()
  assert.equal(timed.release('space'), 0)
  timed.select(520)
  assert.equal(timed.turn, 0)
})
