import assert from 'node:assert/strict'
import { test } from 'node:test'
import { outline } from '../src/course/contour'
import { readCourse, writeCourse } from '../src/course/format'
import { compile, patchAt } from '../src/course/geometry'
import { distance, envelope, part, point } from '../src/course/model'
import { validate } from '../src/course/validate'
import { Draft, emptyHole } from '../src/editor/draft'
import { patterns, Sculpt, SculptGesture } from '../src/editor/sculpt'
import { joins } from '../src/editor/sketch'
import { original } from './helpers'

test('all four starting shapes produce a playable freeform hole, automatic markers and one undo', () => {
  for (const name of patterns) {
    const d = new Draft(emptyHole('Garden'))
    const pad = new Sculpt(d.course)
    assert.equal(pad.automatic, true)
    pad.pattern(name, point())
    assert.equal(pad.plan.problem, undefined)
    assert.equal(d.sculpt(pad), true)
    assert.deepEqual(validate(d.hole), [])
    const h = readCourse(writeCourse(envelope([d.hole]))).holes[0]
    assert.equal(h.parts.length, 3)
    assert.deepEqual(h, d.hole)
    assert.equal(d.sculpt(pad), false, 'stale previews cannot overwrite the current version')
    d.undo()
    assert.equal(d.hole.parts.length, 0)
    d.redo()
    assert.equal(d.selected?.kind, 'contour')
  }
})

test('freehand simplifies a closed loop, an interrupted drag is discarded and a missing rail becomes a real route socket', () => {
  const d = new Draft(emptyHole('Dune'))
  const s = new Sculpt(d.course)
  const g = new SculptGesture(s, point(1.7), 0.12, false)
  for (let i = 1; i < 200; i++) {
    const a = (2 * Math.PI * i) / 200
    g.move(point(1.7 * Math.cos(a), 0, 3 * Math.sin(a)))
  }
  g.finish(point(1.7), true)
  assert.ok(s.data.nodes.length <= 48 && s.data.nodes.length > 8)
  assert.equal(s.plan.problem, undefined)
  const initial = s.data.nodes
  const p = new SculptGesture(s, s.data.nodes[0], 0.16, true)
  p.move(point(-2))
  assert.notEqual(s.data.nodes, initial)
  s.end(true)
  assert.equal(s.data.nodes, initial)
  s.undo()
  assert.equal(s.data.nodes.length, 0)
  s.redo()
  s.pattern('rectangle', point())
  s.switchMode('rail')
  const q = point(0, 0, s.plan.part!.length! * 0.5)
  new SculptGesture(s, q, 0.16, false).finish(q, false)
  assert.equal(s.data.nodes[0].rail, false)
  assert.ok(d.sculpt(s))
  assert.equal(d.course.walls.length, 3)
  assert.equal(joins(d.course).length, 1)
  assert.equal(joins(d.course)[0].wall, 0)
})

test('sculpt, move, invert, cancel and export a hill without changing the course before approval', () => {
  const d = new Draft(emptyHole('Garden'))
  const pad = new Sculpt(d.course)
  pad.pattern('oval', point())
  pad.switchMode('earth')
  pad.add(point(0.5, 0, 0.4))
  pad.adjust('height', -0.26)
  pad.adjust('radius', 0.98)
  assert.equal(d.hole.parts.length, 0)
  assert.equal(pad.plan.problem, undefined)
  const trial = compile({ ...d.hole, parts: pad.plan.parts! })
  assert.ok(trial.bounds.minY < -0.24)
  pad.move(point(15))
  assert.equal(pad.plan.problem, 'peak')
  assert.ok(!d.sculpt(pad))
  pad.undo()
  assert.ok(d.sculpt(pad))
  assert.ok(d.course.bounds.minY < -0.24)
  assert.deepEqual(validate(d.hole), [])
  const second = new Sculpt(d.course, d.selected)
  second.switchMode('earth')
  second.adjust('height', 0.23)
  assert.ok(d.sculpt(second))
  assert.ok(d.course.bounds.maxY > 0.22)
  d.undo()
  assert.ok(d.course.bounds.minY < -0.24)
})

test('a rotated and mirrored area preserves untouched world vertices and rejects degenerate loops', () => {
  const h = original('tylosand')
  const patch = { ...part('water', 'puddle', -0.2, -1.7, 0, 72), mirror: true, width: 0.7, length: 1 }
  h.parts.push(patch)
  const d = new Draft(h)
  const pad = new Sculpt(d.course, patch)
  const originalNodes = outline(patch)
  pad.seek(1)
  pad.move({ ...originalNodes[1], z: originalNodes[1].z + 0.15 })
  const result = outline(pad.plan.part!)
  for (const i of [0, 2, 3]) assert.ok(distance(result[i], originalNodes[i]) < 1e-6)
  pad.split()
  assert.equal(pad.data.nodes.length, 5)
  pad.round()
  assert.equal(pad.data.nodes.length, 10)
  pad.move(pad.data.nodes[1])
  assert.equal(pad.plan.problem, 'loop')
  pad.undo()
  assert.ok(d.sculpt(pad))
  assert.equal(patchAt(d.course, patch.x, 0, patch.z)?.kind, 'water')
  assert.deepEqual(h.parts.at(-1), patch)
  assert.deepEqual(readCourse(writeCourse(envelope([d.hole]))).holes[0], d.hole)
})

test('Round a detailed green repeatedly while the active gate and all rail endpoints stay fixed', () => {
  const d = new Draft(emptyHole('Gate'))
  const pad = new Sculpt(d.course)
  for (let i = 0; i < 48; i++) {
    const t = (i * Math.PI) / 24
    pad.add({ x: 3 * Math.sin(t), z: 4 * Math.cos(t) })
  }
  for (const i of [1, 2, 3, 7, 8, 14, 24, 46, 47, 0]) pad.rail(i)
  pad.seek(1)
  const ends = () =>
    pad.data.nodes.filter((q, i, all) => !!q.rail !== !!all[(i + all.length - 1) % all.length].rail)
  const gates = ends()
  assert.equal(gates.length, 8)
  const before = pad.data
  pad.seek(4)
  for (let i = 0; i < 5; i++) {
    pad.round()
    assert(!pad.noRound)
    assert.equal(pad.data.nodes.length, 48)
    assert.notDeepEqual(pad.data.nodes, before.nodes)
    assert.deepEqual(ends(), gates)
    assert.deepEqual(pad.selected, before.nodes[4])
    assert.equal(pad.plan.problem, undefined)
  }
  for (let i = 0; i < 5; i++) pad.undo()
  assert.deepEqual(pad.data.nodes, before.nodes)
})
