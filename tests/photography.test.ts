import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { point, seeded } from '../src/course/model'
import { Flight } from '../src/replay/flight'
import { Exposure, shutterTime } from '../src/render/surfaces/exposure'
import { Chase } from '../src/render/chase'
import { ObjectShutter, displaced } from '../src/render/surfaces/shutter'

test('Follow a bank from past samples only with the same lens at 30, 60, 120 Hz and on a replay seek', () => {
  const track = new Flight()
  for (let n = 0; n <= 360; n++)
    track.write(
      n,
      point(0.061 * Math.max(0, n - 130), 0.5 * Math.sin(n / 32), -0.072 * Math.min(n, 130)),
    )
  const run = (stride: number) => {
    const rig = new Chase()
    const result = []
    let previous = 0
    for (let cursor = 0; cursor <= 360; cursor += stride) {
      const lens = rig.sample({ track, cursor })
      if (cursor <= 21) assert.deepEqual(lens, new Chase().sample())
      assert(Math.abs(lens.roll) < 0.029)
      assert(Math.abs(lens.yaw - previous) < 1 * stride)
      previous = lens.yaw
      if (cursor % 4 === 0) result.push(lens)
    }
    for (const tick of [348, 148, 60, 8, 252]) {
      const replay = rig.sample({ track, cursor: tick })
      assert.deepEqual(replay, result[tick / 4])
    }
    return result
  }
  const samples = run(4)
  assert.deepEqual(samples, run(2))
  assert.deepEqual(samples, run(1))
  assert(samples[27].back > 0.53 && samples[27].fov > 2.7)
  assert(Math.abs(samples[90].yaw - 90) < 0.22)
  // A future bank cannot affect the live image before impact.
  const index = 115
  const operator = new Chase()
  const first = operator.sample({ track, cursor: index })
  track.data.fill(0, (index + 1) * 3)
  assert.deepEqual(new Chase().sample({ track, cursor: index }), first)
  assert.deepEqual(operator.sample(), new Chase().sample())
})

test('Freeze, seek, wrapping vehicle and tiny vibrations produce no screen velocity', () => {
  const dt = 1 / 60,
    old = new T.Matrix4(),
    current = old.clone()
  assert(!displaced(current, old, dt))
  current.makeRotationY(0.031)
  assert(displaced(current, old, dt))
  for (const delta of [0, -1, 0.21, 1]) assert(!displaced(current, old, delta))
  assert(!displaced(current.makeTranslation(0, 0, 0.0001), old, dt))
  assert(displaced(current.makeTranslation(-0.16, 0, 0), old, dt))
  assert(!displaced(current.makeTranslation(6, 0, 0), old, dt))
})

test('The velocity pass draws only marked moving subjects and restores the camera, shadows and targets after an exception', () => {
  const lens = new ObjectShutter()
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera()
  const g = new T.BoxGeometry(0.4, 0.1, 0.76)
  const arm = new T.Mesh(g),
    ball = new T.Mesh(g),
    deck = new T.Mesh(g)
  const train = new T.Group()
  train.userData.shutter = true
  train.add(arm)
  const mill = new T.InstancedMesh(g, new T.MeshBasicMaterial(), 3)
  mill.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mill.userData.shutter = true
  scene.add(train, mill, ball, deck)
  lens.bind(scene)
  assert.equal(lens.candidates, 2)
  const frame = new T.WebGLRenderTarget(440, 300)
  const background = (scene.background = new T.Color(0xfe8a86))
  let output: T.WebGLRenderTarget | null = frame
  let calls = 0
  const stub = {
    shadowMap: { autoUpdate: true },
    getClearAlpha: () => 1,
    getClearColor: () => {},
    setClearColor: () => {},
    getRenderTarget: () => output,
    setRenderTarget: (target: T.WebGLRenderTarget | null) => {
      output = target
    },
    render: () => {
      calls++
      assert(output !== frame)
      assert.equal(scene.background, null)
      assert(!camera.layers.test(ball.layers) && !camera.layers.test(deck.layers))
      if (calls === 1) {
        assert(camera.layers.test(arm.layers))
        assert(!camera.layers.test(mill.layers))
      } else if (calls === 2) {
        assert(camera.layers.test(mill.layers))
        assert(!camera.layers.test(arm.layers))
        throw Error('interrupted draw')
      }
    },
  }
  const render = (at: number) => {
    scene.updateMatrixWorld()
    return lens.draw(stub as unknown as T.WebGLRenderer, scene, camera, frame, 'high', at)
  }
  assert.equal(render(1), null)
  camera.position.z = 3
  ball.position.x = 2
  assert.equal(render(1.02), null)
  train.rotation.z = 0.041
  assert(render(1.04)?.isTexture)
  assert.equal(render(1.04), null)
  mill.setMatrixAt(1, new T.Matrix4().makeRotationZ(0.3))
  mill.instanceMatrix.needsUpdate = true
  assert.throws(() => render(1.06), /interrupted draw/)
  assert.equal(scene.overrideMaterial, null)
  assert.equal(scene.background, background)
  assert(scene.matrixWorldAutoUpdate && stub.shadowMap.autoUpdate)
  assert.equal(output, frame)
  for (const node of [arm, ball, mill, deck, camera]) assert.equal(node.layers.mask, 1)
  assert.equal(calls, 2)
  lens.release()
  assert.equal(lens.candidates, 0)
  frame.dispose()
  mill.dispose()
  g.dispose()
})

