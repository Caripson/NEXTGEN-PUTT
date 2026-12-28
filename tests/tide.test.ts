import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { compile, WATER } from '../src/course/geometry'
import { part } from '../src/course/model'
import {
  reflectingSurface,
  PlanarReflection,
  bindDeck,
  unbindDeck,
} from '../src/render/surfaces/reflection'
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

test('The varnish pass excludes the polished plane itself and handles a raised wet surface', () => {
  const view = new T.PerspectiveCamera(),
    camera = new T.PerspectiveCamera(51, 1.66, 0.018, 290)
  camera.position.set(1, 5, 3)
  camera.lookAt(0, 3, -4)
  camera.updateMatrixWorld()
  const projection = new T.Matrix4()
  assert(reflectCamera(view, camera, projection, 3, 0.014))
  const p = new T.Vector3(0, 3, -4)
  assert(p.clone().applyMatrix4(projection).z < -1)
  assert(p.clone().setY(3.018).applyMatrix4(projection).z > -1)
  assert(Math.abs(p.clone().project(camera).y + p.clone().applyMatrix4(projection).y) < 1e-8)
  const hole = template('Reflections', 'line')
  assert.equal(reflectingSurface(compile(hole)).level, undefined)
  hole.conditions.weather = 'rain'
  assert.equal(reflectingSurface(compile(hole)).level, 0)
  hole.conditions.weather = 'clear'
  hole.parts[1].surface = 'wood'
  hole.parts[1].y = 3
  assert.equal(reflectingSurface(compile(hole)).level, 3)
  hole.parts.push({ ...part('water', 'pond', 0, -2, 2.4), width: 2, length: 2, drape: true })
  const surface = reflectingSurface(compile(hole))
  assert.equal(surface.level, 3)
  assert(surface.pool)
  const kit = {
    ngDeckProjection: { value: new T.Matrix4() },
    ngDeck: { value: new T.Vector3() },
    ngDeckMap: { value: null as T.Texture | null },
  }
  const mirror = new PlanarReflection()
  bindDeck(kit, mirror, surface.level)
  assert.equal(kit.ngDeckMap.value, mirror.map)
  assert.equal(kit.ngDeck.value.x, 3)
  unbindDeck(kit)
  assert.equal(kit.ngDeckMap.value, null)
  assert.equal(kit.ngDeck.value.y, 0)
  mirror.dispose()
})

import { Waterline, shorelineFrame } from '../src/render/surfaces/waterline'

test('A cached waterline cuts the real supports, leaves out boats and gives the renderer back intact', () => {
  const h = template('Island', 'jump')
  h.parts.push({ ...part('island', 'rock', 12, 3, 0.12, 37), width: 11, length: 19 })
  const c = compile(h)
  const frame = shorelineFrame(c)
  const mask = new Waterline()
  mask.clear(c)
  const scene = new T.Scene()
  const stationary = new T.Group(),
    boat = new T.Group(),
    hidden = new T.Group()
  boat.userData.drifting = hidden.userData.drifting = true
  hidden.visible = false
  scene.add(stationary, boat, hidden)
  const before = (scene.overrideMaterial = new T.MeshBasicMaterial())
  let captures = 0,
    fail = false
  const buffer = new T.WebGLRenderTarget()
  let current = buffer
  let clear = new T.Color('#aa0231'),
    alpha = 0.49
  const mock = {
    getRenderTarget: () => current,
    setRenderTarget: (q: T.WebGLRenderTarget) => (current = q),
    getClearColor: (out: T.Color) => out.copy(clear),
    getClearAlpha: () => alpha,
    setClearColor: (color: T.ColorRepresentation, a: number) => {
      clear = new T.Color(color)
      alpha = a
    },
    shadowMap: { autoUpdate: true },
    render: (s: T.Scene, cam: T.OrthographicCamera) => {
      captures++
      assert.equal(s, scene)
      assert.notEqual(s.overrideMaterial, before)
      assert.ok(stationary.visible && !boat.visible && !hidden.visible)
      assert.equal(mock.shadowMap.autoUpdate, false)
      assert.ok(!cam.layers.isEnabled(WATER_LAYER))
      assert.ok(cam.layers.isEnabled(MIRROR_LAYER))
      cam.updateMatrixWorld()
      const v = new T.Vector3(frame.x + 2, WATER, frame.z - 3).project(cam)
      assert.ok(Math.abs(v.x - 4 / frame.span) < 1e-8)
      for (const depth of [0.09, 0.82, 1.8]) {
        const submerged = new T.Vector3(frame.x, WATER - depth, frame.z).project(cam)
        assert.ok(Math.abs(submerged.z) < 1)
      }
      assert.ok(Math.abs(new T.Vector3(frame.x, WATER + 0.23, frame.z).project(cam).z) > 1)
      assert.ok(Math.abs(v.y + 6 / frame.span) < 1e-8)
      if (fail) throw new Error('test interruption')
    },
  }
  const renderer = mock as unknown as T.WebGLRenderer
  mask.capture(renderer, scene, 'low')
  assert.equal(captures, 0)
  mask.capture(renderer, scene, 'medium')
  mask.capture(renderer, scene, 'medium')
  assert.equal(captures, 1)
  mask.capture(renderer, scene, 'high')
  assert.equal(captures, 2)
  assert.ok(mask.uniforms.ngShoreMap.value)
  assert.equal(mask.uniforms.ngShoreMap.value.generateMipmaps, true)
  mask.clear(c)
  assert.equal(mask.uniforms.ngShoreMap.value, null)
  fail = true
  assert.throws(() => mask.capture(renderer, scene, 'high'), /test interruption/)
  assert.equal(current, buffer)
  assert.equal(alpha, 0.49)
  assert.ok(clear.equals(new T.Color('#aa0231')))
  assert.ok(boat.visible && !hidden.visible)
  assert.equal(scene.overrideMaterial, before)
  assert.equal(mock.shadowMap.autoUpdate, true)
  mask.dispose()
  before.dispose()
  buffer.dispose()
})
