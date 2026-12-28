import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compile, phaseAt } from '../src/course/geometry'
import { envelope, normalAngle, part } from '../src/course/model'
import { readCourse, writeCourse } from '../src/course/format'
import { Timing, clearance, openings, travel } from '../src/editor/timing'
import { Draft } from '../src/editor/draft'
import { lane } from './helpers'

const source = () =>
  lane({}, [
    { ...part('shutters', 'a', 0, -2.5), phase: 0, speed: 90 },
    part('gate', 'b', 0, -5),
    part('pendulum', 'c', 0, -8),
    part('orbit', 'd', 0, -11),
  ])

test('The timing ruler shows the clear width at a ball height, including stationary mechanisms', () => {
  const [doors, weight, bumper] = source().movers
  assert(clearance(doors, 0) < 0)
  assert(clearance(doors, 2) > 0.5)
  assert(clearance(doors, 2, 0.61) < 0)
  assert(clearance(weight, 0) < 0)
  assert(clearance(weight, 90 / weight.speed!) > 0)
  assert(clearance(bumper, 0) < 0)
  assert(clearance(bumper, 90 / bumper.speed!) > 0.5)
  const ranges = openings(doors, 0, 4)
  assert.equal(ranges.length, 1)
  assert(ranges[0].start > 0 && ranges[0].end < 1)
  assert.deepEqual(openings({ ...weight, speed: 0 }, 0, 6), [])
  assert.deepEqual(openings({ ...doors, phase: 180, speed: 0 }, 0, 6), [{ start: 0, end: 1 }])
})
test('Pausing, setting an origin and scrubbing preserve all relative phases. Arch status keeps replay order.', () => {
  const c = source()
  let builds = 0
  const t = new Timing(c, ['b'], (reload) => {
    if (reload) builds++
  })
  assert.equal(t.active.id, 'b')
  assert.equal(t.phases.length, 3)
  t.choose('d')
  t.set({ speed: 101, phase: 22 })
  assert.equal(builds, 1)
  t.seek(2.005)
  assert.equal(t.tick, 241)
  assert(!t.playing)
  t.toggle()
  t.advance(0.25)
  t.pause()
  assert.equal(t.tick, 271)
  const before = t.phases
  assert.equal(before.length, 4)
  const shot = compile(t.preview)
  assert.deepEqual(
    shot.movers.map((p) => phaseAt(p, t.time)),
    before,
  )
  t.origin()
  assert.equal(t.time, 0)
  assert.deepEqual(t.phases, before.map(normalAngle))
  t.back()
  assert.deepEqual(t.phases, before)
  t.back()
  assert.deepEqual(t.edits, [])
  assert.equal(builds, 2)
  t.forward()
  assert.equal(builds, 3)
  t.reset()
  assert.deepEqual(t.edits, [])
  assert.equal(builds, 4)
})
test('One slider drag and one cascade are separate edits in the ruler and a single undo in the course', () => {
  const d = new Draft(source().hole)
  const original = d.hole
  const t = new Timing(d.course, ['a', 'c', 'd'])
  assert.equal(t.active.id, 'd')
  t.begin()
  for (let n = 0; n < 40; n++) t.set({ phase: n })
  t.finish()
  t.back()
  assert(!t.canUndo)
  t.forward()
  assert.equal(t.active.phase, 39)
  t.begin()
  t.set({ phase: -47 })
  t.finish(true)
  assert.equal(t.active.phase, 39)
  t.copy(0.25)
  assert.equal(t.parts[0].phase, 39 - 98 * 0.25)
  assert.equal(t.parts[2].phase, 39 - 98 * 0.5)
  assert.equal(t.parts[1].speed, undefined)
  assert.deepEqual(d.hole, original)
  assert(d.reshape(t.edits))
  assert.deepEqual(d.hole.parts, t.preview.parts)
  assert.deepEqual(readCourse(writeCourse(envelope([d.hole]))).holes[0], d.hole)
  d.undo()
  assert.deepEqual(d.hole.parts, original.parts)
  assert(!d.canUndo)
  t.line(-999)
  assert.equal(t.probe(), -travel(t.active))
  t.focus(2)
  assert.equal(t.probe(), 0)
  t.window(31)
  t.seek(44)
  assert.equal(t.tick, 3600)
})
