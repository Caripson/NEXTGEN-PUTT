import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { Mesh, Vector3 } from 'three'
import { point, seeded } from '../src/course/model'
import { Glacier } from '../src/render/objects/ice'
import { sockProfile } from '../src/render/objects/windsock'
import { disposeTree } from '../src/render/art'

function shelf(seed: number, detail: boolean, mirror: boolean, floe: boolean) {
  const ice = new Glacier()
  const at = (x: number, y: number, z: number) => point(mirror ? -x : x, y, -z)
  ice.add(at, seeded(seed), '#a6cfe1', detail, mirror, floe)
  const group = ice.build()
  const mesh = group.children[0]
  assert.ok(mesh instanceof Mesh)
  const g = mesh.geometry
  const p = g.getAttribute('position'),
    normal = g.getAttribute('normal')
  const index = g.getIndex()!
  const vertices = Array.from({ length: p.count }, (_, i) => new Vector3().fromBufferAttribute(p, i))
  const edges = new Map<string, number>()
  let volume = 0
  for (let i = 0; i < index.count; i += 3) {
    const ids = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]
    const [a, b, c] = ids.map((j) => vertices[j])
    const face = new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a))
    assert.ok(face.lengthSq() > 1e-16)
    volume += face.dot(a) / 6
    for (let j = 0; j < 3; j++) {
      const u = ids[j],
        v = ids[(j + 1) % 3]
      const key = Math.min(u, v) + ':' + Math.max(u, v)
      edges.set(key, (edges.get(key) ?? 0) + (v > u ? 1 : -1))
    }
  }
  assert.ok(volume > 0)
  assert.ok(Array.from(edges.values()).every((n) => n === 0))
  assert.equal(edges.size, index.count / 2)
  assert.equal(vertices.length - edges.size + index.count / 3, 2)
  assert.ok(vertices.some((v) => v.y < -0.3) && vertices.some((v) => v.y > 0.24))
  for (let i = 0; i < normal.count; i++)
    assert.ok(Math.abs(new Vector3().fromBufferAttribute(normal, i).length() - 1) < 1e-5)
  disposeTree(group)
  return vertices
}
test('The underwater foot and fractured roof form one closed outward-facing surface in both orientations', () => {
  for (const detail of [true, false]) {
    for (const floe of [true, false]) {
      const model = shelf(12, detail, false, floe)
      assert.deepEqual(model, shelf(12, detail, false, floe))
      assert.notDeepEqual(model, shelf(13, detail, false, floe))
      const mirrored = shelf(12, detail, true, floe)
      model.forEach(({ x, y, z }, i) => assert.ok(mirrored[i].distanceTo(new Vector3(-x, y, z)) < 1e-7))
    }
  }
})

test('Individual sleeves have different folds and a late gust does not jump ahead in time', () => {
  for (const seconds of [2, 315, 7500]) {
    const pose = sockProfile(30, seconds, 3.8, 1.3)
    const gust = sockProfile(30, seconds + 1 / 60, 3.82, 1.3)
    const other = sockProfile(30, seconds, 3.8, 4.2)
    assert.notDeepEqual(pose, other)
    assert.deepEqual(pose, sockProfile(30, seconds, 3.8, 1.3))
    pose.forEach(({ x, y, z }, i) =>
      assert.ok(Math.hypot(x - gust[i].x, y - gust[i].y, z - gust[i].z) < 0.008),
    )
  }
})
