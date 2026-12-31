import assert from 'node:assert/strict'
import { test } from 'node:test'
import { R, compile, phaseAt } from '../src/course/geometry'
import { active, commit, createRound, seedFor, settle } from '../src/rules/match'
import { Archive, MAX_ARCHIVE_BYTES } from '../src/replay/archive'
import { pack, summaries, unpack, type PackedHole } from '../src/replay/packed'
import { golfer } from '../src/online/protocol'
import { colors } from '../src/rules/styles'
import {
  Playback,
  Recorder,
  challengeRound,
  highlight,
  interpolateBall,
  sample,
  trace,
  type Clip,
} from '../src/replay/timeline'
import { launch, startBall, step } from '../src/simulation/physics'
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
test('A fast level putt rolls exactly one turn per circumference, including between ticks', () => {
  const hole = original('tylosand')
  hole.conditions.wind = 0
  const c = compile(hole)
  const s = launch(c, startBall(c), { yaw: 0, power: 1, tick: 0 }, 7)
  for (let i = 0; i < 21; i++) {
    const from = structuredClone(s.ball)
    step(c, s)
    for (const t of [0, 0.13, 0.25, 0.58, 0.875, 1]) {
      const b = interpolateBall(from, s.ball, t)
      const angle = (b.z - c.tee.z) / R
      assert.ok(Math.abs(b.y - c.tee.y - R) < 1e-10)
      assert.ok(Math.abs(b.q[0] - Math.sin(angle / 2)) < 1e-10)
      assert.ok(Math.abs(b.q[3] - Math.cos(angle / 2)) < 1e-10)
      assert.ok(Math.abs(b.omegaX * R * DT - (s.ball.z - from.z)) < 1e-10)
    }
  }
})

test('A replay seek shows the live rotation and centre at the same fraction of each tick', () => {
  const { clip, poses } = record()
  for (let i = poses.length - 2; i >= 0; i--) {
    const t = (i % 7) / 7
    const live = interpolateBall(poses[i], poses[i + 1], t)
    const { ball } = sample(clip, i + t)
    assert.ok(live.q.every((v, n) => Math.abs(v - ball.q[n]) < 1e-6))
    for (const k of ['x', 'y', 'z'] as const) assert.ok(Math.abs(live[k] - ball[k]) < 2e-6)
    for (const k of ['omegaX', 'omegaY', 'omegaZ'] as const)
      assert.ok(Math.abs(live[k] - ball[k]) < 5e-5)
    assert.ok(Math.abs(Math.hypot(...ball.q) - 1) < 1e-12)
  }
})

