import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { point } from '../src/course/model'
import { Flight } from '../src/replay/flight'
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
