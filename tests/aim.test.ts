import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { aimMarks } from '../src/render/aim'
import { meterSegments } from '../src/render/meter'
import { Rig, midPoint } from '../src/render/camera'
import { compile, type Course } from '../src/course/geometry'
import { originalIds } from '../src/course/model'
import { guideline } from '../src/input/guide'
import { startBall } from '../src/simulation/physics'
import { lane, original } from './helpers'

function setup(c: Course, width = 1180, height = 820, mode: 'shot' | 'top' | 'overview' = 'shot') {
  const b = startBall(c)
  const rig = new Rig()
  rig.update(
    c,
    {
      focus: mode === 'shot' ? b : midPoint(c),
      mode,
      yaw: mode === 'shot' ? c.tee.yaw : 19,
      pitch: 0,
      zoom: 1,
      locked: false,
      reduced: true,
      seconds: 0,
    },
    1 / 60,
    width,
    height,
  )
  const view = { camera: rig.camera, height, grip: true }
  return { view, b }
}

test('A pull lights evenly spaced segments on every original tee, in either orientation', () => {
  for (const id of originalIds) {
    const c = compile(original(id))
    for (const [w, h] of [
      [320, 568],
      [844, 390],
      [390, 844],
      [1180, 820],
      [1280, 720],
    ]) {
      const { view, b } = setup(c, w, h)
      const project = (p: { x: number; y: number; z: number }) =>
        new Vector3(p.x, p.y, p.z).project(view.camera).multiply(new Vector3(w / 2, h / 2, 0))
      for (const yaw of [c.tee.yaw - 8, c.tee.yaw, c.tee.yaw + 8]) {
        const path = guideline(c, b, yaw, 'line')
        const dots = meterSegments(b, path, view)
        const msg = [id, w, h, yaw, dots.length].join('/')
        assert.ok(dots.length >= 5 && dots.length <= 64, msg)
        let last = project(b)
        let step = 0
        dots.forEach(({ p, x, y, radius }, i) => {
          const q = project(p)
          const d = last.distanceTo(q)
          if (!i) assert.ok(d >= 26, msg)
          else if (!step) step = d
          else assert.ok(Math.abs(d - step) < 0.55, msg + ' ' + d + ' ' + step)
          last = q
          assert.ok(Math.abs(Math.hypot(x, y) - 1) < 1e-8)
          assert.ok(radius >= 2.8 && radius <= 6)
        })
      }
    }
  }
})
test('Charging changes one uniform. Steering, cameras and the first rail update the visible path', () => {
  const c = lane({ width: 2, walls: 15, length: 9 })
  const { view, b } = setup(c)
  const guide = aimMarks()
  const { mesh } = guide
  const fill = (yaw: number, power: number) => guide.update(c, b, yaw, 'line', { ...view, power })
  fill(0, 0.1)
  const count = mesh.count
  assert.ok(count > 5)
  const version = mesh.instanceMatrix.version
  const units = mesh.material.uniforms.units
  assert.equal(units.value, count * 0.1)
  for (const power of [0.2, 0.7, 1, 0.48, 0.01, 0]) {
    fill(0, power)
    assert.equal(mesh.count, count)
    assert.equal(mesh.instanceMatrix.version, version)
    assert.equal(units.value, count * power)
  }
  fill(-12, 0.7)
  assert.ok(mesh.instanceMatrix.version > version)
  assert.ok(mesh.instanceMatrix.array[12] < 0)
  const { view: top } = setup(c, 980, 810, 'top')
  const path = guideline(c, b, 38, 'bank')
  assert.ok(path.bounce > 0)
  const dots = meterSegments(b, path, top)
  assert.equal(dots.filter((v) => v.bounce).length, 1)
  assert.deepEqual(dots.find((v) => v.bounce)!.p, path.marks[path.bounce])
  assert.ok(dots.at(-1)?.after)
  guide.update(c, b, 38, 'bank', { ...top, power: 1 })
  assert.equal(mesh.count, dots.length)
  assert.equal(units.value, dots.length)
  const mark = mesh.geometry.getAttribute('mark')
  for (let i = 0; i < mesh.count; i++) {
    assert.equal(mark.getZ(i), dots[i].bounce ? 2 : dots[i].after ? 1 : 0)
  }
  guide.update(c, b, 38, 'line')
  assert.equal(units.value, -1)
  const full = guideline(c, b, 38, 'line').marks
  assert.equal(mesh.count, full.filter((_, i) => i % 3 === 1).length)
  assert.ok(mesh.count < full.length / 2)
  for (const time of [0, 0.5, 1.5, 2.4, 6.1]) {
    guide.update(c, b, 38, 'line', undefined, time)
    const opacity = mesh.material.uniforms.breath.value
    assert.ok(opacity >= 0.365 && opacity <= 0.515)
  }
  guide.update(c, b, 38, 'off', { ...top, power: 0.75 })
  assert.equal(mesh.visible, false)
})

test('The meter stops at the cup or missing ground and remains bounded for extreme zoom', () => {
  const c = lane({ length: 28, walls: 15 })
  const { view, b } = setup(c, 320, 568)
  const close = { ...b, z: c.cup.z + 0.23 }
  assert.deepEqual(meterSegments(close, guideline(c, close, 0, 'line'), view), [])
  const eye = { ...b, x: 900 }
  assert.deepEqual(meterSegments(eye, guideline(c, eye, 0, 'line'), view), [])
  for (const zoom of [0.05, 1, 7]) {
    view.camera.zoom = zoom
    view.camera.updateProjectionMatrix()
    for (let yaw = 0; yaw < 360; yaw += 2) {
      const dots = meterSegments(b, guideline(c, b, yaw, 'bank'), view)
      assert.ok(dots.length <= 64)
      for (const dot of dots) assert.ok(Number.isFinite(dot.x + dot.y + dot.p.x + dot.p.z + dot.p.y))
    }
  }
})
