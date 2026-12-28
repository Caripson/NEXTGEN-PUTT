import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { Draft, emptyHole } from '../src/editor/draft'
import { envelope, point, distance, part } from '../src/course/model'
import { WATER, movingWalls, socketsFor } from '../src/course/geometry'
import { validate } from '../src/course/validate'
import { readCourse, writeCourse, MAX_PARTS } from '../src/course/format'
import { template } from '../src/editor/templates'
import {
  middle,
  pivot,
  arrange,
  repeat,
  reflect,
  rotateAround,
  snapGroup,
} from '../src/editor/selection'
import { customOrigin, exampleNames, exampleSet, placeSet, examples } from '../src/editor/sets'
import { Database } from '../src/storage/database'
import { Library } from '../src/storage/courses'

test('A group drag is one save and one undo. Restoring it includes its selection and exact relative heights', () => {
  const d = new Draft(template('Bridge', 'u'))
  const ids = d.hole.parts.map((p) => p.id),
    initial = structuredClone(d.hole.parts)
  d.selectMany([...ids, 'missing', ids[0]])
  assert.deepEqual(d.ids, ids)
  assert.equal(d.multiple, true)
  let saves = 0
  d.onChange = (save) => {
    if (save) saves++
  }
  d.begin()
  d.translate(0.53, 1.9, 0.45)
  d.translate(1.47, -2.9, 0.75)
  d.finish()
  assert.equal(saves, 1)
  assert.equal(d.translate(84, 0), false)
  assert.equal(saves, 1)
  const after = structuredClone(d.hole.parts)
  for (const [i, p] of after.entries()) {
    assert.ok(distance(p, point(initial[i].x + 2, 0, initial[i].z - 1)) < 1e-8)
    assert.equal(p.y, initial[i].y + 1.2)
  }
  assert.deepEqual(validate(d.hole), [])
  d.undo()
  assert.deepEqual(d.hole.parts, initial)
  assert.deepEqual(d.ids, ids)
  d.redo()
  assert.deepEqual(d.hole.parts, after)
  d.begin()
  d.move(8, 3)
  d.finish(true)
  assert.deepEqual(d.hole.parts, after)
  d.toggle(ids[0])
  assert.equal(d.ids.length, ids.length - 1)
  d.remove()
  assert.equal(d.hole.parts.length, 1)
  assert.equal(d.ids.length, 0)
  d.undo()
  assert.deepEqual(d.ids, ids.slice(1))
  assert.equal(d.hole.parts.length, ids.length)
  d.add('decor', point())
  assert.equal(d.ids.length, 1)
})
test('Rotation and reflection maintain arc sockets, support, wall sides and moving obstacle phases', () => {
  const d = new Draft(template('Bend', 'bend'))
  d.selectMany(d.hole.parts.map((p) => p.id))
  const origin = pivot(d.group)
  d.rotate(33)
  d.mirror()
  assert.deepEqual(validate(d.hole), [])
  assert.ok(distance(pivot(d.group), origin) < 1e-10)
  const [, a, b, c] = d.group
  assert.ok(distance(socketsFor(a)[1], b) < 1e-10)
  assert.ok(distance(socketsFor(b)[1], c) < 1e-10)
  for (const kind of [
    'rotor',
    'turnstile',
    'slider',
    'gate',
    'shutters',
    'orbit',
    'pendulum',
  ] as const) {
    const p = { ...part(kind, 'gate', 2, 1.2, 0, 31), speed: 48, phase: 22 }
    const ordinary = movingWalls(p, 1.42, 0.055)
    const reflected = reflect([p, part('rail', 'other', -2)])[0]
    for (const w of movingWalls(reflected, 1.42, 0.055)) {
      for (const q of [w.a, w.b])
        assert.ok(
          ordinary.some((v) => [v.a, v.b].some((p) => distance(point(-q.x, q.y, q.z), p) < 1e-7)),
        )
    }
  }
  const fork = reflect([{ ...part('fork', 'f'), walls: 9 }])[0]
  assert.equal(fork.mirror, true)
  assert.equal(fork.walls, 10)
})
test('Snap finds only external straight connections. Alignment and arrays space objects without aliasing the original', () => {
  const d = new Draft(emptyHole('Rig'))
  d.add('straight', point(0, 0, 0))
  const a = part('bridge', 'a', 0.19, -4.04, 0.26),
    b = part('bridge', 'b', 0.19, -8.04, 0.26)
  const joined = snapGroup([a, b], d.course)
  assert.ok(distance(joined[0], point(0, 0, -4)) < 1e-10)
  assert.equal(joined[1].y, 0)
  assert.ok(distance(socketsFor(joined[0])[1], joined[1]) < 1e-10)
  const raw = [part('decor', 'p1', -1, 2), part('decor', 'p2', 3, 4), part('decor', 'p3', -2, 3)]
  const row = arrange(arrange(raw, 'z'), 'x', true)
  assert.deepEqual(
    row.map((p) => middle(p).z),
    [3, 3, 3],
  )
  assert.deepEqual(
    row.map((p) => p.x),
    [0.5, 3, -2],
  )
  const array = repeat(row, 3, point(1, 0.5, 2), 90)
  assert.equal(array.length, 9)
  assert.equal(array[0].yaw, 90)
  assert.equal(array.at(-1)?.y, 1.5)
  assert.equal(pivot(rotateAround(row, 110)).z, 3)
  assert.equal(raw[0].z, 2)
  assert.equal(d.stamp(array), true)
  assert.equal(new Set(d.ids).size, 9)
  d.undo()
  assert.equal(d.hole.parts.length, 1)
})
test('Copy and stamp skip occupied markers and reject excessive arrays or out-of-range groups atomically', () => {
  const d = new Draft(template('Home', 'line'))
  d.selectMany(d.hole.parts.map((p) => p.id))
  d.duplicate()
  assert.equal(d.group.length, 2)
  assert.equal(d.hole.parts.length, 6)
  assert.equal(d.hole.parts.filter((p) => p.kind === 'cup').length, 1)
  assert.equal(d.hole.parts.filter((p) => p.kind === 'tee').length, 1)
  const copy = structuredClone(d.data)
  assert.equal(d.stamp(Array(MAX_PARTS).fill(part('decor', 'big'))), false)
  assert.equal(d.copies(20, point(5, 0, 1)), false)
  assert.deepEqual(d.data, copy)
})
test('Studio arrangements remain ordinary parts, have local thumbnails and round-trip as a reusable draft', async () => {
  const db = new Database(() => {})
  const store = new Library(db)
  for (const name of exampleNames) {
    const d = new Draft(emptyHole('Set'))
    const set = exampleSet(name, name)
    assert.equal(d.stamp(placeSet(set, point(-2, 0, 3), 23)), true)
    assert.equal(d.group.length, examples[name].length)
    const text = writeCourse(envelope([d.hole]))
    assert.deepEqual(readCourse(text).holes[0], d.hole)
    assert.equal(
      readFileSync('src/ui/sets/' + name + '.webp')
        .subarray(8, 12)
        .toString(),
      'WEBP',
    )
    await store.saveSet(name, d.hole, d.group)
    d.remove()
    assert.equal(d.hole.parts.length, 0)
  }
  const second = new Library(db)
  await second.open()
  assert.equal(second.holes.length, 0)
  assert.equal(second.sets.length, exampleNames.length)
  const first = second.sets[0]
  const d = new Draft(emptyHole('Reused'))
  d.stamp(first.hole.parts)
  d.rotate(45)
  assert.notEqual(d.hole.parts[0].id, first.hole.parts[0].id)
  assert.notEqual(d.hole.parts[0].yaw, first.hole.parts[0].yaw)
  await second.removeSet(first.id)
  assert.ok(!second.sets.some((s) => s.id === first.id))
})

test('Saved floating sets stay at the coast while the land items keep their original height offset', () => {
  const parts = examples.pier
  const at = point(0, 0, 2)
  const reused = placeSet({ name: 'Dock', parts, origin: customOrigin(parts) }, at, 90)
  assert.ok(reused.every((p) => p.y === WATER))
  const mixed = [...parts, part('straight', 'mat')]
  const deck = placeSet({ name: 'Pontoon', parts: mixed, origin: customOrigin(mixed) }, at, 0)
  assert.equal(deck[0].y, WATER)
  assert.equal(deck.at(-1)?.y, 0)
})
