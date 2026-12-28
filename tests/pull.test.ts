import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BallPull, powerAt, type Handle } from '../src/input/pull'
import { Charge } from '../src/input/controls'
import { Rig, midPoint } from '../src/render/camera'
import { v3 } from '../src/render/art'
import { compile, R } from '../src/course/geometry'
import { projectPull } from '../src/render/ball'
import { tourPlaces, type Point } from '../src/course/model'
import { startBall } from '../src/simulation/physics'
import { lane, original } from './helpers'

const handle: Handle = { x: 195, y: 510, width: 390, height: 844, radius: 18, back: { x: 0, y: 1 } }
test('Ball power stays constant while steering and releases once', () => {
  const press = { x: 201, y: 520 }
  const a = new Charge()
  a.begin(5, press.y)
  const grip = (a.pull = new BallPull(handle, press))
  assert.ok(grip.reach > 200 && grip.reach < 300)
  a.drag(5, press.y + 9, 160, 91)
  assert.equal(a.effective, 0)
  a.drag(5, press.y + 70, 160, 225)
  const p = a.effective
  assert.ok(p > 0 && p < 0.2)
  assert.ok(grip.angle < 0 && grip.delta.x > 0)
  a.drag(5, press.y + 70, 160, 166)
  assert.equal(a.effective, p)
  assert.ok(grip.angle > 0 && grip.delta.x < 0)
  assert.equal(grip.delta.y, 70)
  a.drag(5, press.y + grip.reach + 60, 160, 200)
  assert.equal(a.effective, 1)
  a.drag(5, press.y + 2, 160, 201)
  assert.equal(a.effective, 0)
  assert.equal(grip.travel, 0)
  assert.equal(grip.angle, 0)
  a.drag(5, press.y + 65, 160, 220)
  assert.equal(a.release(6), 0)
  assert.equal(a.release(5), powerAt(65, grip.reach))
  assert.equal(a.pull, undefined)
  assert.equal(a.release(5), 0)
})
test('A top-view player can pull away from the target or down. The axis stays fixed', () => {
  const left = { ...handle, back: { x: -1, y: 0 } }
  const a = new BallPull(left, handle),
    b = new BallPull(left, handle)
  assert.ok(a.move(165, 512) > 0)
  assert.equal(a.move(165, 599), powerAt(30, a.reach))
  assert.equal(a.delta.x, -30)
  assert.ok(a.angle < 0 && a.delta.y > 0)
  assert.equal(a.move(204, 580), 0)
  assert.equal(b.move(189, 570), powerAt(60, b.reach))
  assert.equal(b.move(90, 570), powerAt(60, b.reach))
})
test('The handle follows the projected tee on nine holes in all three views, with room for a full pull', () => {
  for (const id of tourPlaces) {
    const c = compile(original(id)),
      b = startBall(c)
    for (const [w, h] of [
      [320, 568],
      [568, 320],
      [390, 844],
      [844, 390],
      [1180, 820],
      [820, 1180],
      [1440, 810],
    ]) {
      const rig = new Rig()
      for (const mode of ['shot', 'overview', 'top'] as const) {
        const focus: Point = mode === 'shot' ? b : midPoint(c)
        rig.update(
          c,
          {
            focus,
            mode,
            yaw: mode === 'shot' ? c.tee.yaw : 19,
            pitch: 0,
            zoom: 1,
            locked: false,
            reduced: true,
            seconds: 0,
          },
          1 / 60,
          w,
          h,
        )
        const target = rig.ballHandle(b, c.tee.yaw, w, h)!
        const center = v3(b).project(rig.camera)
        assert.ok(target && target.radius > 0)
        assert.equal(target.x, ((center.x + 1) * w) / 2)
        assert.equal(target.y, ((1 - center.y) * h) / 2)
        const gesture = new BallPull(target, target)
        if (mode === 'shot') {
          assert.ok(gesture.reach > 95, id + ' ' + w)
          assert.ok(target.y + gesture.reach < h - 18)
          assert.ok(Math.abs(target.back.x) < 0.001)
        }
        assert.equal(gesture.move(target.x, target.y + gesture.reach + 1), 1)
      }
    }
  }
})

test('Full power clears the home area and side cutout in either orientation, even from an off-centre grip', () => {
  const grip = {
    ...handle,
    width: 852,
    height: 393,
    x: 426,
    y: 237,
    radius: 16,
    insets: { left: 59, right: 59, bottom: 21, top: 0 },
  }
  for (const dy of [-22, 0, 22]) {
    const p = { x: grip.x, y: grip.y + dy }
    const draw = new BallPull(grip, p)
    assert.ok(draw.reach > 95)
    assert.ok(grip.y + draw.reach + grip.radius * 1.11 < grip.height - 21)
    assert.ok(p.y + draw.reach <= grip.height - 21 - 11.99)
    assert.equal(draw.move(p.x, p.y + draw.reach + 0.1), 1)
    assert.equal(draw.move(p.x, p.y), 0)
  }
  for (const x of [180, 672]) {
    const sign = x < 400 ? -1 : 1
    const actual = { ...grip, x, back: { x: sign, y: 0 } }
    const pull = new BallPull(actual, actual)
    assert.equal(pull.move(x + sign * 142, grip.y), 1)
    const end = x + pull.delta.x
    assert.ok(end - 18 > 59 && end + 18 < grip.width - 59)
  }
})

