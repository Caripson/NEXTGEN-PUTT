import { test } from 'node:test'
import assert from 'node:assert/strict'
import { part, point, offset, envelope, surfaces, seeded, type Point } from '../src/course/model'
import { finishOf, validContour } from '../src/course/contour'
import { readCourse, writeCourse } from '../src/course/format'
import { compile, patchAt, planeY, floorAt, trackSection } from '../src/course/geometry'
import { Landscape } from '../src/editor/landscape'
import { paintDecks } from '../src/editor/materialBrush'
import { decks, profile } from '../src/editor/profile'
import { Draft, signature } from '../src/editor/draft'
import { startBall, simulate } from '../src/simulation/physics'
import { lane } from './helpers'

const draw = (l: Landscape, ...path: Point[]) => {
  l.start(path[0])
  for (const p of path.slice(1)) l.extend(p)
  return l.end()
}
const saved = (l: Landscape) =>
  compile(readCourse(writeCourse(envelope([{ ...l.course.hole, parts: l.parts }]))).holes[0])

test('A painted deck plays like the same full material and uses the same profile colours', () => {
  for (const material of surfaces) {
    const c = lane({ surface: material === 'stone' ? 'wood' : 'stone' })
    const l = new Landscape(c)
    l.setDeck(true)
    l.nib.material = material
    assert(draw(l, point(), point(0, 0, -18)), material)
    assert.equal(l.result.added.length, 1)
    const file = saved(l)
    assert.equal(decks(file, 0, -3)[0].surface, material)
    assert.equal(startBall(file).surface, material)
    const run = (s: typeof c) => simulate(s, startBall(s), { yaw: 0, power: 0.38, tick: 0 }, 208)
    assert.deepEqual(run(file), run(lane({ surface: material })))
    assert.equal(profile(file, point(1, 0, -3), point(-1, 0, -3)).patches[0].paint, material)
    const d = new Draft(c.hole)
    assert(d.plant(l.result.added, l.result.removed))
    assert.notEqual(signature(d.hole), signature(c.hole))
    d.undo()
    assert.deepEqual(d.hole.parts, c.hole.parts)
  }
})
test('Paint a winding bank and carry sand across the seam between two different heights', () => {
  const lane1 = { ...part('straight', 'mat', 0, 1), length: 6, width: 3, rise: 0.76 }
  const slope = {
    ...part('bank', 'next', 0, -5, 0.76),
    length: 9,
    width: 3,
    turn: 114,
    rise: 0.37,
    bank: 0.11,
  }
  const l = new Landscape(lane(lane1, [slope]))
  l.setDeck(true)
  l.nib.material = 'sand'
  const path = Array.from({ length: 44 }, (_, i) => trackSection(slope, i / 45).center)
  assert(draw(l, point(0, 0, -1), ...path))
  const c = saved(l)
  assert.equal(new Set([...c.coatings.values()].map((q) => q.id)).size, 2)
  assert.ok(c.coatings.size <= 4)
  for (const q of [point(0, 0, -4.999), ...path]) {
    const f = floorAt(c, q.x, q.z)!
    const y = planeY(f, q.x, q.z)
    assert.equal(finishOf(patchAt(c, q.x, y, q.z)), 'sand')
  }
})
test('A stroke below a bridge stays below. An eraser only lifts inlays on the requested level', () => {
  const l = new Landscape(
    lane({}, [{ ...part('bridge', 'upper', -3, -3, 1.4, 90), length: 6, width: 2 }]),
  )
  l.setDeck(true)
  l.nib.target = 'mat'
  const q = point(0, 0, -3)
  assert(draw(l, point(0, 0, -1), point(0, 0, -8)))
  l.nib.target = undefined
  l.nib.material = 'water'
  assert(draw(l, q))
  assert.deepEqual(
    decks(saved(l), 0, -3).map((p) => p.surface),
    ['water', 'rough'],
  )
  l.nib.material = 'stone'
  assert(l.vary())
  assert.deepEqual(
    decks(saved(l), 0, -3).map((p) => p.surface),
    ['stone', 'rough'],
  )
  l.style.erase = true
  l.nib.target = 'mat'
  assert(draw(l, q))
  assert.deepEqual(
    decks(saved(l), 0, -3).map((p) => p.surface),
    ['stone', 'felt'],
  )
  l.undo()
  assert.deepEqual(
    decks(saved(l), 0, -3).map((p) => p.surface),
    ['stone', 'rough'],
  )
  l.undo()
  assert.deepEqual(
    decks(saved(l), 0, -3).map((p) => p.surface),
    ['water', 'rough'],
  )
})
test('Overlapping materials, locks, cancelled gestures, tight loops and capacity are atomic', () => {
  const c = lane()
  const l = new Landscape(c)
  l.setDeck(true)
  const q = point(0, 0, -3)
  l.start(q)
  l.extend(point())
  l.cancel()
  assert(!l.end())
  assert(!l.changed)
  l.nib.material = 'water'
  assert(draw(l, q))
  assert.equal(simulate(saved(l), startBall(c), { yaw: 0, power: 0.59, tick: 0 }).outcome, 'water')
  l.nib.material = 'felt'
  assert(draw(l, q))
  assert.equal(simulate(saved(l), startBall(c), { yaw: 0, power: 0.59, tick: 0 }).outcome, 'stopped')
  const loop = Array.from({ length: 89 }, (_, i) => offset(q, 6 * i, 0.936))
  const fragments = paintDecks(c, loop, l.nib, () => String(++id), 32)
  assert(fragments && fragments.length > 1 && fragments.every(validContour))
  assert.equal(
    paintDecks(c, loop, l.nib, () => String(++id), 1),
    undefined,
  )
  const locked = new Landscape(lane({ locked: true }))
  locked.setDeck(true)
  assert(!draw(locked, q))
  assert(!locked.changed)
  const rand = seeded(87236)
  for (let i = 0; i < 32; i++) {
    const path = Array.from({ length: 17 }, () => point(rand() * 2.9 - 1.45, 0, -1 - rand() * 6.67))
    const result = paintDecks(
      c,
      path,
      { material: 'rough', radius: 0.11 + rand() * 0.83 },
      () => String(++id),
      80,
    )
    assert(result?.length && result.every(validContour))
  }
})
let id = 0

import { patchWindow } from '../src/render/surfaces/clipping'
import { area } from '../src/course/triangulate'

test('A small inlay only shades the local part of a long ramp in both triangles', () => {
  const c = lane({ width: 8, length: 40, rise: 3.627 })
  const clip = patchWindow([point(-0.125, 0, -18.919), point(0.125, 0, -19.081)])
  let footprint = 0
  for (const f of c.faces) {
    const piece = clip(f.a, f.b, f.c)
    if (!piece) continue
    for (const q of piece) {
      assert(Math.abs(q.x) <= 0.125001 && Math.abs(q.z + 19) <= 0.081001)
      assert(Math.abs(q.y - planeY(f, q.x, q.z)) < 0.000001)
    }
    footprint += Math.abs(area(piece))
  }
  assert(Math.abs(footprint - 0.25 * 0.162) < 0.000001)
})
