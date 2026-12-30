import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Matrix4, PerspectiveCamera, Vector2, Vector3 } from 'three'
import { lane, original } from './helpers'
import { compile, R, WATER } from '../src/course/geometry'
import { part, point, distance } from '../src/course/model'
import { simulate, startBall } from '../src/simulation/physics'
import { afterglow, Flight, shells } from '../src/replay/flight'
import { immerse, rippleTime } from '../src/replay/immersion'
import { Rig } from '../src/render/camera'
import { CupOrbit } from '../src/render/cup-orbit'
import { shotEffects } from '../src/render/shot-effects'
import { wake } from '../src/render/wake'
import { rollingHeight } from '../src/render/ball'
import { interpolateBall } from '../src/replay/timeline'

test('A rolling ball follows dips and crests between samples but clears the ramp and cup lip', () => {
  const c = lane()
  const a = startBall(c)
  const b = { ...a, z: a.z - 0.06 }
  const halfway = interpolateBall(a, b, 0.5)
  for (const height of [-0.006, 0.006]) assert.equal(rollingHeight(halfway, height), height + R)
  assert.equal(rollingHeight(halfway, -1), a.y)
  for (const dy of [0.01, -0.01]) {
    const free = { ...b, ground: false, y: a.y + dy }
    for (const frame of [interpolateBall(a, free, 0.5), interpolateBall(free, a, 0.5)]) {
      assert.equal(frame.ground, false)
      assert.equal(rollingHeight(frame, 0), frame.y)
      assert.notEqual(frame.y, a.y)
    }
  }
})

test('Missed Krabi jump passes below the waterline and leaves spray in place without moving the lie', () => {
  const c = compile(original('krabi'))
  const f = new Flight(),
    b = startBall(c)
  f.write(0, b)
  const state = simulate(c, b, { tick: 120, power: 0.65, yaw: 0 }, 1, (s) => f.write(s.age, s.ball))
  assert.equal(state.outcome, 'water')
  const before = structuredClone(state)
  const splash = shotEffects()
  const camera = new PerspectiveCamera()
  const launch = immerse(c, f, 0)
  assert(launch.sea && launch.active && launch.visible)
  assert.equal(launch.origin.y, WATER)
  let height = launch.centre.y
  let visible = 0
  for (let i = 1; i <= 180; i++) {
    const d = immerse(c, f, i / 120)
    assert.deepEqual(d.origin, launch.origin)
    assert(d.centre.y <= height)
    height = d.centre.y
    if (d.visible) visible++
    splash.update(undefined, state.ball, c.cup, camera, '#fff', 640, undefined, d)
    assert.equal(splash.group.visible, i / 120 < 0.85)
  }
  assert(visible > 0 && visible < 35)
  assert(height + R < WATER)
  assert(!immerse(c, f, 0, false).visible)
  assert(!immerse(c, f, rippleTime).active)
  assert.deepEqual(state, before)
  assert.equal(state.events.filter((e) => e.kind === 'splash').length, 1)
  const replay = { stride: 20, data: new Float32Array((f.length + 1) * 20), length: f.length }
  for (let i = 0; i <= f.length; i++) replay.data.set(f.data.subarray(3 * i, 3 * i + 3), i * 20)
  for (const time of [0.36, 0.1, 1.14, 0, 0.074])
    assert.deepEqual(immerse(c, replay, time), immerse(c, f, time))
})

test('A slow pond entry keeps its own level and direction, with less spray than a hard vertical drop', () => {
  const c = lane({}, [{ ...part('water', 'pond', 0, -2), length: 1, width: 3 }])
  const f = new Flight()
  f.write(0, point(-0.018, R, -2))
  f.write(1, point(-0.009, R, -2))
  f.write(2, point(0, R, -2))
  const slow = immerse(c, f, 0.065)
  assert(!slow.sea)
  assert(slow.visible)
  assert.equal(slow.origin.y, 0)
  assert(slow.centre.x > 0)
  f.write(0, point(0, R + 0.09, -2))
  f.write(1, point(0, R + 0.045, -2))
  f.write(2, point(0, R, -2))
  const hard = immerse(c, f, 0.065)
  assert(hard.force > slow.force)
  assert(hard.centre.y < slow.centre.y)
  assert(!immerse(c, f, 0.32).visible)
})