test('The shutter skips subpixel boats and off-screen flocks, including instances that leave the original bounds', () => {
  const view = new T.PerspectiveCamera(54, 16 / 9, 0.06, 170)
  const frame = new T.WebGLRenderTarget(1280, 720)
  const lens = new Exposure()
  lens.begin(view, frame, shutterTime)
  const box = new T.BoxGeometry(1, 0.2, 1)
  const craft = new T.Mesh(box, new T.MeshBasicMaterial())
  const previous = new T.Matrix4().makeTranslation(0, 0, -24)
  craft.matrixWorld.makeTranslation(0.01, 0, -24)
  assert(!lens.covers(craft, previous))
  craft.matrixWorld.makeTranslation(0.18, 0, -24)
  assert(lens.covers(craft, previous))
  craft.matrixWorld.makeTranslation(60, 0, -24)
  assert(!lens.covers(craft, previous))
  const flock = new T.InstancedMesh(box, craft.material, 2)
  flock.setMatrixAt(0, craft.matrixWorld)
  flock.setMatrixAt(1, craft.matrixWorld)
  flock.computeBoundingSphere()
  const then = new T.DataTexture(
    new Float32Array(flock.instanceMatrix.array),
    4,
    2,
    T.RGBAFormat,
    T.FloatType,
  )
  assert(!lens.covers(flock, flock.matrixWorld, then))
  flock.setMatrixAt(1, previous)
  assert(lens.covers(flock, flock.matrixWorld, then))
  frame.dispose()
  then.dispose()
  craft.material.dispose()
  flock.dispose()
  box.dispose()
})

test('Every visibly streaking vertex survives the cull on a phone and widescreen, including a shifted lens', () => {
  const random = seeded(720)
  const budget = new Exposure()
  const cube = new T.BoxGeometry(1, 0.6, 1.4)
  cube.translate(0.12, -0.03, 0.22)
  const mover = new T.Mesh(cube, new T.MeshBasicMaterial())
  const before = new T.Matrix4()
  const vertex = new T.Vector3(),
    now = new T.Vector3(),
    prior = new T.Vector3()
  let obvious = 0,
    rejected = 0
  for (const [width, height] of [
    [390, 844],
    [1920, 1080],
  ]) {
    const frame = new T.WebGLRenderTarget(width, height)
    const cam = new T.PerspectiveCamera(52, width / height, 0.028, 350)
    cam.position.set(1, 1.3, 4)
    cam.lookAt(-3, 1, -17)
    cam.updateMatrixWorld()
    cam.setViewOffset(width, height, 0.13 * width, -0.06 * height, width, height)
    for (const dt of [1 / 120, 1 / 60, 1 / 30]) {
      budget.begin(cam, frame, dt)
      for (let i = 0; i < 240; i++) {
        const z = 4 - random() * 45
        const x = (random() - 0.5) * (10 - z) * 1.5
        const y = random() * 4 - 2
        mover.matrixWorld.makeRotationY(random() * 6).setPosition(x, y, z)
        const speed = i % 2 === 0 ? 0.14 : 6
        before.copy(mover.matrixWorld).multiply(new T.Matrix4().makeRotationZ(dt * speed * random()))
        before.setPosition(
          x - dt * speed * (random() - 0.5),
          y + dt * speed * random(),
          z + dt * speed * random(),
        )
        const allowed = budget.covers(mover, before)
        if (!allowed) rejected++
        for (let v = 0; v < cube.attributes.position.count; v++) {
          vertex.fromBufferAttribute(cube.attributes.position, v)
          now.copy(vertex).applyMatrix4(mover.matrixWorld).project(cam)
          if (Math.max(Math.abs(now.x), Math.abs(now.y), Math.abs(now.z)) > 1) continue
          prior.copy(vertex).applyMatrix4(before).project(cam)
          const stroke =
            (Math.hypot((now.x - prior.x) * width, (now.y - prior.y) * height) * 0.5 * shutterTime) / dt
          if (stroke > 0.63) {
            assert(allowed)
            obvious++
          }
        }
      }
    }
    frame.dispose()
  }
  assert(obvious > 1000 && rejected > 130)
  cube.dispose()
  mover.material.dispose()
})
