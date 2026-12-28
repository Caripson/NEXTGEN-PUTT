import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { defaults, point } from '../src/course/model'
import { WeatherField } from '../src/render/weather'
import { petalShape } from '../src/render/objects/petal'
import type { SceneTime } from '../src/render/types'
import { windAt } from '../src/simulation/world'

test('A petal is a thin, folded surface with two lobes and a length under six centimetres at maximum scale', () => {
  const shape = new T.InstancedBufferGeometry()
  petalShape(shape)
  const p = shape.getAttribute('position')
  const n = shape.getAttribute('normal')
  const ix = shape.index!.array
  const top = p.count - 2
  assert.ok(p.getY(top) < p.getY(top - 1) && p.getY(top) < p.getY(top + 1))
  assert.ok(p.getZ(top) < p.getZ(top - 1))
  shape.computeBoundingBox()
  const size = shape.boundingBox!.getSize(new T.Vector3()).multiplyScalar(1.38)
  assert.ok(size.x > 0.02 && size.x < size.y && size.y < 0.06)
  assert.ok(size.z > 0 && size.z < 0.015)
  for (let i = 0; i < p.count; i++) {
    assert.ok(Math.abs(new T.Vector3().fromBufferAttribute(n, i).length() - 1) < 1e-5)
  }
  for (let i = 0; i < ix.length; i += 3) {
    const pos = (j: number) => new T.Vector3().fromBufferAttribute(p, ix[i + j])
    const face = new T.Triangle(pos(0), pos(1), pos(2))
    assert.ok(face.getArea() > 0)
    assert.ok(face.getNormal(new T.Vector3()).z > 0)
  }
})

test('Kyoto and explicit petals share one field. Reduced motion leaves no suspended objects in front of the ball', () => {
  const parent = new T.Group()
  const field = new WeatherField(parent)
  const env = { ...defaults(), place: 'kyoto' as const, vegetation: 1 }
  const time: SceneTime = {
    seconds: 1,
    wind: windAt(env, 2026, 120),
    tick: 120,
    daylight: 0.6,
    detail: 'high',
    reduced: false,
  }
  const ball = point(2, 1, 0),
    cup = point(2, 0, -12)
  const update = (patch: Partial<SceneTime> = {}) =>
    field.update({ ...time, ...patch }, new T.Vector3(), ball, cup, new T.Vector3(0, 1, 0))
  const batch = () => parent.children[0] as T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>
  field.set({ ...env, vegetation: 0 })
  assert.equal(parent.children.length, 0)
  field.set(env)
  update()
  const first = batch()
  const count = first.geometry.instanceCount
  assert.ok(first.visible && count > 0)
  assert.deepEqual(first.material.uniforms.ball.value.toArray(), [ball.x, ball.y, ball.z])
  assert.deepEqual(first.material.uniforms.cup.value.toArray(), [cup.x, cup.y, cup.z])
  for (const key of ['reduced', 'plan', 'survey']) {
    update({ [key]: true })
    assert.equal(first.visible, false)
    update()
    assert.equal(first.visible, true)
  }
  update({ detail: 'low' })
  assert.ok(first.geometry.instanceCount < count)
  field.set({ ...env, vegetation: 2 })
  update()
  assert.ok(first.geometry.instanceCount > count)
  field.set({ ...env, weather: 'petals' })
  update()
  assert.equal(first, batch())
  assert.equal(parent.children.length, 1)
  assert.equal(first.geometry.instanceCount, first.geometry.getAttribute('seed').count)
  const released: string[] = []
  first.material.addEventListener('dispose', () => released.push('material'))
  first.geometry.addEventListener('dispose', () => released.push('geometry'))
  field.set({ ...env, weather: 'rain' })
  update()
  assert.equal(parent.children.length, 1)
  assert.notEqual(batch(), first)
  assert.deepEqual(released.sort(), ['geometry', 'material'])
  assert.equal(batch().geometry.getAttribute('position').count, 4)
  field.set({ ...env, place: 'krabi', weather: 'clear' })
  assert.equal(parent.children.length, 0)
})
