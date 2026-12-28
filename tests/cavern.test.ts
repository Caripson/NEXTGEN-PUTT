import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { point, seeded } from '../src/course/model'
import { cascades } from '../src/render/cenote'
import { sceneryBounds } from '../src/render/clearance'
import { Art, disposeTree } from '../src/render/art'
import { quartz } from '../src/render/objects/crystal'
import { decor } from '../src/render/props'
import { lane } from './helpers'

test('Quartz stays closed at tilted shoulders, at both tessellation levels and along a thin vein', () => {
  for (const fine of [true, false]) {
    const rnd = seeded(623)
    for (const axis of [
      point(0.5, 0.2, 0.4),
      point(0.003, 0.781, -0.312),
      point(0, -1),
      point(0.01, 0.01, 1.3),
    ]) {
      const art = new Art()
      quartz(art, point(), axis, axis.z > 1 ? 0.002 : 0.147, '#51aae7', rnd, fine)
      const geo = art.rigidGeometry()
      const a = geo.getAttribute('position')
      const at = (i: number) => [a.getX(i), a.getY(i), a.getZ(i)].join(',')
      const edges = new Map<string, number>()
      for (let i = 0; i < a.count; i += 3) {
        for (let j = 0; j < 3; j++) {
          const u = at(i + j),
            v = at(i + ((j + 1) % 3))
          assert.notEqual(u, v)
          const key = [u, v].sort().join(';')
          edges.set(key, (edges.get(key) ?? 0) + 1)
        }
      }
      assert.equal(a.count / 3, fine ? 48 : 24)
      for (const count of edges.values()) assert.equal(count, 2)
      geo.dispose()
    }
  }
})

test('Background falls, rock faces and spray are set back from narrow tees and raised decks', () => {
  for (const [width, y] of [
    [0.77, 0],
    [4, 2.2],
    [11, 8.7],
  ]) {
    const bounds = sceneryBounds(lane({ width, y, length: 7.3 }))
    const pair = cascades(bounds)
    assert.equal(pair.length, 2)
    for (const [i, p] of pair.entries()) {
      for (const high of [true, false]) {
        const { group } = decor([p], high)
        group.updateMatrixWorld(true)
        const box = new T.Box3().setFromObject(group)
        const edge = i ? box.min.x - bounds.maxX : bounds.minX - box.max.x
        assert.ok(edge > 0.35, 'clearance ' + edge)
        let streams = 0,
          mist = 0
        group.traverse((o) => {
          if (o instanceof T.Mesh && o.material.userData.finish === 'cascade') {
            streams++
            const flow = o.geometry.getAttribute('flow')
            assert.equal(flow.count, o.geometry.getAttribute('position').count)
            assert.ok(flow.array.every(Number.isFinite))
          }
          if (o instanceof T.Points) mist++
        })
        assert.equal(streams, 1)
        assert.equal(mist, 1)
        disposeTree(group)
      }
    }
  }
})
