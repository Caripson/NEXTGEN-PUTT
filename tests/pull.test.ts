import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BallPull, powerAt, readout, type Handle } from '../src/input/pull'
import { Charge } from '../src/input/controls'
import { Rig, midPoint } from '../src/render/camera'
import { v3 } from '../src/render/art'
import { compile, R } from '../src/course/geometry'
import { ghostOpacity, projectPull } from '../src/render/ball'
import { DEG, normalAngle, originalIds, type Point } from '../src/course/model'
import { guideline } from '../src/input/guide'
import { launch, startBall } from '../src/simulation/physics'
import { lane, original } from './helpers'

const handle: Handle = { x: 195, y: 510, width: 390, height: 844, radius: 18, back: { x: 0, y: 1 } }
test('a waiting ball fades before it can cover the active ball, including a drawn-back putt', () => {
  const active = v3({ x: 0, y: 0, z: -2 })
  const other = (x: number) => v3({ x: x * R, y: 0, z: -1 })
  assert.equal(ghostOpacity(active, other(0)), 0)
  assert.equal(ghostOpacity(active, other(1.48)), 0)
  const edge = ghostOpacity(active, other(2))
  assert(edge > 0 && edge < 0.32)
  assert.equal(ghostOpacity(active, other(3)), 0.32)
  assert.equal(ghostOpacity(active, other(2), 2.2), 0)
})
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
const topBasis = { east: { x: 1, y: 0 }, north: { x: 0, y: -1 }, yaw: 90, radial: true }
test('A top-view player can pull away from the target or down and change axis during a shot', () => {
  const grip = { ...handle, back: { x: -1, y: 0 }, basis: topBasis }
  const pull = new BallPull(grip, grip)
  assert.equal(pull.move(165, 510), powerAt(30, pull.reach))
  assert.equal(pull.angle, 0)
  assert.equal(pull.delta.x, -30)
  assert.equal(pull.move(165, 599), powerAt(Math.hypot(30, 89), pull.reach))
  assert.ok(pull.angle < 0 && pull.delta.y > 0)
  assert.equal(pull.move(195, 570), powerAt(60, pull.reach))
  assert.equal(pull.angle, -90)
  assert.equal(pull.move(195, 510), 0)
  assert.equal(pull.angle, 0)
})
test('The handle follows the projected tee on all fourteen holes in all three views, with room for a full pull', () => {
  for (const id of originalIds) {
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
    const actual = { ...grip, x, back: { x: sign, y: 0 }, basis: topBasis }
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
          assert.ok(Math.abs(((1 - p.y) * h) / 2 - handle.y - pull.delta.y) < 1e-6)
          assert.ok(
            Math.abs(pull.travel - pull.delta.y) < 1e-6 || h - handle.y < 76,
            JSON.stringify({ w, h, mode, zoom, y: handle.y, travel: pull.travel, delta: pull.delta }),
          )
        }
      }
    }
  }
  assert.ok(furthestPlane > 1)
})

