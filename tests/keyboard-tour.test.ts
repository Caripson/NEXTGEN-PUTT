import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { readCourse } from '../src/course/format'
import { compile } from '../src/course/geometry'
import { commit, createRound, nextHole, resumeStroke, settle, total } from '../src/rules/match'
import { participant } from '../src/rules/setup'
import { HZ } from '../src/simulation/world'
import { MAX_TICKS, StepClock, step } from '../src/simulation/physics'
import { validateSave } from '../src/storage/rounds'
import log from '../docs/measurements/1.3/grand-tour.json'

// Recorded in WebKit by tools/expedition-tour, using only keyboard input.
// There is no dependency from either the game or the planner on this trace.
const { holes } = readCourse(readFileSync('public/examples/grand-tour.ngputt.json', 'utf8'))
const courses = holes.map(compile)

function replay(hz: number, interrupt: boolean) {
  let round = createRound('tour', holes, [participant(0, 'Test')], courses[0], log.report[0].seed)
  const trace = []
  const clock = new StepClock()
  for (const [index, course] of courses.entries()) {
    if (index) nextHole(round, course)
    const hole = log.report[index]
    assert.equal(hole.id, course.hole.id)
    assert.equal(hole.seed, round.seed)
    for (const { yaw, power, tick, outcome } of hole.shots) {
      round.tick = tick
      const first = commit(round, course, { yaw, power, tick })
      assert.ok(first)
      const serial = round.serial
      if (interrupt) {
        // The animation is volatile. Only the accepted command is durable.
        for (let i = 0; i < 25 && first.outcome === 'moving'; i++) step(course, first)
        const restored: unknown = JSON.parse(JSON.stringify(round))
        assert.ok(validateSave(restored), hole.id)
        round = restored
      }
      const sim = interrupt ? resumeStroke(round, course) : first
      assert.ok(sim)
      let frames = 0
      while (sim.outcome === 'moving') {
        assert.ok(++frames <= Math.ceil((MAX_TICKS * hz) / HZ) + 1, hole.id)
        clock.advance(1 / hz, () => {
          if (sim.outcome === 'moving') step(course, sim)
        })
      }
      assert.equal(sim.outcome, outcome, hole.id)
      assert.ok(settle(round, sim, serial))
      assert.ok(!settle(round, sim, serial))
      trace.push({ ball: sim.ball, events: sim.events, strokes: round.seats[0].strokes })
    }
    assert.deepEqual(round.scores[0][index], { strokes: hole.strokes, max: false })
  }
  assert.equal(holes.length, 18)
  assert.equal(log.sunk, 18)
  assert.equal(trace.length, log.total)
  assert.equal(total(round, 0), log.total)
  assert.equal(round.stage, 'final')
  assert.ok(validateSave(round, true))
  return trace
}
test('Grand Tour keyboard round survives reloading every shot with identical positions, spin, events and scores at 30/60/120 Hz', () => {
  const reference = replay(120, false)
  assert.deepEqual(replay(60, false), reference)
  assert.deepEqual(replay(30, true), reference)
})
