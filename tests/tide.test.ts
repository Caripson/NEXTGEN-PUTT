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

import { Footprint, nearestDeck } from '../src/render/surfaces/footprint'
import { original } from './helpers'
import { outline } from '../src/course/contour'

test('Painted varnish reflects on its own deck, without wasting passes on empty fields', () => {
  const h = template('Painted wood', 'line')
  const felt = reflectingSurface(compile(h), true)
  assert(felt.extent.isEmpty())
  const paint = {
    ...part('inlay', 'stripe', 0, -2, 0.013, 32),
    width: 0.17,
    length: 1.9,
    surface: 'wood' as const,
    drape: true,
  }
  h.parts.push(paint)
  const deck = reflectingSurface(compile(h))
  assert.equal(deck.level, 0)
  assert(!deck.pool)
  for (const p of outline(paint)) assert(deck.extent.containsPoint(new T.Vector2(p.x, p.z)))
  assert(!deck.extent.containsPoint(new T.Vector2(0, 0)))
  paint.x = 40
  assert.equal(reflectingSurface(compile(h)).level, undefined)
})

test('Polished footprint covers every projected sample, including ripple and blur at shifted edges', () => {
  const area = new Footprint(),
    proj = new T.Matrix4(),
    cam = new T.PerspectiveCamera()
  const rect = new T.Vector4()
  let samples = 0,
    reduced = 0
  for (const [w, h, dx, dy] of [
    [592, 333, 0, 0],
    [192, 348, -23, 76],
    [348, 173, 54, -8],
  ]) {
    const eye = new T.PerspectiveCamera(54, w / h, 0.018, 300)
    eye.position.set(0.13, 1.08, 0.41)
    eye.lookAt(0, 0, -3.3)
    eye.setViewOffset(w, h, dx, dy, w, h)
    eye.updateMatrixWorld()
    assert(reflectCamera(cam, eye, proj, 0, 0.014))
    for (const z of [-19, -10, -3, -1, 0, 1.29, 4]) {
      for (const x of [-4, -0.79, 0, 1.27]) {
        const bounds = new T.Box2(new T.Vector2(x - 0.65, z - 1.6), new T.Vector2(x + 0.65, z + 1.6))
        const visible = area.project(rect, bounds, 0, proj, w, h)
        if (z === 4) assert(!visible)
        if (visible && rect.z * rect.w < w * h * 0.5) reduced++
        for (let i = 0; i <= 12; i++)
          for (let j = 0; j <= 16; j++) {
            const p = new T.Vector4(x - 0.65 + (i * 1.3) / 12, 0, z - 1.6 + j * 0.2, 1).applyMatrix4(
              proj,
            )
            if (p.w < 0.021) continue
            const u = w * (0.5 + (0.5 * p.x) / p.w),
              v = h * (0.5 + (0.5 * p.y) / p.w)
            for (const s of [-1, 0, 1]) {
              const a = u + s * (w * 0.0438 + 7.9),
                b = v - s * (h * 0.0438 + 7.9)
              if (a < 0 || b < 0 || a >= w || b >= h) continue
              assert(
                visible && a >= rect.x && b >= rect.y && a < rect.x + rect.z && b < rect.y + rect.w,
              )
              samples++
            }
          }
      }
    }
  }
  assert(samples > 10000)
  assert(reduced > 10)
})
test('Tokyo rain selects the wet terrace below a jump while a dry or ordinary felt lane avoids an extra pass', () => {
  const h = original('neon-cascade')
  const c = compile(h)
  const deck = reflectingSurface(c)
  assert(deck.wet)
  assert(deck.decks.size >= 2 && deck.decks.size <= 20)
  assert.equal(nearestDeck(deck.decks, c.tee), 6.2)
  const water = h.parts.find((p) => p.kind === 'water')!
  assert.equal(nearestDeck(deck.decks, { ...water, y: water.y + 0.055 }), 4.05)
  for (const p of outline(water)) assert(deck.decks.get(4.05)!.containsPoint(new T.Vector2(p.x, p.z)))
  assert.equal(nearestDeck(deck.decks, { ...c.tee, y: c.tee.y + 0.76 }), 6.2)
  for (const [y, box] of deck.decks) {
    const mid = box.getCenter(new T.Vector2())
    assert.equal(nearestDeck(deck.decks, { x: mid.x, y: y + 0.055, z: mid.y }), y)
  }
  h.conditions.weather = 'clear'
  const dry = reflectingSurface(compile(h))
  assert(!dry.wet)
  assert.equal(dry.decks.size, 0)
  assert.equal(nearestDeck(dry.decks, c.tee), undefined)
})

test('Singapore rain reflects the built-in terrace lights only while illuminated rails are present', () => {
  const h = original('singapore')
  const c = compile(h)
  assert(reflectingSurface(c, false).extent.isEmpty())
  const wet = reflectingSurface(c, true)
  assert.equal(nearestDeck(wet.decks, c.tee), c.tee.y)
  assert.equal(nearestDeck(wet.decks, c.cup), c.cup.y)
  for (const p of h.parts) if (p.kind === 'straight') p.walls = 0
  const open = reflectingSurface(compile(h), true)
  assert(open.extent.isEmpty())
  assert.equal(open.decks.size, 0)
})
