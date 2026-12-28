import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { point, normalAngle, type Part } from '../src/course/model'
import { examples, placeSet } from '../src/editor/sets'
import { previewFrame } from '../src/render/placement'

test('Moving and turning each kit reuses its local geometry. Every model lands at its preview pose.', () => {
  const up = new Vector3(0, 1, 0)
  for (const [name, parts] of Object.entries(examples)) {
    const set = { name, parts, origin: point() }
    const original = structuredClone(parts)
    const shape = previewFrame(parts)
    for (const yaw of [-135, -15, 0, 45, 165]) {
      const posed = placeSet(set, point(-12.365, 2.4, -5.7), yaw)
      const { origin, local, angle } = previewFrame(posed)
      assert.deepEqual(local, shape.local)
      local.forEach((p, i) => {
        const world = new Vector3(p.x, p.y, p.z).applyAxisAngle(up, -angle)
        const target: Part = posed[i]
        assert.ok(Math.abs(world.x + origin.x - target.x) < 0.00001)
        assert.ok(Math.abs(world.y + origin.y - target.y) < 0.00001)
        assert.ok(Math.abs(world.z + origin.z - target.z) < 0.00001)
        assert.ok(Math.abs(normalAngle(p.yaw + origin.yaw - target.yaw)) < 0.00001)
      })
    }
    assert.deepEqual(parts, original)
  }
})
