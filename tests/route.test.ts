import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compile, socketsFor } from '../src/course/geometry'
import { envelope, distance, point, normalAngle, isTrack, type Part } from '../src/course/model'
import { readCourse, writeCourse } from '../src/course/format'
import { validate } from '../src/course/validate'
import { Draft, emptyHole } from '../src/editor/draft'
import { Sketch } from '../src/editor/sketch'
import { pathDefaults, planPath } from '../src/editor/route'
import { Navigation } from '../src/ai/navigation'
import { plan } from '../src/ai/planner'
import { nextLie, simulate, startBall } from '../src/simulation/physics'
import { shotSeed } from '../src/simulation/world'

const standard = pathDefaults(true)
const u = [point(-3, 0, 3), point(-3, 0, -4), point(3, 0, -4), point(3, 0, 4)]
function seams(pieces: Part[]) {
  const track = pieces.filter(isTrack)
  for (let i = 1; i < track.length; i++) {
    const prev = socketsFor(track[i - 1])[1],
      next = socketsFor(track[i])[0]
    assert.ok(distance(prev, next) < 1e-8)
    assert.ok(Math.abs(prev.y - next.y) < 1e-8)
    assert.ok(Math.abs(normalAngle(prev.yaw - next.yaw + 180)) < 1e-8)
    assert.ok(Math.abs(prev.width - next.width) < 1e-8)
  }
}
test('A four-tap U yields continuous ordinary parts, one revision, no waypoints and a playable imported AI course', () => {
  const d = new Draft(emptyHole('Hairpin'))
  const s = new Sketch(d.course, () => {})
  u.forEach((p) => s.add(p))
  assert.equal(s.plan.problem, undefined)
  assert.equal(s.plan.crossing, false)
  assert.equal(s.plan.pieces.length, 7)
  assert.ok(Math.abs(s.plan.length - (21 - 4 * 2.4 + Math.PI * 2.4)) < 1e-8)
  seams(s.plan.pieces)
  assert.equal(d.layPath(s.plan), true)
  const id = d.selected!.id
  assert.equal(d.hole.revision, 2)
  assert.equal(d.layPath(s.plan), false)
  assert.deepEqual(validate(d.hole), [])
  d.undo()
  assert.equal(d.hole.parts.length, 0)
  d.redo()
  assert.equal(d.selected!.id, id)
  const c = compile(readCourse(writeCourse(envelope([d.hole]))).holes[0])
  const nav = new Navigation(c)
  let ball = startBall(c)
  for (let i = 0; i < 8; i++) {
    const seed = shotSeed(775, 0, i)
    const { shot } = plan(nav, { seed, ball, level: 'Master', earliest: 139, person: 1 })
    const sim = simulate(c, ball, shot, seed)
    if (sim.outcome === 'sunk') return
    if (sim.outcome === 'stopped') ball = nextLie(sim)
  }
  assert.fail('Master could not finish the drawn U')
})
test('Left and right arcs, flat ends, an elevated round green and changing width do not introduce a step', () => {
  const pins = [point(), point(-5, 0.6, -6), point(2, 0.2, -12), point(1, 1, -22)]
  for (const width of [0.8, 1.8, 2.4, 4.2, 5])
    for (const round of [true, false]) {
      const result = planPath(pins, { ...standard, width, round, bank: true })
      assert.equal(result.problem, undefined)
      assert.ok(result.slope > 0 && result.slope <= 0.37)
      assert.equal(result.crossing, false)
      seams(result.pieces)
      const d = new Draft(emptyHole('Height'))
      d.layPath(result)
      assert.equal(d.course.tee.y, 0)
      assert.equal(d.course.cup.y, 1)
      assert.deepEqual(validate(d.hole), [])
      writeCourse(envelope([d.hole]))
    }
})
test('Invalid edits, grade, tight bends, overlong legs and part limits explain why preview cannot be committed', () => {
  const d = new Draft(emptyHole('Keep'))
  for (const [pins, problem] of [
    [[], 'start'],
    [[point()], 'finish'],
    [[point(), point(0, 0, -0.3)], 'short'],
    [[point(), point(0, 1.8, -3)], 'grade'],
    [[point(), point(0, 0, -3), point(1, 0, 5)], 'bend'],
    [[point(33), point(81)], 'bounds'],
    [[point(), point(46)], 'bounds'],
    [[point(), point(Number.NaN)], 'bounds'],
  ] as const) {
    const p = planPath(pins, standard)
    assert.equal(p.problem, problem)
    assert.equal(d.layPath(p), false)
  }
  assert.equal(planPath(u, standard, 6).problem, 'limit')
  assert.equal(planPath([point(), point(1.2)], { ...standard, round: true }).problem, 'green')
  assert.equal(d.hole.revision, 1)
})
test('Flat collisions raise a crossing warning, a raised section can pass overhead', () => {
  const route = [point(-6, 0, 6), point(6, 0, -6), point(-6, 0, -6), point(6, 0, 6)]
  assert.equal(planPath(route, standard).crossing, true)
  route[2].y = route[3].y = 1.6
  assert.equal(planPath(route, standard).crossing, false)
})
test('Joining a closed end matches its tangent and opens only the joined wall. Undo restores that wall and both markers', () => {
  const d = new Draft(emptyHole('Join'))
  d.layPath(planPath([point(1), point(2, 0, -5)], standard))
  const original = structuredClone(d.hole.parts)
  const s = new Sketch(d.course, () => {})
  const end = s.sockets[1]
  assert.equal(s.data.options.complete, false)
  s.add(end, end)
  s.add(point(4, 0, -11))
  s.options({ width: 4, surface: 'wood' })
  assert.equal(s.data.options.width, end.width)
  assert.equal(d.layPath(s.plan, s.data.join), true)
  assert.equal(d.hole.parts[1].walls, 7)
  assert.equal(d.hole.parts.at(-1)?.surface, 'wood')
  seams(d.hole.parts)
  assert.deepEqual(validate(d.hole), [])
  d.undo()
  assert.deepEqual(d.hole.parts, original)
})
test('Pin edits have their own undo and cancellation history until the sketch is applied', () => {
  const d = new Draft(emptyHole('Sketch'))
  const s = new Sketch(d.course, () => {})
  u.forEach((p) => s.add(p))
  s.begin(1)
  s.change({ x: 1.55 })
  s.change({ x: 1.75 })
  s.end(true)
  assert.deepEqual(s.data.pins, u)
  s.begin(1)
  s.change({ x: 1.55 })
  s.change({ x: 1.75 })
  s.end()
  s.undo()
  assert.deepEqual(s.data.pins, u)
  s.redo()
  assert.equal(s.data.pins[1].x, 1.75)
  s.undo()
  s.split()
  assert.equal(s.data.pins.length, 5)
  s.remove()
  assert.deepEqual(s.data.pins, u)
  assert.equal(d.canUndo, false)
})
