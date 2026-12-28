import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Breakers, landscapeGrid, shoreline } from '../src/render/coast'
import { distance, point, seeded } from '../src/course/model'
import { WATER } from '../src/course/geometry'
import { disposeTree } from '../src/render/art'

test('Surf follows the actual shore on slopes, including edges exactly at tide', () => {
  for (const shift of [0, 0.125, -0.75]) {
    const beach = landscapeGrid(12, 8, (u, v) => [point(12 * u, 2 * v - 1, 16 * v), '#eed9ad'], 'sand')
    let length = 0
    shoreline(beach.geometry, shift, (a, b) => {
      for (const p of [a, b]) {
        assert.equal(p.y, shift)
        assert.equal(p.z, 8 * (shift + 1))
      }
      length += distance(a, b)
    })
    assert.equal(length, 12)
    const waves = new Breakers()
    waves.shore(beach.geometry, shift, seeded(962))
    const foam = waves.build()
    const vertices = foam.geometry.getAttribute('position')
    assert.ok(vertices.count >= 8)
    for (let i = 0; i < vertices.count; i += 4) {
      let z = 0
      for (let j = 0; j < 4; j++) {
        z += vertices.getZ(i + j) / 4
        assert.ok(Math.abs(vertices.getY(i + j) - WATER - 0.036) < 1e-6)
      }
      assert.ok(Math.abs(z - 8 * (shift + 1)) < 1e-6)
    }
    disposeTree(foam)
    disposeTree(beach)
  }
})

test('Two island coasts remain separate, with no foam across a dry or submerged flat', () => {
  const mesh = landscapeGrid(
    80,
    48,
    (u, v) => {
      const x = (u - 0.5) * 24,
        z = (v - 0.5) * 14
      return [point(x, 3 - Math.hypot(Math.abs(x) - 6, z), z), '#eed9ad']
    },
    'sand',
  )
  const lengths = [0, 0]
  shoreline(mesh.geometry, 0, (a, b) => {
    assert.ok(a.x * b.x > 0)
    for (const p of [a, b]) assert.ok(Math.abs(Math.hypot(Math.abs(p.x) - 6, p.z) - 3) < 0.01)
    lengths[Number(a.x > 0)] += distance(a, b)
  })
  for (const length of lengths) assert.ok(Math.abs(length - 6 * Math.PI) < 0.05)
  for (const y of [-20, 20]) shoreline(mesh.geometry, y, () => assert.fail('unexpected breaker'))
  disposeTree(mesh)
})
