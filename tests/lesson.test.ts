import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Draft, emptyHole } from '../src/editor/draft'
import { Sketch } from '../src/editor/sketch'
import { Landscape } from '../src/editor/landscape'
import {
  lessonPath,
  stations,
  obstacleChoices,
  surround,
  roomForObstacle,
  tryObstacle,
} from '../src/editor/lesson'
import { readCourse, writeCourse } from '../src/course/format'
import { envelope, point } from '../src/course/model'
import { validate } from '../src/course/validate'
import { compile } from '../src/course/geometry'
import { plan } from '../src/ai/planner'
import { Navigation } from '../src/ai/navigation'
import { shotSeed } from '../src/simulation/world'
import { nextLie, simulate, startBall } from '../src/simulation/physics'

test('Every guided build can be exported, solved through physics and undone back to bare ground', () => {
  const d = new Draft(emptyHole('My first hole'))
  const sketch = new Sketch(d.course, () => {}, lessonPath)
  assert.ok(!sketch.canUndo)
  for (const p of stations) sketch.add({ ...p })
  assert.ok(d.layPath(sketch.plan))
  const shore = surround(d.course)
  assert.ok(shore)
  assert.ok(d.stamp([shore]))
  const layer = new Landscape(d.course)
  assert.ok(layer.fill())
  const { added, removed } = layer.result
  assert.ok(added.some((p) => p.decor === 'palm'))
  assert.ok(d.plant(added, removed))
  const original = d.hole
  for (const kind of [...obstacleChoices, undefined]) {
    if (kind) {
      const o = tryObstacle(d.course, kind)
      assert.ok(o)
      assert.ok(d.stamp([o.part]))
    }
    const h = readCourse(writeCourse(envelope([d.hole]))).holes[0]
    assert.deepEqual(validate(h), [])
    const c = compile(h)
    const nav = new Navigation(c)
    let ball = startBall(c),
      sunk = false
    for (let i = 0; i < 8; i++) {
      const seed = shotSeed(2026, 0, i)
      const { shot } = plan(nav, { seed, ball, level: 'Master', earliest: 120, person: 1 })
      const sim = simulate(c, ball, shot, seed)
      if (sim.outcome === 'sunk') {
        sunk = true
        break
      }
      if (sim.outcome === 'stopped') ball = nextLie(sim)
    }
    assert.ok(sunk, kind ?? 'clear')
    if (kind) d.undo()
    assert.deepEqual(d.hole.parts, original.parts)
  }
  for (let i = 0; i < 3; i++) d.undo()
  assert.equal(d.hole.parts.length, 0)
})
test('The guide follows a player’s route and declines obstacles in tight spaces', () => {
  const d = new Draft(emptyHole('West'))
  assert.equal(roomForObstacle(d.course), undefined)
  const a = new Sketch(d.course, () => {}, lessonPath)
  a.add(point(4, 0, 1))
  a.add(point(-8, 0, 1))
  assert.ok(d.layPath(a.plan))
  const p = tryObstacle(d.course, 'cave')?.part
  assert.ok(p)
  assert.equal(p.yaw, -90)
  assert.ok(Math.abs(p.z - 1) < 1e-8)
  assert.equal(
    tryObstacle(
      compile({
        ...d.hole,
        parts: d.hole.parts.map((p) => (p.kind === 'straight' ? { ...p, length: 2 } : p)),
      }),
      'cave',
    ),
    undefined,
  )
})
