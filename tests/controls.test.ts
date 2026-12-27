import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Charge } from '../src/input/controls'

test('One release per pointer and a dead zone on return', () => {
  const pull = new Charge()
  assert.ok(pull.begin(1, 80))
  assert.ok(!pull.begin(2))
  pull.drag(1, 100, 150)
  assert.equal(pull.release(2), 0)
  assert.ok(pull.active && pull.power > 0)
  pull.drag(1, 92, 150)
  assert.ok(pull.power > 0 && pull.power < 0.01)
  assert.equal(pull.effective, 0)
  pull.drag(1, 86, 150)
  assert.equal(pull.release(1), 0)
  pull.begin(5, 80)
  pull.drag(5, 285, 150)
  assert.equal(pull.release(5), 1)
  assert.equal(pull.release(5), 0)
})
test('Charging cancellation and keyboard precision', () => {
  const a = new Charge()
  a.begin('space')
  a.tick(0.41)
  assert.ok(a.power > 0 && a.power < 0.2)
  a.cancel()
  a.tick(3)
  assert.equal(a.release('space'), 0)
  assert.equal(a.power, 0)
  a.begin('space')
  a.tick(4)
  assert.equal(a.release('space'), 1)
})
