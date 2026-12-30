import { test } from 'node:test'
import assert from 'node:assert/strict'
import { part, point } from '../src/course/model'
import { R } from '../src/course/geometry'
import { Archive } from '../src/replay/archive'
import { SnowHistory } from '../src/replay/snow'
import { Playback, Recorder } from '../src/replay/timeline'
import { commit, createRound } from '../src/rules/match'
import { classic } from '../src/rules/styles'
import { Database } from '../src/storage/database'
import { Flight } from '../src/replay/flight'
import { SnowTracks } from '../src/render/surfaces/tracks'
import { lane } from './helpers'

function putt(x = 0, y = 0) {
  const flight = new Flight()
  for (let tick = 0; tick <= 90; tick++) flight.write(tick, point(x, y + R, -tick * 0.05))
  return flight
}

// Decode the actual GPU texels before bilinear filtering.
function depth(tracks: SnowTracks, x: number, z: number) {
  const {
    grid,
    map: { image },
  } = tracks
  const i = Math.floor((x - grid.x) * grid.z * image.width)
  const j = Math.floor((z - grid.y) * grid.w * image.height)
  const k = 4 * (i + j * image.width)
  const d = image.data as Uint8Array
  return d[k] / 255
}

test('Snow preserves every stroke across turns, fireworks, instant replay and a long wait', () => {
  const c = lane()
  c.hole.conditions.weather = 'snow'
  const r = createRound('local', [c.hole, c.hole], [{ ...classic, name: 'Sam' }], c, 48)
  const history = new SnowHistory()
  const trail = new SnowTracks(c)
  const track = putt()
  history.begin(r, track)
  const draw = (cursor?: number) => trail.update(history.live(r, cursor)!)
  draw(80)
  for (let z = -0.05; z > -3.99; z -= 0.016) assert(depth(trail, 0, z) > 0.9)
  assert.equal(depth(trail, 0.14, -2), 0)
  assert.equal(depth(trail, 0, -4.2), 0)
  trail.map.clearUpdateRanges()
  draw(82)
  assert(trail.map.updateRanges.length > 0 && trail.map.updateRanges.length < 25)
  trail.map.clearUpdateRanges()
  const version = trail.map.version
  draw(82)
  assert.equal(trail.map.version, version)
  const final = putt(0.4)
  history.begin(r, final)
  draw(22)
  assert(depth(trail, 0, -4.4) > 0.91)
  assert(depth(trail, 0.4, -1) > 0.91)
  draw(final.length)
  const finished = trail.map.image.data.slice()
  trail.map.clearUpdateRanges()
  const upload = trail.map.version
  for (const t of [0.54, 0.805, 1.095, 2.56]) {
    final.coast = t
    draw(final.live(false, true, 0).cursor)
  }
  r.seconds += 300
  draw()
  assert.equal(trail.map.version, upload)
  assert.deepEqual(trail.map.image.data, finished)

  const s = commit(r, c, { yaw: 0, power: 0.31, tick: 0 })!
  const clip = new Recorder(c, r, s, 1).finish(s)
  const instant = new Playback(clip, true)
  trail.update(history.replay(instant, new Archive(new Database(() => {})), r)!)
  assert(depth(trail, 0, -1) > 0.91)
  assert.equal(depth(trail, 0.4, -1), 0)
  // Exit the replay early, after the simulation has already been released.
  draw()
  assert.deepEqual(trail.map.image.data, finished)
  const restored = new SnowTracks(c)
  restored.update(history.live(r)!)
  assert.deepEqual(restored.map.image.data, finished)
  assert.equal(history.live(structuredClone(r)), undefined)
  r.index++
  assert.equal(history.live(r), undefined)
})

