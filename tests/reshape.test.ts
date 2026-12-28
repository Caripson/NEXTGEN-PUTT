import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compile, socketsFor, trackSection, floorAt, planeY } from '../src/course/geometry'
import { distance, normalAngle, part, point, offset, type Part } from '../src/course/model'
import { readCourse } from '../src/course/format'
import { validate } from '../src/course/validate'
import { Draft, emptyHole, attach } from '../src/editor/draft'
import { template } from '../src/editor/templates'
import { Reshape, constrain, dimensions } from '../src/editor/reshape'
import { gauge, dimensionDrag } from '../src/editor/measure'
import { envelope } from '../src/course/model'

const joined = (p: Part, q: Part, i = 1) => {
  const a = socketsFor(p)[i]
  const b = socketsFor(q)[0]
  assert(distance(a, b) < 1e-6)
  assert(Math.abs(a.y - b.y) < 1e-6)
  assert(Math.abs(normalAngle(a.yaw + 180 - b.yaw)) < 1e-5)
}
test('Direct length and rise edits move the exit, cup and on-deck markers together, in one undo', () => {
  const h = template('Pier', 'line')
  const d = new Draft(h)
  d.select(h.parts[1].id)
  const plan = new Reshape(d.course, d.selected!)
  assert.equal(plan.attached.size, 3)
  assert(plan.available)
  d.begin()
  for (const length of [7, 11, 8.5]) assert(d.reshape(plan.change('length', length, true)!))
  d.finish()
  const [tee, start, finish, cup] = d.hole.parts
  joined(start, finish)
  assert(Math.abs(cup.z + 10.3) < 1e-6)
  assert(tee.z < 0)
  assert.deepEqual(validate(d.hole), [])
  d.undo()
  assert.deepEqual(d.hole.parts, h.parts)
  assert(!d.canUndo)
  d.redo()
  const stage = new Reshape(d.course, d.selected!)
  assert(d.reshape(stage.change('rise', 1.8, true)!))
  const [a, b, c, e] = d.hole.parts
  joined(b, c)
  assert.equal(e.y, 1.8)
  const f = floorAt(d.course, a.x, a.z)!
  assert(Math.abs(a.y - planeY(f, a.x, a.z)) < 1e-7)
  assert.deepEqual(readCourse(JSON.stringify(envelope([d.hole]))).holes[0].parts, d.hole.parts)
  assert.deepEqual(validate(d.hole), [])
})
test('Shrinking or twisting a bend keeps the exit tangent, gate heading and mounted point on the correct level', () => {
  const h = emptyHole('Switchback')
  const a = { ...part('bank', 'arc', 1, 2, 1.8, -25), turn: -63, length: 7 }
  const b = attach(part('bridge', 'end'), socketsFor(a)[1])
  const marker = { ...part('bumper', 'on'), ...trackSection(a, 0.4).center }
  const cover = part('bumper', 'below', marker.x, marker.z, 0)
  const gate = { ...part('gate', 'gate'), ...trackSection(b, 0.7).center, yaw: b.yaw }
  h.parts = [a, b, gate, marker, cover]
  const s = new Reshape(compile(h), a)
  assert(s.attached.has(marker.id))
  assert(!s.attached.has(cover.id))
  for (const angle of [42, -157, -20, 0]) {
    const result = s.change('turn', angle, true)!
    const [curve, end, obstacle, pin] = result
    joined(curve, end)
    assert.equal(result.length, 4)
    assert(distance(trackSection(curve, 0.4).center, pin) < 1e-6)
    assert(Math.abs(normalAngle(obstacle.yaw - end.yaw)) < 1e-5)
    assert(distance(trackSection(end, 0.7).center, obstacle) < 1e-6)
  }
  assert(s.change('turn', 100, false)!.length === 1)
  assert(constrain(a, 'length', 0.08) > 1)
})
test('A junction propagates independent displacements and a closed loop stays local', () => {
  const h = emptyHole('Four edges')
  const a = part('cross', 'cross')
  const out = socketsFor(a)
    .slice(1)
    .map((s, i) => attach(part('straight', 'arm' + i), s))
  h.parts = [a, ...out]
  const d = new Draft(h)
  d.select(a.id)
  const plan = new Reshape(d.course, a)
  assert.equal(plan.available, true)
  const result = plan.change('length', 6.9, true)!
  assert(d.reshape(result))
  for (let i = 1; i < 4; i++) joined(d.hole.parts[0], d.hole.parts[i], i)
  const first = { ...part('curve', 'a'), turn: 180, length: 9 }
  const next = attach({ ...first, id: 'b' }, socketsFor(first)[1])
  h.parts = [first, next]
  const ring = new Reshape(compile(h), first)
  assert(ring.closed && !ring.available)
  assert.equal(ring.change('length', 8, true)!.length, 1)
  assert.equal(ring.change('yaw', NaN, true), undefined)
})
test('The dimension lever follows a rotated centre line and does not flip on a short rail', () => {
  const area = { left: 0, right: 640, top: 0, bottom: 400 }
  const project = (p: { x: number; z: number }) => ({ x: 320 + p.x * 30, y: 230 + p.z * 30 })
  const p = { ...part('straight', 'bar'), length: 3, yaw: 90 }
  const m = gauge(p, 'length', project, area)
  assert.equal(m.drag.x, 410)
  assert.equal(dimensionDrag(m, m.drag, { x: 440, y: 230 }), 4)
  assert.equal(dimensionDrag(m, m.drag, { x: 440, y: 230 }, true), 3.25)
  const w = gauge(p, 'width', project, area)
  assert.equal(dimensionDrag(w, w.drag, { x: w.drag.x, y: w.drag.y + 15 }), 3.4)
  const short = gauge({ ...part('rail', 'rail'), length: 0.12 }, 'length', project, area)
  assert(short.drag.y < 190)
  assert.deepEqual(dimensions(part('cup', 'pin')), ['y'])
  const upright = gauge(p, 'yaw', project, area)
  const target = project(offset(point(), 180, 2))
  assert.equal(dimensionDrag(upright, upright.drag, target), 180)
})
