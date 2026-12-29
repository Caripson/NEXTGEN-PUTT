import assert from 'node:assert/strict'
import { test } from 'node:test'
import { R, compile, floorAt, patchAt, planeY } from '../src/course/geometry'
import { originalIds, tourPlaces } from '../src/course/model'
import { pars, titles } from '../src/course/catalog'
import { validate } from '../src/course/validate'
import { commit, createRound, nextHole, settle } from '../src/rules/match'
import {
  MAX_TICKS,
  StepClock,
  simulate,
  startBall,
  step,
  type PhysicsEvent,
} from '../src/simulation/physics'
import { original } from './helpers'
import fixture from './fixtures/tour.json'

const holes = tourPlaces.map(original)
test('The ordinary importer accepts all nine editable originals, par 27', () => {
  assert.equal(holes.length, 9)
  assert.deepEqual(
    holes.map((h) => h.name),
    titles,
  )
  assert.deepEqual(
    holes.map((h) => h.par),
    pars,
  )
  assert.equal(
    holes.reduce((n, h) => n + h.par, 0),
    27,
  )
  for (const h of holes) assert.deepEqual(validate(h), [], h.name)
})

function play(fps: number, alternate: boolean) {
  const courses = holes.map(compile)
  const r = createRound(
    'tour',
    holes,
    [{ name: 'Ada', color: '#ffffff', pattern: 'classic' }],
    courses[0],
    fixture.seed,
  )
  const clock = new StepClock()
  const results = []
  for (const [index, c] of courses.entries()) {
    if (index) nextHole(r, c)
    const choices = fixture.routes.filter((d) => d.index === index)
    const { shots, route } = choices[alternate ? choices.length - 1 : 0]
    const touched = new Set<string>(),
      events: PhysicsEvent[] = []
    let crossedOuterGap = false,
      inSand = false
    for (const cmd of shots) {
      r.tick = cmd.tick
      const s = commit(r, c, cmd)
      assert.ok(s, route)
      let frames = 0
      while (s.outcome === 'moving') {
        if (frames++ > 20 * fps) assert.fail('stalled ' + route)
        clock.advance(1 / fps, () => {
          if (s.outcome !== 'moving') return
          step(c, s)
          const b = s.ball,
            f = floorAt(c, b.x, b.z, b.y)
          if (f && b.ground) touched.add(f.owner.id)
          if (b.surface === 'sand') inSand = true
          if (b.ground && b.x > 5.08 && Math.abs(b.z + 5.15) <= 0.08) crossedOuterGap = true
        })
      }
      assert.ok(settle(r, s, r.serial))
      assert.ok(!settle(r, s, r.serial))
      assert.ok(s.outcome === 'sunk' || s.outcome === 'stopped', route)
      results.push({
        route,
        ball: s.ball,
        events: s.events,
        score: r.seats[0].strokes,
        outcome: s.outcome,
      })
      events.push(...s.events)
    }
    assert.ok(r.seats[0].done && !r.seats[0].max, route)
    assert.ok(r.scores[0][index].strokes <= c.hole.par, route)
    assert.equal(events.filter((e) => e.kind === 'cup').length, 1)
    if (route === 'jump' || route === 'diagonal drop') assert.ok(events.some((e) => e.kind === 'land'))
    if (route === 'safe jetty' || route === 'rooftop slope')
      assert.ok(!events.some((e) => e.kind === 'land'))
    if (route === 'safe jetty') assert.ok(touched.has('p9') && !touched.has('p6'))
    if (route === 'jump') assert.ok(touched.has('p6') && !touched.has('p9'))
    if (route === 'lower crossing') assert.ok(touched.has('p11') && !touched.has('p6'))
    if (route === 'upper bridge') assert.ok(touched.has('p6') && !touched.has('p11'))
    if (route === 'sheltered path' || route === 'side channel')
      assert.ok(touched.has('p4') && !touched.has('p6'))
    if (route === 'brass bank')
      assert.ok(events.some((e) => e.kind === 'bank' && e.material === 'brass'))
    if (route === 'boathouse layup' || route === 'desert detour') {
      assert.equal(events.filter((e) => e.kind === 'bank').length, 0)
      assert.equal(shots.length, 2)
    }
    if (route === 'desert detour') assert.ok(crossedOuterGap && !inSand)
    if (route === 'canyon banks')
      assert.ok(events.filter((e) => e.kind === 'bank' && e.material === 'brass').length >= 2)
  }
  assert.equal(r.stage, 'final')
  return results
}
for (const alternate of [false, true])
  test(
    'Tour under par at 30, 60 and 120 fps, identical scores, poses and events · ' +
      (alternate ? 'detours' : 'shortcuts'),
    () => {
      const reference = play(120, alternate)
      for (const hz of [30, 60]) assert.deepEqual(play(hz, alternate), reference)
    },
  )

test('Every original keeps decorative prop centres outside the playable lanes', () => {
  for (const hole of holes) {
    const c = compile(hole)
    for (const p of hole.parts.filter((p) => p.kind === 'decor')) {
      assert.equal(floorAt(c, p.x, p.z), undefined, hole.id + ' ' + p.id + ' ' + p.decor)
    }
  }
})

test('3,360 tee shots finish once with a finite pose and a playable lie after every stop', () => {
  const endEvents = new Set(['fault', 'stop', 'cup', 'splash', 'out'])
  for (const hole of originalIds.map(original)) {
    const c = compile(hole)
    const start = startBall(c)
    for (let dir = 0; dir < 24; dir++) {
      for (const power of [0.035, 0.24, 0.49, 0.73, 1]) {
        for (const tick of [0, 391]) {
          const shot = { yaw: c.tee.yaw + dir * 15, power, tick }
          const seed = 2026 + dir * 959 + tick
          const s = simulate(c, start, shot, seed)
          const b = s.ball
          const scenario = JSON.stringify({ hole: hole.id, shot, seed })
          assert.notEqual(s.outcome, 'fault', scenario)
          assert.ok(s.age <= MAX_TICKS, scenario)
          assert.equal(s.events.filter((e) => endEvents.has(e.kind)).length, 1, scenario)
          assert.ok([b.x, b.y, b.z, ...b.q].every(Number.isFinite), scenario)
          assert.ok(Math.abs(Math.hypot(...b.q) - 1) < 1e-8, scenario)
          if (s.outcome !== 'stopped') continue
          const floor = floorAt(c, b.x, b.z, b.y)
          assert.ok(floor, scenario)
          assert.ok(Math.abs(planeY(floor, b.x, b.z) + R - b.y) < 0.003, scenario)
          assert.notEqual(patchAt(c, b.x, b.y - R, b.z)?.kind, 'water', scenario)
        }
      }
    }
  }
})