test('A sign change in the recorded quaternion does not spin a stationary ball', () => {
  const c = compile(original('tylosand'))
  const a = startBall(c)
  const b = startBall(c)
  b.q = [0, 0, 0, -1]
  const middle = interpolateBall(a, b, 0.5)
  assert.deepEqual(middle.q, a.q)
  assert.equal(Math.hypot(middle.omegaX, middle.omegaY, middle.omegaZ), 0)
  assert.deepEqual(b.q, [0, 0, 0, -1])
})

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
test('Saved online putts and challenges keep the exact printed ball and its final rotation', () => {
  const { c, clip, poses } = record()
  const player = golfer({ name: 'Rita', avatar: 2, color: colors[1] })
  const book: PackedHole = { id: 'one', kind: 'replay-hole-v1', hole: clip.hole, shots: [] }
  assert.ok(pack(book, { ...clip, mode: 'online', player }))
  const saved = structuredClone(book)
  const replay = unpack(saved, summaries(saved)[0])
  assert.ok(replay)
  assert.deepEqual(replay.player, player)
  const rotation = sample(replay, replay.length).ball.q
  assert.ok(rotation.every((v, i) => Math.abs(v - poses.at(-1)!.q[i]) < 1e-6))
  const trial = challengeRound(c, replay, 'Next')
  assert.deepEqual(trial.players[0], { ...player, name: 'Next' })
  assert.equal(challengeRound(c, clip, 'Next').players[0].avatar, undefined)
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

test('match reels group by hole and committed order, retaining incomplete and legacy matches', async () => {
  const { clip } = record()
  const archive = new Archive(new Database(() => {}))
  await archive.open()
  const shots = [1, 2, 3, 4].map((serial) => ({
    ...clip,
    id: 'round-' + serial,
    roundId: 'round',
    serial,
    recorded: clip.recorded + 10 - serial,
    holeIndex: serial <= 2 ? 0 : 1,
    completed: serial === 4,
  }))
  archive.add({ ...clip, id: 'legacy', roundId: 'legacy', holeIndex: undefined })
  for (const shot of [shots[3], shots[0], shots[2]]) archive.add(shot)
  assert.equal(archive.matches[0].complete, false)
  archive.add(shots[1])
  const [whole, older] = archive.matches
  assert.ok(whole.complete)
  assert.deepEqual(
    whole.clips.map((c) => c.serial),
    [1, 2, 3, 4],
  )
  assert.deepEqual(
    whole.chapters.map((c) => c.clips.map((v) => v.serial)),
    [
      [1, 2],
      [3, 4],
    ],
  )
  assert.equal(older.complete, false)
  const p = new Playback(shots[0], false, { reel: whole, index: 0 })
  p.seek(shots[0].length)
  p.advance(0.35, () => {})
  assert.equal(p.advanceTo, undefined)
  p.paused = true
  p.advance(2, () => {})
  assert.equal(p.advanceTo, undefined)
  p.paused = false
  p.advance(0.5, () => {})
  assert.equal(p.advanceTo, 1)
  p.seek(0)
  assert.equal(p.advanceTo, undefined)
  const last = new Playback(shots[3], false, { reel: whole, index: 3 })
  last.seek(shots[3].length)
  last.advance(2, () => {})
  assert.equal(last.advanceTo, undefined)
})

test('a long match keeps its first shot through compaction, reload, starring and un-starring', async () => {
  const { clip } = record()
  const db = new Database(() => {})
  const archive = new Archive(db)
  await archive.open()
  const count = 216
  for (let serial = 1; serial <= count; serial++)
    archive.add({
      ...clip,
      id: 'long-' + serial,
      roundId: 'long',
      serial,
      holeIndex: Math.floor((serial - 1) / 12),
      completed: serial === count,
      recorded: clip.recorded + serial,
    })
  assert.ok(archive.bytes <= MAX_ARCHIVE_BYTES)
  assert.ok(archive.matches[0].complete)
  const rows = await db.all<Clip | PackedHole>('replays')
  assert.ok(rows.length <= 160)
  const packed = rows.find((item): item is PackedHole => 'kind' in item)!
  assert.ok(packed.shots.length > 0)
  const restored = new Archive(db)
  await restored.open()
  const [match] = restored.matches
  assert.ok(match.complete)
  assert.equal(match.clips.length, count)
  assert.equal(match.chapters.length, 18)
  const first = match.clips[0]
  assert.equal(first.data.length, 0)
  assert.deepEqual(restored.playable(first)?.data, clip.data)
  const summary = summaries(packed)[0]
  assert.deepEqual(unpack(packed, summary)?.data, clip.data)
  packed.shots[0].samples++
  assert.equal(unpack(packed, summary), undefined)
  assert.ok(restored.favorite(first))
  const stars = new Archive(db)
  await stars.open()
  assert.equal(stars.favorites.length, 1)
  assert.deepEqual(stars.favorites[0].data, clip.data)
  assert.equal(stars.matches[0].clips.length, count)
  assert.ok(stars.favorite(stars.favorites[0]))
  const again = new Archive(db)
  await again.open()
  assert.ok(again.matches[0].complete)
  assert.equal(again.favorites.length, 0)
  assert.deepEqual(again.playable(again.matches[0].clips[0])?.data, clip.data)
})

test('without history even a large match stays in the tab apart from an explicit star', async () => {
  const { clip } = record()
  const db = new Database(() => {})
  const archive = new Archive(db, () => false)
  await archive.open()
  for (let serial = 1; serial <= 165; serial++)
    archive.add({
      ...clip,
      id: 'private-' + serial,
      roundId: 'private',
      serial,
      completed: serial === 165,
      holeIndex: Math.floor((serial - 1) / 32),
    })
  const [match] = archive.matches
  assert.ok(match.complete)
  assert.equal((await db.all('replays')).length, 0)
  assert.ok(archive.favorite(match.clips[0]))
  const stored = await db.all<Clip>('replays')
  assert.equal(stored.length, 1)
  assert.equal(stored[0].favorite, true)
  assert.deepEqual(stored[0].data, clip.data)
})
