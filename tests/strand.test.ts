import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { WATER } from '../src/course/geometry'
import { point } from '../src/course/model'
import { disposeTree } from '../src/render/art'
import { Strand } from '../src/render/strand'

test('tidal islands share a single shore, keep roots in the sand, face upwards and stay below the deck', () => {
  for (const high of [false, true]) {
    const geometry = new Strand()
    const base = point(-5.17, -0.24, -3.51)
    const at = geometry.bank(base, 1.58, '#abc', true, high)
    geometry.bank(point(6, -0.3, 1), 2.52, '#def', false, false)
    const mesh = geometry.build()
    assert.ok(mesh instanceof T.Mesh)
    const normal = mesh.geometry.getAttribute('normal')
    const pos = mesh.geometry.getAttribute('position')
    for (let i = 0; i < normal.count; i++) {
      assert.ok(normal.getY(i) > 0.001)
      assert.ok(pos.getY(i) <= base.y + 0.000001)
    }
    const ray = new T.Raycaster()
    for (let a = 0; a < 360; a += 7) {
      assert.equal(at(a, 1).y, WATER)
      const root = at(a, 0.69)
      ray.set(new T.Vector3(root.x, 1, root.z), new T.Vector3(0, -1, 0))
      const [hit] = ray.intersectObject(mesh)
      assert.ok(hit)
      assert.ok(root.y - 0.098 < hit.point.y)
    }
    disposeTree(mesh)
  }
})
