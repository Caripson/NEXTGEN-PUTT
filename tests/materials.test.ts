import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { PendingMaterials, disposeTree } from '../src/render/art'

test('A replacement frame can reuse programs without keeping geometry, instance buffers or owned maps', () => {
  const events: string[] = []
  const texture = new T.Texture(),
    shared = new T.Texture()
  shared.userData.shared = true
  const paint = new T.MeshLambertMaterial({ map: texture, alphaMap: shared })
  const depth = new T.MeshDepthMaterial()
  const geo = new T.BoxGeometry()
  const mesh = new T.InstancedMesh(geo, paint, 3)
  mesh.customDepthMaterial = depth
  const group = new T.Group().add(mesh, new T.Mesh(geo, paint))
  const scene = new T.Scene().add(group)
  mesh.addEventListener('dispose', () => events.push('instances'))
  geo.addEventListener('dispose', () => events.push('geometry'))
  texture.addEventListener('dispose', () => events.push('owned'))
  shared.addEventListener('dispose', () => events.push('shared'))
  paint.addEventListener('dispose', () => events.push('colour'))
  depth.addEventListener('dispose', () => events.push('depth'))
  const pending = new PendingMaterials()
  disposeTree(group, pending)
  assert.equal(scene.children.length, 0)
  assert.deepEqual(events.sort(), ['geometry', 'instances', 'owned'])
  pending.release()
  pending.release()
  assert.deepEqual(events.sort(), ['colour', 'depth', 'geometry', 'instances', 'owned'])
  shared.dispose()
  assert.equal(events.at(-1), 'shared')
})

test('Unrendered replacements and normal teardown dispose each material once', () => {
  const pending = new PendingMaterials()
  let releases = 0
  const first = new T.MeshBasicMaterial()
  first.addEventListener('dispose', () => releases++)
  disposeTree(new T.Points(new T.BufferGeometry(), first), pending)
  disposeTree(new T.Line(new T.BufferGeometry(), first), pending)
  pending.release()
  assert.equal(releases, 1)
  const second = new T.SpriteMaterial()
  second.addEventListener('dispose', () => releases++)
  disposeTree(new T.Sprite(second))
  assert.equal(releases, 2)
  pending.release()
  assert.equal(releases, 2)
})
