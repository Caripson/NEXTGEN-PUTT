import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compile, phaseAt } from '../src/course/geometry'
import { tourPlaces } from '../src/course/model'
import { firstLie, studyShot } from '../src/editor/study'
import { sample } from '../src/replay/timeline'
import { nextLie, simulate } from '../src/simulation/physics'
import { DT, shotSeed, windAt } from '../src/simulation/world'
import { original } from './helpers'
import fixture from './fixtures/tour.json'

test('Studio predicts the ordinary commands on all nine holes, preserving banks, phases and rest positions', () => {
  let ramps = 0,
    banks = 0,
    stops = 0
  for (const { index, shots } of fixture.routes) {
    const h = original(tourPlaces[index])
    const c = compile(h)
    const snapshot = structuredClone(h)
    const seed = 2026
    let lie = firstLie(c)
    for (const shot of shots) {
      const params = structuredClone({ lie, shot, seed })
      const test = studyShot(c, params)
      assert.deepEqual(params, { lie, shot, seed })
      const launchSeed = shotSeed(seed, 0, lie.strokes)
      const normal = simulate(c, lie.ball, shot, launchSeed)
      assert.equal(test.clip.seed, launchSeed)
      assert.equal(test.clip.outcome, normal.outcome)
      assert.deepEqual(test.clip.events, normal.events)
      assert.equal(test.clip.length, normal.age)
      assert(Math.abs(test.next.seconds - (lie.seconds + (shot.tick + normal.age) * DT)) < 1e-10)
      if (normal.outcome === 'stopped' || normal.outcome === 'sunk') {
        assert.deepEqual(test.next.ball, nextLie(normal))
        stops++
      }
      const mid = Math.floor(test.clip.length * 0.53)
      const scene = sample(test.clip, mid)
      const tick = shot.tick + mid
      assert.equal(scene.time.tick, tick)
      assert(Math.abs(scene.time.wind.x - windAt(h.conditions, launchSeed, tick).x) < 1e-5)
      for (const [i, p] of c.movers.entries())
        assert(Math.abs(scene.time.phases[i] - phaseAt(p, tick * DT)) < 0.0004)
      const { line, metres, airborne } = test.track
      assert.equal(line[0].frame, 0)
      assert.equal(line.at(-1)?.frame, normal.age)
      assert.equal(line.at(-1)?.z, normal.ball.z)
      assert(metres > 0)
      if (airborne > 0.026) ramps++
      banks += test.track.banks
      lie = test.next
      if (test.done) break
    }
    assert.deepEqual(c.hole, snapshot)
  }
  assert(ramps > 0 && banks > 0 && stops >= 14)
})
test('Study never verifies a draft. It carries a water penalty and caps the score exactly like play', () => {
  const c = compile(original('krabi'))
  const from = firstLie(c)
  let current = from
  for (let i = 0; i < 4; i++) {
    const result = studyShot(c, { lie: current, shot: { yaw: 0, power: 0.6, tick: 120 }, seed: 2026 })
    assert.equal(result.clip.outcome, 'water')
    assert.deepEqual(result.next.ball, from.ball)
    assert.equal(result.next.strokes, (i + 1) * 2)
    assert.equal(result.done, i === 3)
    current = result.next
  }
  assert.equal(from.strokes, 0)
  assert.throws(() => studyShot(c, { lie: current, shot: { yaw: 0, power: 0.9, tick: 120 }, seed: 0 }))
})
test('A direct putt in the lab stops the sequence for a holed ball and retains the actual trail', () => {
  const c = compile(original('tylosand'))
  const s = studyShot(c, { lie: firstLie(c), shot: fixture.routes[0].shots[0], seed: fixture.seed })
  assert.equal(s.clip.outcome, 'sunk')
  assert.equal(s.next.strokes, 1)
  assert(s.done)
  assert.equal(s.track.revision, c.hole.revision)
  assert.equal(s.clip.events.at(-1)?.kind, 'cup')
})