test('Every trail particle is shed behind the head. A seek recreates the very same drifting cloud', () => {
  const f = new Flight(),
    r = wake()
  for (let i = 0; i < 80; i++) f.write(i, point(i * 0.045, R, 0))
  const cam = new PerspectiveCamera()
  const state = (i: number) => {
    r.update({ track: f, cursor: i }, point(i * 0.045, R, 0), cam, '#fffaf0', 640)
    const g = r.mesh.geometry
    const a = g.getAttribute('centre')
    return Array.from({ length: g.instanceCount }, (_, n) => [a.getX(n), a.getY(n), a.getZ(n)])
  }
  const now = state(64)
  assert(now.length > 10)
  assert(now.every(([x]) => x < 64 * 0.045 - R))
  assert(now.every(([, y]) => y >= 0 && y < R * 0.5))
  assert(now.some(([, , z]) => z < -0.012) && now.some(([, , z]) => z > 0.012))
  assert.notDeepEqual(state(73), now)
  assert.deepEqual(state(64), now)
})

test('The orbit opens continuously on the last rendered camera, holds the cup in frame and is independent of frame rate', () => {
  const c = compile(original('krabi'))
  for (const [w, h] of [
    [1280, 720],
    [375, 812],
    [812, 375],
    [320, 720],
  ]) {
    const frame = {
      focus: c.cup,
      mode: 'cup' as const,
      yaw: 13,
      zoom: 1,
      pitch: 0,
      reduced: false,
      locked: false,
      seconds: 0,
    }
    const run = (hz: number) => {
      const rig = new Rig()
      const cam = rig.camera
      rig.update(c, frame, 1 / hz, w, h)
      const start = cam.matrixWorld.clone(),
        radius = distance(cam.position, c.cup)
      rig.update(c, frame, 1 / hz, w, h, 0)
      assert(cam.matrixWorld.elements.every((a, k) => Math.abs(a - start.elements[k]) < 1e-6))
      const proj = new Vector3()
      let last = 0
      for (let i = 1; i <= 2 * hz; i++) {
        const t = i / hz
        rig.update(c, frame, 1 / hz, w, h, t)
        const next = distance(cam.position, c.cup)
        assert(next >= last - 0.001)
        last = next
        proj.copy(c.cup).project(cam)
        assert(Math.abs(proj.x) < 0.65 && Math.abs(proj.y) < 0.78 && proj.z < 1)
      }
      assert(last > radius + 2)
      const out = cam.matrixWorld.clone()
      const pos = new Vector3().setFromMatrixPosition(start).sub(new Vector3().copy(c.cup))
      const final = cam.position.clone().sub(new Vector3().copy(c.cup))
      pos.y = final.y = 0
      const degrees = (pos.angleTo(final) * 180) / Math.PI
      assert(degrees > 32 && degrees < 58)
      rig.update(c, frame, 1 / hz, w, h, 2)
      assert(out.equals(cam.matrixWorld))
      assert.ok(rig.finale)
      const reduced = { ...frame, reduced: true }
      rig.update(c, reduced, 1 / hz, w, h, 0)
      assert.equal(rig.finale, undefined)
      return out
    }
    const samples = [30, 60, 120].map(run)
    assert(samples.every((m: Matrix4) => m.equals(samples[0])))
  }
})

test('Bridge headroom limits the scale of a custom celebration without changing score timing', () => {
  const h = original('tylosand'),
    p = h.parts.find((x) => x.kind === 'cup')!
  const above = { ...part('bridge', 'ceiling', p.x, p.z + 1, p.y + 1.24), length: 2, width: 2 }
  const camera = new PerspectiveCamera()
  camera.position.set(p.x, p.y + 0.6, p.z + 1)
  const orbit = new CupOrbit(compile({ ...h, parts: [...h.parts, above] }), camera, new Vector2())
  assert(orbit.scale > 0 && orbit.scale < 0.4)
  assert(shells.every((s) => s.launch < s.burst && s.burst < afterglow))
})
