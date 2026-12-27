import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MAX_PARTS, readCourse, writeCourse } from '../src/course/format'
import { envelope, point } from '../src/course/model'
import { Brush } from '../src/editor/brush'
import { Draft } from '../src/editor/draft'
import { example } from '../src/editor/scenes'

test('Plant spacing is in metres across event rates. Retracing a stroke does not pile up trees', () => {
  const grow = (steps: number) => {
    const b = new Brush('palm', point(), 100, 917)
    for (let i = 0; i <= steps; i++) b.extend(point((18 * i) / steps))
    const count = b.stamps.length
    b.extend(point())
    assert.equal(b.stamps.length, count)
    return b.stamps
  }
  const stamps = grow(1)
  assert.ok(stamps.length > 4)
  assert.ok(new Set(stamps.map((p) => p.height)).size >= 4)
  for (const n of [4, 30, 120]) {
    const many = grow(n)
    assert.equal(stamps.length, many.length)
    stamps.forEach((v, i) => {
      assert.ok(Math.abs(many[i].x - v.x) < 1e-8)
      assert.equal(many[i].yaw, v.yaw)
      assert.equal(many[i].height, v.height)
    })
  }
})
test('One sweep uses a single save and undo, remains portable, and preserves a completed playtest', () => {
  const d = new Draft(example('temple'))
  d.verify('Test', 1, [{ yaw: 1.04, power: 0.49, tick: 0 }])
  assert.ok(d.verified)
  const before = d.hole.parts
  let saves = 0
  d.onChange = (save) => {
    if (save) saves++
  }
  const b = new Brush('palm', point(-7), MAX_PARTS, 917)
  b.extend(point(-7, 0, -13))
  assert.equal(d.hole.parts.length, before.length)
  const last = d.scatter(b.stamps)
  assert.equal(last?.id, d.selected?.id)
  assert.equal(saves, 1)
  const after = d.hole.parts
  assert.ok(d.verified)
  assert.equal(after.length, before.length + b.stamps.length)
  assert.equal(new Set(after.map((v) => v.id)).size, after.length)
  const file = writeCourse(envelope([d.hole]))
  assert.deepEqual(readCourse(file).holes[0].parts, after)
  d.undo()
  assert.deepEqual(d.hole.parts, before)
  d.redo()
  assert.deepEqual(d.hole.parts, after)
  assert.ok(d.verified)
})
test('The brush stops at the file limit and cannot create obstacles, outside marks or duplicate IDs', () => {
  const d = new Draft(example('keep'))
  const b = new Brush('barrel', point(), 5, 10)
  b.extend(point(160, 0, 0))
  assert.equal(b.stamps.length, 5)
  assert.ok(b.stamps.every((p) => p.height === 0.82 && p.yaw === 0))
  assert.equal(
    d.scatter([
      { ...b.stamps[0], x: 81 },
      { ...b.stamps[1], kind: 'rail' },
    ]),
    undefined,
  )
  d.scatter(Array.from({ length: MAX_PARTS }, (_, i) => b.stamps[i % 5]))
  assert.equal(d.hole.parts.length, MAX_PARTS)
  assert.equal(d.scatter(b.stamps), undefined)
  readCourse(writeCourse(envelope([d.hole])))
})