test('Archived replays show only prior shots from this version of this hole', () => {
  const c = lane()
  c.hole.conditions.weather = 'snow'
  const r = createRound('quick', [c.hole], [{ ...classic, name: 'Sam' }], c, 48)
  const s = commit(r, c, { yaw: 0, power: 0.31, tick: 0 })!
  const first = new Recorder(c, r, s, 1).finish(s)
  const last = { ...first, id: 'last', serial: 4 }
  const archive = new Archive(new Database(() => {}))
  archive.add(first)
  archive.add({ ...first, id: 'other', serial: 2, holeIndex: 1 })
  archive.add({ ...first, id: 'edited', serial: 3, hole: { ...c.hole, revision: 2 } })
  archive.add(last)
  archive.add({ ...first, id: 'later', serial: 5 })
  const history = new SnowHistory()
  assert.deepEqual(history.replay(new Playback(last), archive)?.paths, [first, last])
  assert.deepEqual(history.replay(new Playback(first), archive)?.paths, [first])
  const saved = { ...r, serial: 4, pending: { ...r.pending!, serial: 4 } }
  const live = structuredClone(saved)
  const pending = putt()
  history.begin(live, pending)
  history.resume(live, saved, archive)
  assert.deepEqual(history.live(live)?.paths, [first, pending])
})

test('Rewinding across a previous track restores its original pressure, even at crossings', () => {
  const c = lane()
  const base = putt()
  const turn = new Flight()
  for (let i = 0; i <= 60; i++) turn.write(i, point(-1.5 + i * 0.05, R, -1))
  const trail = new SnowTracks(c)
  const paths = [base, turn]
  trail.update({ paths, cursor: 0 })
  const before = trail.map.image.data.slice()
  trail.update({ paths, cursor: 60 })
  assert(depth(trail, 0.9, -1) > 0.91)
  trail.update({ paths, cursor: 0 })
  assert.deepEqual(trail.map.image.data, before)
  assert.equal(trail.map.updateRanges.length, 0)
  trail.update({ paths: [base], cursor: 0 })
  assert(!trail.map.image.data.some(Boolean))
})

test('Skipping frames and seeking a replay in either direction leave only the elapsed shot', () => {
  const track = putt()
  const c = lane()
  const live = new SnowTracks(c),
    replay = new SnowTracks(c)
  for (const cursor of [0, 2, 43, 60]) live.update({ paths: [track], cursor })
  replay.update({ paths: [putt(0.35)], cursor: 51 })
  const seek = (cursor: number) => replay.update({ paths: [track], cursor })
  seek(60.2)
  assert.deepEqual(replay.map.image.data, live.map.image.data)
  assert.equal(depth(replay, 0.35, -1), 0)
  seek(10)
  assert(depth(replay, 0, -0.3) > 0.91)
  assert.equal(depth(replay, 0, -1), 0)
  seek(60)
  assert.deepEqual(replay.map.image.data, live.map.image.data)
  seek(0)
  assert(!replay.map.image.data.some(Boolean))
})

test('Tracks skip covered lanes, ponds and jumps, and reach the exposed bridge above', () => {
  for (const kind of ['bridge', 'tunnel', 'water'] as const) {
    const site = lane({}, [
      { ...part(kind, 'cover', 0, 1, kind === 'bridge' ? 1.5 : 0), length: 9, width: 3 },
    ])
    const trail = new SnowTracks(site)
    trail.update({ paths: [putt()], cursor: 47 })
    assert(!trail.map.image.data.some(Boolean), kind)
    if (kind === 'bridge') {
      trail.update({ paths: [putt(0, 1.5)], cursor: 47 })
      assert(depth(trail, 0, -1) > 0.91)
    }
  }
  const jump = putt()
  for (let tick = 16; tick <= 33; tick++) jump.data[tick * 3 + 1] += 0.15
  const trail = new SnowTracks(lane())
  trail.update({ paths: [jump], cursor: 60 })
  assert(depth(trail, 0, -0.6) > 0.9)
  assert.equal(depth(trail, 0, -1.2), 0)
  assert(depth(trail, 0, -2) > 0.9)
})
