import { test } from 'node:test'
import assert from 'node:assert/strict'
import { part, point } from '../src/course/model'
import { R } from '../src/course/geometry'
import { HZ } from '../src/simulation/world'
import { Flight } from '../src/replay/flight'
import { SnowTracks, refillSeconds } from '../src/render/surfaces/tracks'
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
  const i = Math.floor((x - grid.x) * grid.z)
  const j = Math.floor((z - grid.y) * grid.z)
  const k = 4 * (i + j * image.width)
  const d = image.data as Uint8Array
  const age = grid.w - (d[k] + d[k + 1] * 256 + d[k + 2] * 65536) / HZ
  return (d[k + 3] / 255) * Math.max(0, 1 - age / refillSeconds)
}

test('Snow tracks use the swept contact, survive turn changes, and fill with fresh powder at rest', () => {
  const trail = new SnowTracks(lane())
  const track = putt()
  trail.update(10, { track, cursor: 80 })
  for (let z = -0.05; z > -3.99; z -= 0.016) assert(depth(trail, 0, z) > 0.9)
  assert.equal(depth(trail, 0.14, -2), 0)
  assert.equal(depth(trail, 0, -4.2), 0)
  trail.map.clearUpdateRanges()
  trail.update(10 + 2 / HZ, { track, cursor: 82 })
  assert(trail.map.updateRanges.length > 0 && trail.map.updateRanges.length < 25)
  const version = trail.map.version
  trail.update(10 + 2 / HZ, { track, cursor: 82 })
  assert.equal(trail.map.version, version)
  trail.update(11, { track: putt(0.4), cursor: 22 })
  assert(depth(trail, 0, -1) > 0.88)
  assert(depth(trail, 0.4, -1) > 0.91)
  trail.update(10 + refillSeconds / 2)
  assert(Math.abs(depth(trail, 0, -2) - 0.5) < 0.065)
  trail.update(11 + refillSeconds)
  assert.equal(depth(trail, 0, -1), 0)
  assert.equal(depth(trail, 0.4, -1), 0)
})

test('Skipping frames and seeking a replay in either direction leave only the elapsed shot', () => {
  const track = putt()
  const c = lane()
  const live = new SnowTracks(c),
    replay = new SnowTracks(c)
  for (const cursor of [0, 2, 43, 60]) live.update(675 + cursor / HZ, { track, cursor })
  replay.update(674, { track: putt(0.35), cursor: 51 })
  const seek = (cursor: number) => replay.update(675 + cursor / HZ, { track, cursor }, true)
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
    trail.update(4, { track: putt(), cursor: 47 })
    assert(!trail.map.image.data.some(Boolean), kind)
    if (kind === 'bridge') {
      trail.update(6, { track: putt(0, 1.5), cursor: 47 })
      assert(depth(trail, 0, -1) > 0.91)
    }
  }
  const jump = putt()
  for (let tick = 16; tick <= 33; tick++) jump.data[tick * 3 + 1] += 0.15
  const trail = new SnowTracks(lane())
  trail.update(4, { track: jump, cursor: 60 })
  assert(depth(trail, 0, -0.6) > 0.9)
  assert.equal(depth(trail, 0, -1.2), 0)
  assert(depth(trail, 0, -2) > 0.9)
})
