import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { readCourse } from '../src/course/format'
import { compile } from '../src/course/geometry'
import { inSweep } from '../src/course/sweep'
import { distance } from '../src/course/model'
import { commit, createRound, nextHole, resumeStroke, settle, total } from '../src/rules/match'
import { participant } from '../src/rules/setup'
import { HZ } from '../src/simulation/world'
import { MAX_TICKS, StepClock, step } from '../src/simulation/physics'
import { validateSave } from '../src/storage/rounds'
import log from '../docs/measurements/1.3/grand-tour.json'
import afterDrop from './fixtures/rio-drop.json'

// Preserve the historical WebKit recording. Its 36th stroke stopped inside
// the Rio turnstile. Only after the new free drop do we switch to three
// replacement commands on the normal keyboard grid. Neither file ships.
const { holes } = readCourse(readFileSync('public/examples/grand-tour.ngputt.json', 'utf8'))
const courses = holes.map(compile)

function replay(hz: number, interrupt: boolean) {
  let round = createRound('tour', holes, [participant(0, 'Test')], courses[0], log.report[0].seed)
  const trace = []
  let redirects = 0
  const clock = new StepClock()
  for (const [index, course] of courses.entries()) {
    if (index) nextHole(round, course)
    const hole = log.report[index]
    assert.equal(hole.id, course.hole.id)
    assert.equal(hole.seed, round.seed)
    const commands = [...hole.shots]
    for (const { yaw, power, tick, outcome } of commands) {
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
      const seat = round.seats[0]
      if (sim.relief) {
        assert.equal(hole.id, afterDrop.id)
        assert.equal(seat.strokes, afterDrop.after)
        assert.ok(inSweep(course, sim.ball))
        assert.ok(!inSweep(course, seat.ball))
        assert.ok(distance(sim.ball, seat.ball) > 1.4)
        assert.deepEqual(seat.ball, sim.relief)
        const remaining = commands.length - seat.strokes
        assert.equal(remaining, afterDrop.shots.length)
        commands.splice(seat.strokes, remaining, ...afterDrop.shots)
        redirects++
      }
      trace.push({ ball: sim.ball, lie: seat.ball, events: sim.events, strokes: seat.strokes })
    }
    assert.deepEqual(round.scores[0][index], { strokes: hole.strokes, max: false })
  }
  assert.equal(redirects, 1)
  assert.equal(holes.length, 18)
  assert.equal(log.sunk, 18)
  assert.equal(trace.length, log.total)
  assert.equal(total(round, 0), log.total)
  assert.equal(round.stage, 'final')
  assert.ok(validateSave(round, true))
  return trace
}
test('Grand Tour with free relief in Rio keeps identical stops, lies, spin, events and scores on reload at 30/60/120 Hz', () => {
  const reference = replay(120, false)
  assert.deepEqual(replay(60, false), reference)
  assert.deepEqual(replay(30, true), reference)
})
