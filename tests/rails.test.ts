import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Raycaster, Vector3 } from 'three'
import { RAIL, R, segment, type Wall } from '../src/course/geometry'
import { DEG, blend, direction, part, point } from '../src/course/model'
import { Art, disposeTree } from '../src/render/art'
import { moulding, railJoints } from '../src/render/objects/moulding'

function boards(shape: 'rail' | 'lip' | 'box', walls: Wall[]) {
  const cuts = railJoints(walls)
  const art = new Art('rail')
  for (const wall of walls) {
    const { a, b } = wall
    art.board(
      shape,
      blend(a, b, 0.5),
      2 * RAIL,
      0.18,
      Math.hypot(wall.vx, wall.vz),
      'white',
      direction(a, b) * DEG,
      0,
      cuts.get(wall),
    )
  }
  return art.build()
}

test('Rail corners share a single cut without gaps or double surfaces in either direction', () => {
  const rail = part('rail', 'corner')
  const joint = point()
  for (const shape of ['rail', 'lip', 'box'] as const) {
    for (const mask of [0, 1, 2, 3]) {
      const walls = [point(0, 0, 1.3), point(2, 0, 0)].map((end, i) =>
        mask & (1 << i)
          ? segment(rail, end, joint, 0.18, RAIL, 'wood')
          : segment(rail, joint, end, 0.18, RAIL, 'wood'),
      )
      const model = boards(shape, walls)
      // Square cuts overlap on the inside and leave a hole on the outside.
      for (const sign of [-1, 1]) {
        for (const [x, z] of [
          [0.033, 0.016],
          [0.021, 0.037],
        ]) {
          const ray = new Raycaster(new Vector3(sign * x, 1, sign * z), new Vector3(0, -1, 0))
          assert.equal(ray.intersectObject(model).length, 1)
        }
      }
      disposeTree(model)
    }
  }
})

test('A curved return beside a straight has one exposed top and a continuous mitre', () => {
  const rail = part('rail', 'return')
  const joint = point(-0.09, 0, -0.24)
  const walls = [
    segment(rail, point(), point(0, 0, -3), 0.18, RAIL, 'wood'),
    segment(rail, point(-0.08), joint, 0.18, RAIL, 'wood'),
    segment(rail, joint, point(-0.122, 0, -0.48), 0.18, RAIL, 'wood'),
  ]
  for (const shape of ['lip', 'box'] as const) {
    const model = boards(shape, walls)
    const sample = (x: number, z: number) =>
      new Raycaster(new Vector3(x, 1, z), new Vector3(0, -1, 0), 0, 0.915).intersectObject(model)
    for (const z of [-0.06, -0.21, -0.26]) {
      const top = sample(-0.046, z).filter((hit) => Math.abs(hit.point.y - 0.09) < 0.001)
      assert.equal(top.length, 1)
    }
    const before = sample(joint.x, joint.z + 0.0001)
    const after = sample(joint.x, joint.z - 0.0001)
    assert(Math.abs(before[0].point.y - after[0].point.y) < 0.00001)
    disposeTree(model)
  }
})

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
