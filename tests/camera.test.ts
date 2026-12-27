import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cellAt, compile, contains, DECK, planeY, R } from '../src/course/geometry'
import { blend, distance, part, places, point, type Point } from '../src/course/model'
import { Rig, cupView, midPoint, type CameraState } from '../src/render/camera'
import { clearFoundation, groundShift } from '../src/render/clearance'
import { v3 } from '../src/render/art'
import { launch, startBall, step } from '../src/simulation/physics'
import { shotSeed } from '../src/simulation/world'
import { lane, original } from './helpers'
import fixture from './fixtures/tour.json'

const state = (focus: Point, yaw = 0): CameraState => ({
  focus,
  yaw,
  mode: 'shot',
  pitch: 0,
  zoom: 1,
  locked: false,
  reduced: false,
  seconds: 0,
})
const views = [
  [1280, 720],
  [390, 844],
  [844, 390],
  [820, 1180],
]
test('Every original fits an overview and a straight down view, including the flag', () => {
  for (const id of places) {
    const c = compile(original(id))
    for (const [w, h] of views)
      for (const mode of ['overview', 'top'] as const) {
        const rig = new Rig()
        const frame = state(midPoint(c), mode === 'overview' ? 19 : 0)
        rig.update(c, { ...frame, mode }, 1 / 60, w, h)
        for (const q of [...c.faces.flatMap((f) => [f.a, f.b, f.c]), { ...c.cup, y: c.cup.y + 1.97 }]) {
          const p = v3(q).project(rig.camera)
          assert.ok(Math.abs(p.x) < 0.8 && Math.abs(p.y) < 0.74 && p.z < 1, `${id} ${mode} ${w}×${h}`)
        }
      }
  }
})
test('Charging freezes projection and camera pose. A low tunnel shortens the boom', () => {
  const c = lane({ kind: 'tunnel', height: 0.77 })
  const rig = new Rig(),
    frame = state(point(0, R, -5))
  rig.update(c, frame, 1 / 60, 1280, 720)
  assert.ok(rig.camera.position.y > R + 0.04 && rig.camera.position.y < 0.77 - DECK)
  const pose = rig.camera.matrixWorld.clone(),
    projection = rig.camera.projectionMatrix.clone()
  rig.update(c, { ...frame, locked: true, yaw: 110, pitch: 0.7, zoom: 2 }, 1, 1280, 720)
  assert.deepEqual(rig.camera.matrixWorld, pose)
  assert.deepEqual(rig.camera.projectionMatrix, projection)
  const bridge = lane({}, [{ ...part('bridge', 'upper', -3, -6, 0.94, 90), length: 6, width: 4 }])
  rig.update(bridge, frame, 1 / 60, 1280, 720)
  assert.ok(rig.camera.position.y < 0.94 - DECK)
})

test('All saved routes keep the moving ball in shot through rebounds, inclines and crossings', () => {
  let samples = 0
  for (const { route, index, shots } of fixture.routes) {
    const c = compile(original(places[index]))
    for (const [w, h] of views.slice(0, 2))
      for (const fps of [30, 60]) {
        let ball = startBall(c)
        for (const [stroke, command] of shots.entries()) {
          const sim = launch(c, ball, command, shotSeed(fixture.seed, index, stroke))
          const rig = new Rig()
          let near = false
          while (sim.outcome === 'moving') {
            const b = sim.ball
            near = sim.age > 32 && cupView(near, distance(b, c.cup), Math.hypot(b.vx, b.vz))
            rig.update(c, { ...state(b, command.yaw), mode: near ? 'cup' : 'shot' }, 1 / fps, w, h)
            const p = v3(b).project(rig.camera)
            const tag = `${route} ${w} ${fps} fps tick ${sim.tick}`
            assert.ok(Math.abs(p.x) < 0.74 && Math.abs(p.y) < 0.76 && p.z > 0 && p.z < 1, tag)
            // Once below the rim the ball should disappear. Until then check each
            // intervening surface layer in the camera's ray back to the player.
            if (distance(b, c.cup) > 0.19 || b.y > c.cup.y + 0.01) {
              for (let i = 1; i < 32; i++) {
                const q = blend(rig.camera.position, b, i / 32)
                for (const f of cellAt(c, q.x, q.z)?.faces ?? []) {
                  if (!contains(f, q.x, q.z)) continue
                  const y = planeY(f, q.x, q.z)
                  assert.ok(q.y >= y || q.y <= y - DECK, tag + ' hidden by ' + f.owner.id)
                }
              }
            }
            samples++
            for (let sub = 0; sub < 120 / fps && sim.outcome === 'moving'; sub++) step(c, sim)
          }
          ball = sim.ball
        }
      }
  }
  assert.ok(samples > 10000)
})

test('The edge indicator uses the current camera and disappears when the cup is in view', () => {
  const rig = new Rig()
  for (const [w, h] of views) {
    const c = compile(original('krabi')),
      b = startBall(c)
    for (const [yaw, side] of [
      [0, 0],
      [103, -1],
      [-105, 1],
      [176, -1],
      [-178, 1],
    ]) {
      rig.reset()
      rig.update(c, state(b, yaw), 1 / 60, w, h)
      assert.equal(rig.cupSide(c, b, yaw), side)
    }
  }
})

test('Generated land and skyline foundations leave a lower playing layer unobstructed', () => {
  for (const name of places) {
    const c = compile(original(name))
    assert.equal(groundShift(c, -0.24), 0, name)
  }
  const h = original('singapore')
  const roof = h.parts.find((p) => p.kind === 'straight')!
  assert.equal(clearFoundation(compile(h), roof), true)
  h.parts.push({ ...part('straight', 'basement', roof.x - 3, roof.z - 1, -0.87, 90), length: 6 })
  const c = compile(h)
  assert.equal(clearFoundation(c, roof), false)
  for (const height of [-0.24, -0.397, -0.39]) assert.ok(groundShift(c, height) + height < -0.87 - DECK)
})