test('A pull is a line through the original press, even when clipped by a safe inset', () => {
  const grip = {
    ...handle,
    x: 58,
    y: 201,
    width: 844,
    height: 390,
    insets: { left: 39, top: 0, bottom: 21, right: 39 },
  }
  const press = { x: 65, y: 210 }
  const a = new BallPull(grip, press)
  for (const [x, y] of [
    [-48, 142],
    [2, 80],
    [30, 80],
    [60, 160],
    [120, 320],
    [-3, 23],
    [0, 30],
  ]) {
    assert.ok(a.move(press.x + x, press.y + y) > 0)
    assert.ok(Math.abs(a.angle - Math.atan2(-x, y) / DEG) < 1e-8)
    assert.ok(Math.abs(a.delta.x * y - a.delta.y * x) < 1e-7)
    assert.ok(grip.x + a.delta.x >= grip.insets.left + grip.radius)
  }
  assert.equal(a.move(press.x + 150, press.y), 0)
  assert.equal(a.angle, 0)
  assert.equal(a.travel, 0)
  assert.equal(Math.hypot(a.delta.x, a.delta.y), 0)
})
test('Dragging −54° shoots along the same line at all powers, bearings, zooms and camera elevations', () => {
  const c = compile(original('krabi')),
    b = startBall(c)
  let shots = 0
  for (const mode of ['shot', 'top', 'overview'] as const)
    for (const yaw of [-54, 0, 29, 177])
      for (const zoom of [0.6, 1, 1.4])
        for (const [w, h] of [
          [1180, 820],
          [390, 844],
          [844, 390],
        ]) {
          const rig = new Rig()
          rig.update(
            c,
            {
              mode,
              focus: mode === 'shot' ? b : midPoint(c),
              yaw: mode === 'shot' ? yaw : mode === 'top' ? 0 : 19,
              zoom,
              pitch: 0,
              reduced: true,
              locked: false,
              seconds: 0,
            },
            1 / 60,
            w,
            h,
          )
          const g = rig.ballHandle(b, yaw, w, h, c)
          if (!g) continue
          const p = { x: g.x + 7, y: g.y - 3 }
          const pull = new BallPull(g, p)
          const read = (q: Point) => {
            const a = v3(q).project(rig.camera)
            return Math.atan2(((1 + a.x) * w) / 2 - g.x, g.y - ((1 - a.y) * h) / 2) / DEG
          }
          for (const deg of [
            -54,
            54,
            23,
            -12,
            0,
            78,
            -83,
            ...(mode === 'shot' ? [] : [90, -90, -135, 170]),
          ]) {
            let heading: number | undefined
            for (const len of [170, 212, 480]) {
              const power = pull.move(p.x - Math.sin(deg * DEG) * len, p.y + Math.cos(deg * DEG) * len)
              assert.ok(power > 0, JSON.stringify({ deg, len, w, h, mode }))
              const angle = normalAngle(yaw + pull.angle)
              const { ball } = launch(c, b, { yaw: angle, power, tick: 0 }, 123)
              const v = { x: b.x + ball.vx * 0.008, y: b.y + ball.vy * 0.008, z: b.z + ball.vz * 0.008 }
              const error = Math.abs(normalAngle(read(v) - deg))
              assert.ok(error < 1e-7, JSON.stringify({ error, mode, yaw, angle, w, h, deg }))
              if (heading !== undefined) assert.ok(Math.abs(normalAngle(angle - heading)) < 1e-7)
              const q = guideline(c, b, angle, 'line').marks[0]
              if (q) assert.ok(Math.abs(normalAngle(read(q) - deg)) < 1e-7)
              const d = pull.delta
              if (Math.hypot(d.x, d.y) > 1e-7)
                assert.ok(Math.abs(normalAngle(Math.atan2(-d.x, d.y) / DEG - deg)) < 1e-7)
              heading = angle
              shots++
            }
          }
        }
  assert.ok(shots > 1950)
})

test('The home camera fits the ball and contact shadow above the menu on short phones and tablets', () => {
  const c = compile(original('krabi')),
    focus = startBall(c)
  for (const [w, h, menuTop] of [
    [320, 514, 264],
    [320, 568, 318],
    [375, 667, 400],
    [390, 844, 536],
    [820, 1180, 832],
  ]) {
    for (const seconds of [0, 3.8, 11]) {
      const rig = new Rig()
      rig.update(
        c,
        {
          focus,
          mode: 'menu',
          menuTop,
          yaw: 0,
          pitch: 0,
          zoom: 1,
          locked: false,
          reduced: false,
          seconds,
        },
        1 / 60,
        w,
        h,
      )
      const ball = rig.ballHandle(focus, 0, w, h)!
      assert.ok(ball.y + ball.radius + 14 < menuTop, w + '×' + h)
      assert.ok(ball.y >= h * 0.42)
    }
  }
})

test('The timing window and strength stay on one side through the full Krabi correction', () => {
  for (const timed of [false, true])
    for (const hand of ['left', 'right'] as const) {
      const first = readout(handle, hand, timed)
      assert.equal(Math.sign(first.x), hand === 'left' ? 1 : -1)
      for (const x of [-46, -1, -0.2, 0, 1, 6, 46]) {
        assert.deepEqual(readout(handle, hand, timed, { x, y: 126 }), first)
      }
      const narrow = {
        ...handle,
        x: 70,
        y: 94,
        width: 420,
        height: 340,
        insets: { left: 44, right: 44, top: 51, bottom: 29 },
      }
      const q = readout(narrow, hand, timed, { x: -122, y: 42 })
      assert.ok(q.x > 0)
      assert.ok(narrow.y + q.y - (timed ? 61 : 39) >= 51)
    }
})