test('The pulled ball clears the near plane and tracks the grip on a 128 m course', () => {
  const c = lane({ length: 128 })
  const b = startBall(c)
  let furthestPlane = 0
  for (const [w, h] of [
    [320, 568],
    [844, 390],
    [1180, 820],
    [1280, 720],
  ]) {
    for (const mode of ['shot', 'overview', 'top'] as const) {
      for (const zoom of [1, 0.45]) {
        const rig = new Rig()
        rig.update(
          c,
          {
            mode,
            zoom,
            focus: mode === 'shot' ? b : midPoint(c),
            yaw: mode === 'overview' ? 19 : 0,
            pitch: 0,
            locked: false,
            reduced: true,
            seconds: 0,
          },
          0,
          w,
          h,
        )
        const camera = rig.camera
        furthestPlane = Math.max(furthestPlane, camera.near)
        const handle = rig.ballHandle(b, 0, w, h)!
        assert.ok(handle)
        const pull = new BallPull(handle, handle)
        for (const fraction of [0.3, 1]) {
          pull.move(handle.x, handle.y + fraction * pull.reach)
          const rendered = v3(b)
          const { radius, scale } = projectPull(rendered, camera, pull)
          const depth = -rendered.clone().applyMatrix4(camera.matrixWorldInverse).z
          assert.ok(depth - R * scale > camera.near)
          assert.ok(depth + R * scale < camera.far)
          const size = (R * scale * h * camera.projectionMatrix.elements[5]) / (2 * depth)
          assert.ok(radius >= 10 && Math.abs(size - radius) < 1e-6)
          const p = rendered.project(camera)
          assert.ok(Math.abs(((p.x + 1) * w) / 2 - handle.x) < 1e-6)
          assert.ok(Math.abs(((1 - p.y) * h) / 2 - handle.y - pull.travel) < 1e-6)
        }
      }
    }
  }
  assert.ok(furthestPlane > 1)
})

test('The aim offset uses the press, not previous pointer events. Small slips stay straight', () => {
  const press = { x: 212, y: 498 }
  const a = new BallPull(handle, press),
    b = new BallPull(handle, press, { touch: true })
  const level = a.move(press.x + 2, press.y + 80)
  assert.equal(a.angle, 0)
  assert.equal(b.move(press.x - 6, press.y + 80), level)
  assert.equal(b.angle, 0)
  assert.equal(a.move(press.x + 30, press.y + 80), level)
  const left = a.angle
  assert.ok(left < -1 && left > -12)
  assert.equal(a.move(press.x - 30, press.y + 80), level)
  assert.equal(a.angle, -left)
  assert.equal(a.move(press.x - 30, press.y + 280), 1)
  assert.equal(a.angle, -left)
  b.move(press.x - 34, press.y + 280)
  assert.equal(a.angle, b.angle)
  a.move(press.x - 30, press.y + 50)
  assert.equal(a.angle, -left)
  a.move(press.x, press.y + 50)
  assert.equal(a.angle, 0)
  a.move(press.x + 150, press.y)
  assert.equal(a.angle, 0)
  assert.equal(a.travel, 0)
  assert.equal(Math.hypot(a.delta.x, a.delta.y), 0)
})
test('Steering respects sensitivity, turning arcs and safe edges without changing the putt strength', () => {
  const grip = {
    ...handle,
    x: 58,
    y: 201,
    width: 844,
    height: 390,
    insets: { left: 39, top: 0, bottom: 21, right: 39 },
  }
  const settings = [0.25, 1, 2].map((sensitivity) => new BallPull(grip, grip, { sensitivity }))
  for (const a of settings) {
    a.move(grip.x - 48, grip.y + 142)
    assert.ok(a.angle > 0 && a.angle < 90)
    const p = a.delta
    assert.ok(grip.x + p.x >= 39 + handle.radius)
    assert.ok(grip.y + p.y <= 390 - 21 - handle.radius)
    assert.equal(a.travel, settings[0].travel)
  }
  assert.ok(settings[2].angle > settings[1].angle && settings[1].angle > settings[0].angle)
  const angled = { ...handle, back: { x: -0.8, y: 0.6 } }
  const pull = new BallPull(angled, handle)
  const p = pull.move(handle.x - 64, handle.y + 48)
  assert.equal(pull.angle, 0)
  assert.equal(pull.move(handle.x - 64 + 18, handle.y + 48 + 24), p)
  assert.ok(pull.angle < 0)
  assert.equal(pull.move(handle.x - 64 - 18, handle.y + 48 - 24), p)
  assert.ok(pull.angle > 0)
})
