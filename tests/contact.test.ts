import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { R, type Course } from '../src/course/geometry'
import { part, point } from '../src/course/model'
import { contactCapacity, displace } from '../src/render/particles/contact'
import { fragments } from '../src/render/particles/fragments'
import { Flight, type Motion } from '../src/replay/flight'
import { lane } from './helpers'

function rolling(y = 0, step = 0.058) {
  const track = new Flight()
  for (let i = 0; i < 140; i++) track.write(i, point(0, y + R, -i * step))
  return { track, cursor: 51.5 }
}
function seen(c: Course, motion: Motion) {
  const values: Parameters<Parameters<typeof displace>[2]>[] = []
  displace(c, motion, (...p) => values.push(p))
  assert(values.length <= contactCapacity)
  return values
}

test('Beads leave an exposed deck and never form over an air gap, a pond, inside a tunnel or under a bridge', () => {
  const flight = rolling()
  const c = lane({ surface: 'wood' })
  assert.deepEqual(seen(c, flight), [])
  c.hole.conditions.weather = 'rain'
  const beads = seen(c, flight)
  assert(beads.length > 10)
  assert(beads.every(([kind, , y]) => kind === 'bead' && y > 0 && y < 0.15))
  assert(beads.some(([, x]) => x < -0.045) && beads.some(([, x]) => x > 0.045))
  assert.deepEqual(seen(c, rolling(0.12)), [])
  assert.deepEqual(seen(c, rolling(0, 0.006)), [])
  for (const kind of ['bridge', 'tunnel', 'water'] as const) {
    const deck = lane({ surface: 'stone' }, [
      { ...part(kind, 'cover', 0, 1, kind === 'bridge' ? 1.5 : 0), length: 9, width: 3 },
    ])
    deck.hole.conditions.weather = 'rain'
    assert.deepEqual(seen(deck, flight), [], kind)
    if (kind === 'bridge') assert(seen(deck, rolling(1.5)).length > 0)
  }
})

test('A rolling ball parts exposed powder on both sides without lifting it above the ball', () => {
  const c = lane()
  c.hole.conditions.weather = 'snow'
  const f = rolling(0, 0.021)
  const powder = seen(c, f)
  assert(powder.length > 4 && powder.length < 32)
  assert(powder.some(([, x]) => x < -R) && powder.some(([, x]) => x > R))
  assert(powder.every(([kind, , y, , , size]) => kind === 'snow' && y > 0 && y < R && size < R / 4))
  assert.deepEqual(seen(c, rolling(0.08)), [])
  assert.deepEqual(seen(c, rolling(0, 0)), [])
  for (const kind of ['bridge', 'tunnel', 'water'] as const) {
    const deck = lane({}, [
      { ...part(kind, 'cover', 0, 1, kind === 'bridge' ? 1.5 : 0), length: 9, width: 3 },
    ])
    deck.hole.conditions.weather = 'snow'
    assert.deepEqual(seen(deck, f), [], kind)
    if (kind === 'bridge') assert(seen(deck, rolling(1.5, 0.021)).length > 0)
  }
  const shelter = { ...part('bridge', 'roof', 0, 1, 1.5), length: 9, width: 3 }
  const bunker = lane({ surface: 'sand' }, [shelter])
  bunker.hole.conditions.weather = 'snow'
  const grains = seen(bunker, rolling())
  assert(grains.length > 0 && grains.every(([kind]) => kind === 'sand'))
  c.hole.conditions.weather = 'clear'
  assert.deepEqual(seen(c, f), [])
})

test('A vertical landing sends a short radial snow pulse around the contact, never out of the cup', () => {
  const c = lane()
  c.hole.conditions.weather = 'snow'
  const drop = (z: number) => {
    const track = new Flight()
    for (let i = 0; i <= 85; i++) track.write(i, point(0, R + 0.025 * Math.max(50 - i, 0), z))
    return track
  }
  const track = drop(0)
  const pulse = seen(c, { track, cursor: 56 })
  assert(pulse.length >= 5 && pulse.length <= 7)
  assert(pulse.every(([kind, , y]) => kind === 'snow' && y > 0 && y < 2 * R))
  assert(pulse.some(([, x]) => x < 0) && pulse.some(([, x]) => x > 0))
  assert(pulse.some(([, , , z]) => z < 0) && pulse.some(([, , , z]) => z > 0))
  for (const cursor of [49, 85]) assert.deepEqual(seen(c, { track, cursor }), [])
  assert.deepEqual(seen(c, { track, cursor: 56 }), pulse)
  assert.deepEqual(seen(c, { track: drop(c.cup.z), cursor: 56 }), [])
})

test('Fragments match the top painted finish and their arcs survive slow motion, seeks and frame skips', () => {
  const f = rolling()
  const patch = { ...part('sand', 'trap', 0, 0.4), length: 7, width: 2 }
  const c = lane({}, [patch])
  const grains = seen(c, f)
  assert(grains.length > 15)
  assert(grains.every(([kind, , y]) => kind === 'sand' && y > 0))
  const rough = lane({}, [patch, { ...patch, kind: 'inlay', surface: 'rough', id: 'grass' }])
  const grass = seen(rough, f)
  assert(grass.length > 0 && grass.length < grains.length)
  assert(grass.every(([kind]) => kind === 'rough'))
  const stride = 20
  const { length } = f.track
  const data = new Float32Array(stride * (length + 1))
  for (let i = 0; i <= length; i++) data.set(f.track.data.subarray(3 * i, 3 * i + 3), stride * i)
  const replay = { track: { data, stride, length }, cursor: 0 }
  for (const cursor of [133, 91.25, 36, 110, 51.5, 139, 220, 0]) {
    const live = seen(c, { track: f.track, cursor })
    assert.deepEqual(seen(c, { ...replay, cursor }), live)
    if (cursor === 51.5) assert.deepEqual(live, grains)
    if (cursor === 0 || cursor === 220) assert.equal(live.length, 0)
  }
  const layer = fragments()
  const cam = new PerspectiveCamera()
  layer.update(f, c, 0.98, cam, 720)
  assert.equal(layer.mesh.geometry.instanceCount, grains.length)
  assert(layer.mesh.visible)
  layer.update(f, undefined, 0.98, cam, 720)
  assert(!layer.mesh.visible)
})

test('Landing speed adds a pulse of airborne grains and a slow roll has none', () => {
  const tee = lane({ surface: 'sand' })
  const f = rolling(0, 0.007)
  assert.deepEqual(seen(tee, f), [])
  for (let t = 0; t < 140; t++) f.track.write(t, point(0, R + 0.025 * Math.max(50 - t, 0), -0.007 * t))
  const pulse = seen(tee, f)
  assert(pulse.length >= 5)
  for (let t = 0; t < 140; t++) f.track.write(t, point(0, R + 0.025 * Math.max(50 - t, 0), 0))
  const drop = seen(tee, f)
  assert(drop.length >= 5)
  assert(drop.some(([, , , z]) => z < 0) && drop.some(([, , , z]) => z > 0))
  assert(drop.every((sample) => sample.slice(1).every(Number.isFinite)))
  f.cursor = 100
  assert.deepEqual(seen(tee, f), [])
})
