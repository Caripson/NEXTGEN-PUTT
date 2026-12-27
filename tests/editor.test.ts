import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compile, socketsFor, trackSection } from '../src/course/geometry'
import { envelope, point } from '../src/course/model'
import { writeCourse, readCourse } from '../src/course/format'
import { validate } from '../src/course/validate'
import { Draft, copyOf, emptyHole } from '../src/editor/draft'
import { template } from '../src/editor/templates'
import { Database } from '../src/storage/database'
import { Library } from '../src/storage/courses'
import { simulate, startBall } from '../src/simulation/physics'
import { original } from './helpers'

test('Originals can be copied, edited, dragged as a unit and restored without changing the source', () => {
  const krabi = original('krabi')
  const baseline = JSON.stringify(krabi)
  const d = new Draft(copyOf(krabi, 'Last Light II'))
  const cup = d.course.cup
  d.select(cup.id)
  d.begin()
  d.move(0.14, -13.68)
  d.move(0.42, -13.41)
  d.move(0.85, -13.25)
  d.finish()
  const x = d.selected!.x
  assert.ok(Math.abs(x - 0.85) < 1e-8)
  d.undo()
  assert.equal(d.course.cup.x, cup.x)
  assert.equal(d.canUndo, false)
  d.redo()
  assert.equal(d.selected!.x, x)
  d.add('gate', point(0, 0, -3.38), undefined, { speed: 68 })
  d.conditions({ wind: 4.7, bearing: 127 })
  assert.equal(d.course.movers.length, 1)
  assert.equal(d.course.hole.conditions.wind, 4.7)
  const imported = readCourse(writeCourse(envelope([d.hole]))).holes[0]
  assert.deepEqual(imported, d.hole)
  assert.equal(JSON.stringify(krabi), baseline)
  assert.notEqual(imported.id, krabi.id)
  assert.ok(!validate(imported).some((i) => i.fatal))
})
test('Studio connectors align position, direction and elevation across a bridge and a turn', () => {
  const d = new Draft(emptyHole('Overpass'))
  const a = d.add('straight', point(1, 0, 2), undefined, { rise: 1.55, yaw: 46 })!
  const b = d.add('curve', point(), socketsFor(a)[1])!
  const end = socketsFor(b)[1]
  const c = d.add('bridge', point(), end)!
  assert.ok(Math.abs(c.x - end.x) < 1e-9 && Math.abs(c.z - end.z) < 1e-9)
  assert.equal(c.y, 1.55)
  assert.equal(c.yaw, 136)
  const count = d.hole.parts.length
  d.duplicate()
  d.rotate(30)
  d.mirror()
  assert.equal(d.hole.parts.length, count + 1)
  d.remove()
  assert.equal(d.hole.parts.length, count)
})
test('New tee pad and a cup make a playable course. Invalid placements are flagged.', () => {
  const d = new Draft(emptyHole('Tiny island'))
  assert.ok(validate(d.hole).some((i) => i.key === 'oneTee'))
  d.add('tee', point())
  d.add('cup', point(0, 0, -2.14))
  assert.ok(!validate(d.hole).some((i) => i.fatal))
  const s = simulate(d.course, startBall(d.course), { power: 0.26, tick: 0, yaw: 0 })
  assert.equal(s.outcome, 'sunk')
  d.move(7, 7)
  assert.equal(validate(d.hole).find((i) => i.key === 'outside')?.id, d.selected?.id)
  d.undo()
  assert.equal(d.course.cup.x, 0)
})
test('Successful proof survives a rename, but not a wind, geometry or material edit', () => {
  const d = new Draft(original('tylosand'))
  const shot = { yaw: -0.34, power: 0.57, tick: 120 }
  assert.equal(simulate(d.course, startBall(d.course), shot).outcome, 'sunk')
  d.verify('J', 1, [{ ...shot, power: 0.1 }])
  assert.equal(d.verified, false)
  d.verify('J', 1, [shot, shot])
  assert.equal(d.verified, false)
  d.verify('J', 1, [shot])
  d.title('Short course')
  assert.ok(d.verified)
  d.conditions({ wind: 6 })
  assert.ok(!d.verified)
  d.undo()
  assert.ok(d.verified)
  d.select(d.course.cup.id)
  d.move(0.2, -10.65)
  assert.ok(!d.verified)
  d.undo()
  d.select(d.hole.parts.find((p) => p.kind === 'hill')!.id)
  d.edit({ surface: 'sand' })
  assert.ok(!d.verified)
})
test('All templates pass validation and U-turn ends further back than its tee', () => {
  for (const name of ['line', 'bend', 'jump', 'u'] as const) {
    const c = compile(template('Example', name))
    assert.ok(!validate(c.hole, c).some((i) => i.fatal))
    if (name === 'u') {
      assert.ok(c.cup.z > c.tee.z)
      const curve = c.hole.parts[2]
      assert.ok(trackSection(curve, 0.5).center.z < c.tee.z)
    }
  }
})
test('No IndexedDB keeps drafts, previous versions, repeated imports and ordered lists in memory', async () => {
  let failed = false
  const lib = new Library(
    new Database(() => {
      failed = true
    }),
  )
  const h = original('tylosand'),
    k = original('krabi')
  await lib.open()
  const payload = writeCourse(envelope([h, k, h], 'Friends'))
  const file = { size: payload.length, text: async () => payload }
  const a = await lib.importFile(file)
  const b = await lib.importFile(file)
  assert.equal(failed, true)
  assert.equal(lib.holes.length, 6)
  assert.notEqual(a.holes[0].id, b.holes[0].id)
  assert.deepEqual(
    a.list?.holes.map((h) => h.name),
    [h.name, k.name, h.name],
  )
  const d = new Draft(a.holes[0])
  d.par(5)
  await lib.save(d.data)
  assert.equal(lib.find(d.hole.id)?.history[0].hole.par, 2)
  assert.equal(a.list?.holes[0].par, 2)
  await lib.open()
  assert.equal(lib.holes.length, 6)
})
test('A snapped round green joins along an open chord wide enough for a rolling ball', () => {
  const d = new Draft(emptyHole('Wide mouth'))
  d.add('tee', point())
  const start = d.hole.parts.find((p) => p.kind === 'straight')!
  const green = d.add('green', point(), socketsFor(start)[1])!
  d.add('cup', point(green.x, green.y, green.z))
  assert.deepEqual(validate(d.hole), [])
  const shot = simulate(d.course, startBall(d.course), { yaw: 8, power: 0.43, tick: 60 })
  assert.ok(shot.ball.z < -3.4 && shot.outcome === 'stopped')
})
