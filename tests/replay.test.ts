import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compile, phaseAt } from '../src/course/geometry'
import { active, commit, createRound, seedFor, settle } from '../src/rules/match'
import { Archive, MAX_ARCHIVE_BYTES } from '../src/replay/archive'
import { Playback, Recorder, challengeRound, highlight, sample, trace } from '../src/replay/timeline'
import { step } from '../src/simulation/physics'
import { DT, daylightAt, windAt } from '../src/simulation/world'
import { Database } from '../src/storage/database'
import { original } from './helpers'

function record() {
  const h = original('kinderdijk')
  h.conditions.cycle = true
  const c = compile(h)
  const r = createRound('local', [h], [{ name: 'Rita', color: '#ffffff', pattern: 'star' }], c, 8053)
  r.seconds = 56
  r.tick = 120
  const shot = { yaw: 0, power: 0.61, tick: 120 }
  const s = commit(r, c, shot)!
  const tape = new Recorder(c, r, s, 4)
  const poses = [structuredClone(s.ball)]
  while (s.outcome === 'moving') {
    step(c, s)
    tape.append(s)
    poses.push(structuredClone(s.ball))
  }
  const clip = tape.finish(s)
  settle(r, s, r.serial)
  return { r, s, clip, c, poses }
}
test('Timeline preserves pose, rotation, sound, daylight, wind and moving parts without stepping the match', () => {
  const { r, s, clip, c, poses } = record()
  const frozen = structuredClone(r),
    p = new Playback(clip)
  const heard: typeof s.events = []
  for (let i = 0; i < poses.length; i++) {
    const { time, ball } = sample(clip, i)
    const b = poses[i]
    for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz'] as const)
      assert.ok(Math.abs(ball[k] - b[k]) < 0.000002)
    assert.ok(ball.q.every((v, n) => Math.abs(v - b.q[n]) < 1e-6))
    assert.ok(Math.abs(time.phases[0] - phaseAt(c.movers[0], time.tick * DT)) < 0.00005)
    assert.ok(Math.abs(time.daylight - daylightAt(c.hole.conditions, 56 + DT * i)) < 1e-6)
    assert.ok(Math.abs(time.wind.x - windAt(c.hole.conditions, s.seed, time.tick).x) < 1e-6)
  }
  p.slow = true
  for (let i = 0; i < 5000 && !p.done; i++) p.advance(1 / 40, (e) => heard.push(e))
  assert.ok(p.done)
  assert.deepEqual(heard, s.events)
  assert.deepEqual(r, frozen)
  assert.equal(trace(clip).length, poses.length)
})
test('Beat That Shot reuses the release clock and lie, keeping the original result intact', () => {
  const { r, s, clip, c } = record()
  const frozen = structuredClone(r)
  const trial = challengeRound(c, clip, 'Next')
  assert.deepEqual(active(trial).ball, clip.from)
  assert.equal(trial.tick, clip.shot.tick)
  assert.equal(trial.seconds, clip.seconds)
  assert.equal(seedFor(trial), clip.seed)
  const attempt = commit(trial, c, clip.shot)!
  while (attempt.outcome === 'moving') step(c, attempt)
  settle(trial, attempt, trial.serial)
  assert.equal(trial.stage, 'final')
  assert.deepEqual(attempt.ball, s.ball)
  assert.deepEqual(attempt.events, s.events)
  assert.deepEqual(r, frozen)
})
test('Favourites and the best recent shot survive eviction in a bounded archive without IndexedDB', async () => {
  const { clip } = record()
  let failed = false
  const archive = new Archive(
    new Database(() => {
      failed = true
    }),
  )
  await archive.open()
  const ace = {
    ...clip,
    id: 'excellent',
    stroke: 1,
    outcome: 'sunk' as const,
    events: [...clip.events, { ...clip.events[0], kind: 'bank' as const }],
  }
  assert.ok(highlight(ace).ace)
  archive.add(ace)
  assert.ok(archive.favorite(ace))
  for (let i = 1; i <= 203; i++)
    archive.add({
      ...clip,
      serial: i,
      recorded: clip.recorded + i,
      id: String(i),
      outcome: 'stopped',
      data: new Float32Array(20000),
    })
  assert.equal(archive.favorites[0], ace)
  assert.equal(archive.best(ace.roundId), ace)
  assert.ok(archive.bytes <= MAX_ARCHIVE_BYTES)
  assert.ok(failed)
})
