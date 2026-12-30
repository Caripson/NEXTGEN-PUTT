import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { readCourse } from '../src/course/format'
import { compile, R } from '../src/course/geometry'
import { inSweep } from '../src/course/sweep'
import { distance } from '../src/course/model'
import { commit, createRound, nextHole, resumeStroke, settle, total } from '../src/rules/match'
import { participant } from '../src/rules/setup'
import { HZ } from '../src/simulation/world'
import { MAX_TICKS, StepClock, step } from '../src/simulation/physics'
import { validateSave } from '../src/storage/rounds'
import log from '../docs/measurements/1.3/grand-tour.json'
import afterDrop from './fixtures/rio-drop.json'
import live from '../docs/measurements/1.3/live-tour.json'
import release from '../docs/measurements/1.3/final-score.json'

// Preserve the historical WebKit recording. Its 36th stroke stopped inside
// the Rio turnstile. Only after the new free drop do we switch to three
// replacement commands on the normal keyboard grid. Neither file ships.
const { holes } = readCourse(readFileSync('public/examples/grand-tour.ngputt.json', 'utf8'))
const courses = holes.map(compile)

function replay(record: typeof log, hz: number, interrupt: boolean, patch?: typeof afterDrop) {
  let round = createRound('tour', holes, [participant(0, 'Test')], courses[0], record.report[0].seed)
  const trace = []
  const penalties: string[] = []
  const drops: { id: string; stroke: number }[] = []
  const clock = new StepClock()
  for (const [index, course] of courses.entries()) {
    if (index) nextHole(round, course)
    const hole = record.report[index]
    assert.equal(hole.id, course.hole.id)
    assert.equal(hole.seed, round.seed)
    const commands = [...hole.shots]
    for (const { yaw, power, tick, outcome } of commands) {
      const before = structuredClone(round.seats[0])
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
      if (sim.outcome === 'water') {
        penalties.push(hole.id)
        assert.deepEqual(seat.ball, before.ball)
        assert.equal(seat.strokes, Math.min(8, before.strokes + 2))
      }
      if (sim.relief) {
        drops.push({ id: hole.id, stroke: seat.strokes })
        assert.ok(inSweep(course, sim.ball, 0.003))
        assert.ok(!inSweep(course, seat.ball))
        assert.deepEqual(seat.ball, sim.relief)
        if (patch) {
          assert.equal(hole.id, patch.id)
          assert.equal(seat.strokes, patch.after)
          assert.ok(inSweep(course, sim.ball))
          assert.ok(distance(sim.ball, seat.ball) > 1.4)
          const remaining = commands.length - seat.strokes
          assert.equal(remaining, patch.shots.length)
          commands.splice(seat.strokes, remaining, ...patch.shots)
        } else {
          // The ball went back to its own route with a full ball radius
          // to spare, even at the moving obstacle's closest approach.
          assert.ok(!inSweep(course, seat.ball, R), hole.id)
        }
      }
      trace.push({ ball: sim.ball, lie: seat.ball, events: sim.events, strokes: seat.strokes })
    }
    assert.deepEqual(round.scores[0][index], { strokes: hole.strokes, max: false })
  }
  assert.equal(holes.length, 18)
  assert.equal(record.sunk, 18)
  assert.equal(
    trace.length,
    record.report.reduce((n, h) => n + h.shots.length, 0),
  )
  assert.equal(total(round, 0), record.total)
  assert.equal(round.stage, 'final')
  assert.ok(validateSave(round, true))
  return { trace, drops, penalties }
}
test('Grand Tour with free relief in Rio keeps identical stops, lies, spin, events and scores on reload at 30/60/120 Hz', () => {
  const reference = replay(log, 120, false, afterDrop)
  assert.deepEqual(reference.drops, [{ id: afterDrop.id, stroke: afterDrop.after }])
  assert.equal(reference.trace.length, log.total)
  assert.deepEqual(replay(log, 60, false, afterDrop), reference)
  assert.deepEqual(replay(log, 30, true, afterDrop), reference)
})

test('Unedited keyboard round on Pages retains the same free drops, events and score at 30/60/120 Hz across reloads', () => {
  const reference = replay(live, 120, false)
  assert.deepEqual(reference.drops, [{ id: 'sun-vault', stroke: 1 }])
  for (const hz of [30, 60, 120]) assert.deepEqual(replay(live, hz, true), reference)
})

test('Tokyo and Rio restore the previous lie and charge just one penalty each in the released Pages round', () => {
  const reference = replay(release, 120, false)
  assert.deepEqual(reference.penalties, ['neon-cascade', 'sugarloaf'])
  assert.equal(reference.trace.length, 44)
  assert.equal(release.total, 46)
  for (const hz of [30, 60, 120]) assert.deepEqual(replay(release, hz, true), reference)
})
