import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { originals, expeditions } from '../src/course/catalog'
import { places } from '../src/course/model'
import { stance } from '../src/input/stance'
import { Navigation, clear } from '../src/ai/navigation'
import { compile, floorAt, R } from '../src/course/geometry'
import {
  direction,
  normalAngle,
  point,
  offset,
  distance,
  expeditionIds,
  originalIds,
  singleFlag,
  tourPlaces,
} from '../src/course/model'
import { readCourse } from '../src/course/format'
import { validate } from '../src/course/validate'
import { commit, createRound, nextHole, settle } from '../src/rules/match'
import { participant, Setup } from '../src/rules/setup'
import { destination } from '../src/rules/progression'
import rollout from './fixtures/rollout.json'
import { StepClock, step, simulate, startBall, MAX_TICKS } from '../src/simulation/physics'
import { original } from './helpers'
import fixture from './fixtures/expedition.json'

const holes = expeditionIds.map(original)
function pathLength(h: (typeof holes)[number]) {
  const c = compile(h)
  const path = new Navigation(c).route(c.tee)
  return path.slice(1).reduce((sum, p, i) => sum + distance(path[i], p), 0)
}
test('Expedition consists of nine distinct full-size editable courses with clear scenery', () => {
  const bundle = readCourse(readFileSync('public/examples/expedition.ngputt.json', 'utf8'))
  assert.deepEqual(bundle.holes, holes)
  assert.equal(holes.length, 9)
  assert.equal(places.length, 18)
  assert.deepEqual(new Set(originals.map((o) => o.place)), new Set(places))
  const all = readCourse(readFileSync('public/examples/grand-tour.ngputt.json', 'utf8'))
  assert.deepEqual(all.holes, originalIds.map(original))
  assert.equal(
    holes.reduce((n, h) => n + h.par, 0),
    45,
  )
  const longest = Math.max(...tourPlaces.map((id) => pathLength(original(id))))
  for (const [i, h] of holes.entries()) {
    assert.equal(h.id, expeditionIds[i])
    assert.equal(singleFlag(h), 10 + i)
    const c = compile(h)
    assert.deepEqual(validate(h, c), [], h.id)
    assert.equal(Math.round(pathLength(h)), expeditions[expeditionIds[i]].metres)
    assert.ok(pathLength(h) > 2.5 * longest, h.id)
    assert.ok(h.parts.length >= 40)
    for (const p of h.parts.filter((p) => p.kind === 'decor'))
      assert.equal(floorAt(c, p.x, p.z), undefined, h.id + ' ' + p.id + ' ' + p.decor)
    const solo = createRound('quick', [h], [participant(0, 'Test')], c, fixture.seed)
    const j: number = (i + 1) % holes.length
    assert.deepEqual(destination({ ...solo, stage: 'final' }), {
      kind: 'original',
      at: 9 + j,
      place: holes[j].id,
      automatic: true,
    })
  }
})
test('Local playlists, both competitions and the full 18 preserve the chosen order', () => {
  const all = originalIds.map(original)
  const local = new Setup(false, all, [], 'Player')
  local.mode = 'all'
  assert.equal(local.par, 72)
  assert.deepEqual(local.sequence, all)
  local.mode = 'expedition'
  local.selected = 9
  assert.deepEqual(local.sequence, holes)
  local.selected = 13
  assert.deepEqual(local.sequence, [...holes.slice(4), ...holes.slice(0, 4)])
  local.mode = 'nine'
  local.selected = 0
  assert.deepEqual(local.sequence, all.slice(0, 9))
  assert.equal(local.par, 27)
  for (const route of [holes, all, all.slice(0, 9)]) {
    const setup = new Setup(true, route, [], 'Player')
    for (let i = 0; i < route.length; i++) {
      setup.selected = i
      const expected = [...route.slice(i), ...route.slice(0, i)]
      assert.deepEqual(setup.sequence, expected)
      assert.equal(setup.hole, setup.sequence[0])
      assert.equal(new Set(setup.sequence).size, route.length)
    }
  }
})

