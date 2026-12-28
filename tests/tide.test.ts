import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { compile, WATER } from '../src/course/geometry'
import { template } from '../src/editor/templates'
import { reflectCamera, waterSheet, waveRoom } from '../src/render/surfaces/tide'
import { MIRROR_LAYER, WORLD_LAYER, WATER_LAYER } from '../src/render/types'

test('Mirror projection agrees with waterline on shifted phone, desktop and overview cameras', () => {
  const project = new T.Matrix4(),
    mirror = new T.PerspectiveCamera()
  for (const [w, h, x, y] of [
    [1280, 720, 0, 0],
    [390, 844, 0, -94],
    [844, 390, 132, 34],
    [1400, 800, -217, 0],
  ]) {
    const camera = new T.PerspectiveCamera(54, w / h, 0.022, 323)
    camera.position.set(1.46, 2.4, 1.98)
    camera.lookAt(-1, 0.35, -6.8)
    camera.setViewOffset(w, h, x, y, w, h)
    camera.updateMatrixWorld()
    const before = { ...camera.view }
    assert(reflectCamera(mirror, camera, project))
    assert.deepEqual(camera.view, before)
    assert.equal(mirror.layers.isEnabled(WATER_LAYER), false)
    assert.equal(mirror.layers.isEnabled(0), false)
    assert(mirror.layers.isEnabled(WORLD_LAYER))
    assert(mirror.layers.isEnabled(MIRROR_LAYER))
    for (const xx of [-2, -1, 0, 1.05]) {
      const p = new T.Vector3(xx, WATER, -5.7)
      const normal = p.clone().project(camera),
        reflected = p.clone().applyMatrix4(project)
      assert(Math.abs(normal.x - reflected.x) < 1e-10)
      assert(Math.abs(normal.y + reflected.y) < 1e-10)
      assert(
        p
          .clone()
          .setY(WATER - 0.04)
          .applyMatrix4(project).z < -1,
      )
      assert(
        p
          .clone()
          .setY(WATER + 0.06)
          .applyMatrix4(project).z > -1,
      )
    }
  }
})
test('Sea mesh resolves the near field but stays low cost in the desert. A sea-level lane limits swell.', () => {
  const plane = waterSheet(false),
    sand = waterSheet(true)
  const attribute = plane.getAttribute('position')
  assert.equal(sand.getAttribute('position').count, 4)
  assert(attribute.count <= 7000)
  assert.equal(attribute.getX(0), -170)
  assert.equal(attribute.getX(attribute.count - 1), 170)
  assert(attribute.getX(41) - attribute.getX(40) < 0.19)
  plane.dispose()
  sand.dispose()
  const hole = template('pier', 'line')
  assert.equal(waveRoom(compile(hole)), 1)
  for (const p of hole.parts) p.y = WATER + 0.012
  assert.equal(waveRoom(compile(hole)), 0)
})
