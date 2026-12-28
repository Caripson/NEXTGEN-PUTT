import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readCourse, writeCourse } from '../src/course/format'
import { END, LEFT, RIGHT, START, envelope, part, point } from '../src/course/model'
import { atSurface, Draft, signature } from '../src/editor/draft'
import { Landscape } from '../src/editor/landscape'
import { layers, sharedLayer, PlanLayers } from '../src/editor/layers'
import { example } from '../src/editor/scenes'
import { joins } from '../src/editor/sketch'
import { Timing } from '../src/editor/timing'
import { lane } from './helpers'

test('Named layers and locks round-trip on the normal file, preserve proof and undo with the selection', () => {
  const d = new Draft(example('temple'))
  d.verify('J', 1, [{ yaw: 1.04, power: 0.49, tick: 0 }])
  assert(d.verified)
  const before = signature(d.hole)
  d.selectMany(d.hole.parts.map((p) => p.id))
  assert(d.assignLayer('  Då    kör  vi  '))
  assert.equal(sharedLayer(d.group), 'Då kör vi')
  assert(d.lock(true))
  assert(!d.lock(true))
  assert(d.assignLayer('Pyramider'))
  assert(d.verified)
  assert.equal(signature(d.hole), before)
  assert(d.group.every((q) => q.locked))
  const copy = readCourse(writeCourse(envelope([d.hole]))).holes[0]
  assert.deepEqual(layers(copy.parts).get('Pyramider'), copy.parts)
  assert(new Draft(copy, d.data.proof).verified)
  d.undo()
  assert.equal(sharedLayer(d.group), 'Då kör vi')
  d.undo()
  assert(!d.anyLocked)
  d.redo()
  assert(d.anyLocked)
  d.redo()
  assert.deepEqual(d.hole.parts, copy.parts)
  assert(d.assignLayer(''))
  assert.equal(layers(d.group).size, 0)
  assert(d.verified)
  assert(!d.assignLayer('https://x.example'))
  for (const name of ['javascript:42', '<img>', 'z'.repeat(37), true, ' ']) {
    const raw = JSON.stringify(
      envelope([{ ...d.hole, parts: [{ ...d.hole.parts[0], layer: name as string }] }]),
    )
    assert.throws(() => readCourse(raw))
  }
})

test('A protected part blocks the whole compound operation and marker replacement. Copies and open ends stay usable', () => {
  const d = new Draft(lane({ walls: LEFT | RIGHT | END }).hole)
  d.lock(true, ['mat', 'start'])
  const available = joins(d.course)
  assert.equal(available.length, 1)
  assert.equal(available[0].wall, START)
  const previous = d.hole
  let blocks = 0
  d.onLocked = () => blocks++
  d.selectMany(['mat', 'cup'])
  assert(!d.translate(2, 0))
  d.remove()
  d.rotate()
  d.mirror()
  assert.equal(d.add('tee', point(0, 0, -1)), undefined)
  assert.equal(blocks, 5)
  assert.equal(previous, d.hole)
  d.select('mat')
  d.duplicate()
  assert(!d.anyLocked)
  assert(d.translate(4, 0))
  assert.equal(d.selected?.x, 4)
  assert(d.stamp(previous.parts))
  assert(!d.anyLocked)
  d.undo()
  d.undo()
  d.undo()
  assert.deepEqual(previous.parts, d.hole.parts)
  d.undo()
  assert.deepEqual(
    joins(d.course).map((p) => p.wall),
    [START, END],
  )
})

test('The eraser and timing editor leave locked scenery and moving hardware untouched', () => {
  const d = new Draft(
    lane({}, [
      { ...part('decor', 'a', 0.02, 0), decor: 'palm' },
      { ...part('decor', 'b', -0.05, 0.01), decor: 'bamboo' },
      { ...part('pendulum', 'hi', 0, -2), speed: 48 },
      { ...part('shutters', 'low', 0, -4), speed: 72 },
    ]).hole,
  )
  d.lock(true, ['a', 'hi'])
  const brush = new Landscape(d.course)
  brush.style.erase = true
  brush.start(point())
  assert(brush.end())
  assert.deepEqual([...brush.result.removed], ['b'])
  assert(d.plant([], new Set(['a', 'b'])))
  assert(d.hole.parts.some((p) => p.id === 'a'))
  assert(!d.hole.parts.some((p) => p.id === 'b'))
  const timing = new Timing(d.course, ['hi'])
  assert.equal(timing.phases.length, 2)
  assert(!timing.checked.has('hi'))
  timing.choose('hi')
  assert(!timing.checked.has('hi'))
  timing.set({ speed: 26 })
  assert.deepEqual(timing.edits, [])
  timing.seek(3)
  timing.origin()
  assert.deepEqual(timing.edits, [])
  timing.focus(1)
  timing.set({ phase: 7 })
  assert(d.reshape(timing.edits))
  assert.equal(d.hole.parts.find((p) => p.id === 'low')?.phase, 7)
  assert.equal(d.hole.parts.find((p) => p.id === 'hi')?.speed, 48)
})

test('Hide the upper bridge to pick and plant underneath it. Restore it without changing the saved course', () => {
  const platform = {
    ...part('bridge', 'upper', -5, -3, 1.8, 90),
    length: 10,
    width: 2,
    layer: 'Crossing',
  }
  const frond = { ...part('decor', 'palm', 3, -3, 1.8), decor: 'palm' as const }
  const d = new Draft(lane({}, [platform, frond]).hole)
  const mask = new PlanLayers()
  const full = d.course
  assert.equal(atSurface(full, 0, -3), 1.8)
  mask.toggle('Crossing')
  const cut = mask.filter(full)!
  assert(cut.ids.has('upper'))
  assert.equal(cut, mask.filter(full))
  assert.equal(atSurface(cut.visible, 0, -3), 0)
  assert.equal(
    mask.filter(full)?.visible.sockets.some((p) => p.id === 'upper'),
    false,
  )
  assert.equal(d.course, full)
  d.select('palm')
  d.move(0, -3, cut.visible)
  assert.equal(d.selected?.y, 0)
  assert.equal(atSurface(d.course, 0, -3), 1.8)
  mask.reveal([platform])
  assert.equal(mask.filter(d.course), undefined)
  assert(d.hole.parts.some((p) => p.id === 'upper'))
  d.undo()
  assert.deepEqual(d.hole.parts, full.hole.parts)
})
