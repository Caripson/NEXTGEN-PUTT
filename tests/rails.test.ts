import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { RAIL, R } from '../src/course/geometry'
import { moulding } from '../src/render/objects/moulding'

test('Rounded rails retain the full collider width at ball height and have closed, outward facing caps', () => {
  for (const lip of [false, true]) {
    const g = moulding(lip)
    const p = g.getAttribute('position'),
      n = g.getAttribute('normal'),
      indices = g.getIndex()!
    g.computeBoundingBox()
    assert.deepEqual(g.boundingBox!.min.toArray(), [-0.5, -0.5, -0.5])
    assert.deepEqual(g.boundingBox!.max.toArray(), [0.5, 0.5, 0.5])
    const areas = new Map<string, number>()
    for (let i = 0; i < indices.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((j) => new Vector3().fromBufferAttribute(p, indices.getX(i + j)))
      const cross = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
      assert.ok(cross.dot(new Vector3().fromBufferAttribute(n, indices.getX(i))) > 0.6)
      const edge = (x: Vector3, y: Vector3) => {
        const id = (v: Vector3) =>
          v
            .toArray()
            .map((f) => Math.round(f * 1e6))
            .join(',')
        const key = [id(x), id(y)].sort().join('/')
        areas.set(key, (areas.get(key) ?? 0) + 1)
      }
      edge(a, b)
      edge(b, c)
      edge(c, a)
    }
    assert.ok([...areas.values()].every((count) => count === 2))
    if (!lip) {
      const h = 0.18 - 0.027 * 0.75
      for (const side of [-1, 1]) {
        const face = []
        for (let i = 0; i < p.count; i++) {
          if (p.getX(i) * 2 * RAIL === side * RAIL && Math.abs(n.getX(i)) > 0.99)
            face.push((0.5 + p.getY(i)) * h)
        }
        assert.ok(Math.min(...face) < R && Math.max(...face) > R)
      }
    }
    g.dispose()
  }
})
