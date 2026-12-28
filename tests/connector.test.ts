import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compile, socketsFor } from '../src/course/geometry'
import {
  envelope,
  distance,
  point,
  normalAngle,
  part,
  isTrack,
  seeded,
  type Part,
} from '../src/course/model'
import { readCourse, writeCourse } from '../src/course/format'
import { validate } from '../src/course/validate'
import { Draft } from '../src/editor/draft'
import { Sketch, joins } from '../src/editor/sketch'
import { connector } from '../src/editor/connector'
import { simulate, startBall } from '../src/simulation/physics'
import { gap } from './helpers'

function connect(...args: Parameters<typeof gap>) {
  const d = new Draft(gap(...args))
  const s = new Sketch(d.course, () => {})
  for (const i of [1, 2]) s.add(s.sockets[i], s.sockets[i])
  return { d, s }
}
function check(parts: Part[]) {
  for (let i = 1; i < parts.length; i++) {
    const a = socketsFor(parts[i - 1])[1],
      b = socketsFor(parts[i])[0]
    assert.ok(distance(a, b) < 0.00001)
    assert.ok(Math.abs(a.y - b.y) < 0.00001)
    assert.ok(Math.abs(normalAngle(a.yaw - b.yaw + 180)) < 0.00001)
    assert.ok(Math.abs(a.width - b.width) < 0.00001)
  }
}
test('Both sockets have the same location, tangent, width and height in preview and on import', () => {
  for (const args of [
    [0, -6, 0, 0, 2],
    [3, -7, 0, 0, 2],
    [3, -7, 1, 0, 2.4],
    [6, -7, 0.45, 90, 3],
    [6, 0, 0.7, 180, 2],
    [6, 0, 0, 180, 2],
    [-3, -7, 1, 0, 2.4],
    [0, -9, 0, 0, 4],
  ] as const) {
    const { s, d } = connect(...args)
    const before = structuredClone(d.hole)
    s.options({ bank: true })
    const plan = s.plan
    assert.equal(plan.problem, undefined)
    assert.equal(plan.crossing, false)
    assert.ok(plan.slope <= 0.37)
    const preview = s.preview
    assert.equal(preview, s.preview)
    assert.deepEqual(validate(preview.hole), [])
    assert.deepEqual(d.hole, before)
    assert.equal(d.layPath(plan, s.data.join, s.data.target), true)
    const imported = readCourse(writeCourse(envelope([d.hole]))).holes[0]
    assert.deepEqual(validate(imported), [])
    const parts = imported.parts.filter(isTrack)
    assert.equal(parts[0].walls, 7)
    assert.equal(parts[1].walls, 11)
    check([parts[0], ...parts.slice(2), parts[1]])
    const final = compile(imported)
    assert.equal(preview.walls.length, final.walls.length)
    assert.equal(preview.faces.length, final.faces.length)
    d.undo()
    assert.deepEqual(d.hole.parts, before.parts)
  }
})

test('A changing-width connection is a real green. A putt crosses both open rims and sinks', () => {
  const { s, d } = connect(0, -6, 0, 0, 3.8)
  assert.equal(s.plan.pieces.length, 1)
  assert.equal(s.plan.pieces[0].kind, 'contour')
  assert.equal(d.layPath(s.plan, s.data.join, s.data.target), true)
  const c = compile(readCourse(writeCourse(envelope([d.hole]))).holes[0])
  const shot = simulate(c, startBall(c), { power: 0.54, tick: 120, yaw: 0 })
  assert.equal(shot.outcome, 'sunk')
  assert.equal(shot.events.filter((e) => e.kind === 'cup').length, 1)
})

test('Internal stations steer a detour, keep both end tangents and have independent undo', () => {
  const { s, d } = connect(0, -9, 0, 0, 2)
  const initial = s.plan
  s.add(point(2, 0, -4))
  check([d.hole.parts[1], ...s.plan.pieces, d.hole.parts[2]])
  assert.ok(s.plan.length > initial.length)
  const bent = s.plan
  s.undo()
  assert.deepEqual(s.plan, initial)
  s.redo()
  s.begin(1)
  s.change({ x: -2.3 })
  s.end(true)
  assert.deepEqual(s.plan, bent)
  s.detach()
  assert.equal(s.data.target, undefined)
  assert.equal(s.data.pins[1].x, 0)
  s.undo()
  assert.deepEqual(s.plan, bent)
  assert.equal(d.canUndo, false)
})

test('No impossible joins or overflow, and side branches and round greens expose their sockets', () => {
  const { s, d } = connect(0, -1, 4, 0, 2)
  assert.equal(s.plan.problem, 'grade')
  assert.equal(s.preview, d.course)
  assert.equal(d.layPath(s.plan, s.data.join, s.data.target), false)
  const a = connect()
  assert.equal(
    connector(a.d.course, a.s.sockets[1], a.s.sockets[2], [], a.s.data.options, 2).problem,
    'limit',
  )
  const h = gap()
  h.parts = [part('fork', 'branch'), part('green', 'end', 9, -4)]
  const sockets = joins(compile(h))
  assert.deepEqual(
    sockets.map((p) => p.wall),
    [4, 8, 0, 4],
  )
  assert.equal(sockets.at(-1)?.id, 'end')
})

test('Seeded pairs yield ordinary parts and no gap at either end across a broad range of bearings', () => {
  const random = seeded(688)
  let count = 0
  for (let i = 0; i < 180; i++) {
    const { s, d } = connect(
      (random() - 0.5) * 16,
      -5 - 12 * random(),
      random() * 1.7,
      (random() - 0.5) * 178,
      0.86 + 4.12 * random(),
    )
    s.options({ radius: 0.5 + random() * 5, bank: i % 2 === 1 })
    if (s.plan.problem) continue
    count++
    check([d.hole.parts[1], ...s.plan.pieces, d.hole.parts[2]])
    assert.ok(!validate(s.preview.hole).some((v) => v.fatal))
    writeCourse(envelope([s.preview.hole]))
  }
  assert.ok(count >= 156, 'usable pairs ' + count)
})
