import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PerspectiveCamera } from 'three'
import { Flight, tail, trailTicks, trailMetres, afterglow, type Motion } from '../src/replay/flight'
import { shotEffects } from '../src/render/shot-effects'
import { compile } from '../src/course/geometry'
import { point, type Point } from '../src/course/model'
import { commit, createRound } from '../src/rules/match'
import { participant } from '../src/rules/setup'
import { Playback, Recorder, sample } from '../src/replay/timeline'
import { step } from '../src/simulation/physics'
import { DT } from '../src/simulation/world'
import { original } from './helpers'
import log from '../docs/measurements/1.3/grand-tour.json'

function read(m: Motion, p: Point) {
  const samples: number[][] = []
  tail(m, p, (...values) => samples.push(values))
  return samples
}

test('A ribbon follows a bank in tick order, tapers, ages in place, and clears on a new stroke', () => {
  const flight = new Flight()
  for (let i = 0; i <= 60; i++)
    flight.write(i, point(Math.min(i, 50) * 0.1, 0, Math.max(0, i - 50) * 0.1))
  const end = point(5, 0, 1)
  const pts = read(flight.live(false, false, 1), end)
  assert.ok(pts.some(([x, , z]) => x === 5 && z === 0))
  assert.ok(pts.every(([x, , z]) => x === 5 || z === 0))
  assert.ok(pts.every((p, i) => !i || p[3] < pts[i - 1][3]))
  assert.ok(Math.abs(5 - pts.at(-1)![0] + 1 - trailMetres) < 1e-5)
  flight.coast = (DT * trailTicks) / 2
  assert.ok(Math.abs(read(flight.live(false, false, 1), end)[0][3] - 0.5) < 1e-6)
  flight.coast = DT * (trailTicks + 1)
  assert.deepEqual(read(flight.live(false, false, 1), end), [])
  flight.write(0, point(1, 2, 3))
  assert.equal(flight.coast, 0)
  assert.deepEqual(read(flight.live(true, false, 0), point(1, 2, 3)), [])
})

test('Live samples, replay seeks and the confirmed cup event use the same positions and timing', () => {
  const record = log.report[0]
  const h = original('tylosand'),
    c = compile(h)
  const r = createRound('quick', [h], [participant(0, 'Test')], c, record.seed)
  const s = commit(r, c, record.shots[0])!
  const capture = new Recorder(c, r, s, 1),
    flight = new Flight()
  flight.write(0, s.ball)
  const originalTrace: number[][][] = []
  while (s.outcome === 'moving') {
    step(c, s)
    capture.append(s)
    flight.write(s.age, s.ball)
    const m = flight.live(true, false, 1)
    assert.equal(m.cup, undefined)
    if (s.age % 12 === 0) originalTrace.push(read(m, s.ball).slice(1))
  }
  assert.equal(s.outcome, 'sunk')
  const clip = capture.finish(s),
    replay = new Playback(clip)
  assert.equal(clip.outcome, 'sunk')
  for (let i = originalTrace.length - 1; i >= 0; i--) {
    const cursor = (i + 1) * 12
    const head = sample(clip, cursor).ball
    const points = read({ track: clip, cursor }, head).slice(1)
    assert.equal(points.length, originalTrace[i].length)
    for (const [j, p] of points.entries())
      for (let k = 0; k < 4; k++) assert.ok(Math.abs(p[k] - originalTrace[i][j][k]) < 0.00001)
  }
  const effects = shotEffects(),
    camera = new PerspectiveCamera(50, 1, 0.022, 265)
  camera.position.set(1, 1, 1)
  const update = (motion?: Motion) => effects.update(motion, s.ball, c.cup, camera, '#fffaf0', 640)
  update(flight.live(false, false, 1))
  assert.equal(effects.group.children[1].visible, false)
  update(flight.live(false, true, 1))
  assert.equal(effects.group.children[1].visible, true)
  replay.seek(clip.length)
  replay.advance(0.22, () => {})
  assert.equal(replay.coast, 0.22)
  replay.seek(0)
  assert.equal(replay.coast, 0)
  flight.coast = afterglow + 0.01
  update(flight.live(false, true, 1))
  assert.equal(effects.group.visible, false)
  update()
  assert.equal(effects.group.visible, false)
})