function play(hz: number, alternate: boolean) {
  const courses = holes.map(compile)
  const r = createRound('tour', holes, [participant(0, 'Noor')], courses[0], fixture.seed)
  const records = []
  const clock = new StepClock()
  for (const [i, c] of courses.entries()) {
    if (i) nextHole(r, c)
    const choices = fixture.routes.filter((v) => v.id === c.hole.id)
    const { shots, route } = choices[alternate ? choices.length - 1 : 0]
    const touched = new Set<string>()
    let cups = 0,
      banks = 0,
      lands = 0
    for (const cmd of shots) {
      r.tick = cmd.tick
      const s = commit(r, c, cmd)
      assert.ok(s, route)
      let count = 0
      while (s.outcome === 'moving') {
        if (++count > hz * 20) assert.fail('stalled ' + route)
        clock.advance(1 / hz, () => {
          if (s.outcome !== 'moving') return
          step(c, s)
          const b = s.ball
          if (!b.ground) return
          const f = floorAt(c, b.x, b.z, b.y)
          if (f) touched.add(f.owner.layer ?? f.owner.id)
        })
      }
      assert.ok(['stopped', 'sunk'].includes(s.outcome), route + ' ' + s.outcome)
      assert.ok(settle(r, s, r.serial))
      assert.ok(!settle(r, s, r.serial))
      records.push({ ball: s.ball, events: s.events, score: r.seats[0].strokes, outcome: s.outcome })
      cups += s.events.filter((e) => e.kind === 'cup').length
      banks += s.events.filter((e) => e.kind === 'bank').length
      lands += s.events.filter((e) => e.kind === 'land').length
    }
    assert.equal(cups, 1, route)
    assert.ok(!r.seats[0].max && r.scores[0][i].strokes <= c.hole.par)
    if (route === 'Brass double') assert.ok(banks >= 2)
    if (route === 'Waterfall leap') assert.ok(lands > 0 && !touched.has('Hanging garden'))
    if (route === 'Hanging garden') assert.ok(touched.has(route))
    if (route === 'Across the moat') assert.ok(touched.has('Drawbridge') && touched.has('The moat'))
    if (route === 'Under and over') assert.ok(touched.has('Sky crossing') && touched.has('Black beach'))
    if (route === 'Sky jump') assert.ok(lands > 0 && !touched.has('Switch lane'))
    if (route === 'Switch lane') assert.ok(touched.has(route))
  }
  assert.equal(r.stage, 'final')
  return records
}
for (const alternate of [false, true])
  test(
    'Expedition at or below par with ordinary shot commands, 30/60/120 fps · ' +
      (alternate ? 'alternative routes' : 'main routes'),
    () => {
      const reference = play(120, alternate)
      for (const hz of [30, 60]) assert.deepEqual(play(hz, alternate), reference)
    },
  )

// Preserve the original lies from the slow rolls seen in paired testing.
// Earlier strokes can change as friction changes, so replay each directly.
test('Slow rolls on stone, steep bends and against a rail reach a legal resting position', () => {
  for (const { id, from, shot, seed } of rollout) {
    const c = compile(holes.find((h) => h.id === id)!)
    const s = simulate(c, { ...startBall(c), ...from }, shot, seed)
    assert.equal(s.outcome, 'stopped', id)
    assert.ok(s.age < MAX_TICKS)
    assert.ok(s.ball.ground && floorAt(c, s.ball.x, s.ball.z, s.ball.y))
    assert.ok(!s.events.some((e) => e.kind === 'fault'))
  }
})

test('The opening stance uses the current deck at the crossing and the pin on an open green', () => {
  const c = compile(original('aurora-pass'))
  const from = point(0, 0.26, -10.08)
  const over = point(0, 3.08, from.z)
  const lie = (p: typeof from) => point(p.x, p.y + R, p.z)
  assert.equal(stance(c, startBall(c)), c.tee.yaw)
  assert.ok(!clear(c, from, c.cup))
  for (const [floor, yaw] of [
    [from, 0],
    [over, -90],
  ] as const) {
    const aim = stance(c, lie(floor))
    assert.ok(Math.abs(normalAngle(aim - yaw)) < 9, String(aim))
    assert.ok(clear(c, floor, offset(floor, aim, 1.26)))
  }
  const adjacent = offset(c.cup, -125, 1.65)
  assert.equal(stance(c, lie(adjacent)), direction(adjacent, c.cup))
})
