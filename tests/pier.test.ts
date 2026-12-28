import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { Art, disposeTree } from '../src/render/art'
import { pierRows, pier, edgeBoards, clearBelow } from '../src/render/objects/pier'
import { part, point, offset, LEFT, RIGHT } from '../src/course/model'
import { compile, RAIL, WATER } from '../src/course/geometry'
import { lane, original } from './helpers'

test('Open edges read as drops and deck decoration does not create a ledge past the collision boundary', () => {
  const c = lane({ width: 2.4, length: 9, walls: 0 })
  const art = new Art()
  edgeBoards(c, art, 'high')
  const m = art.build()
  m.updateMatrixWorld(true)
  const box = new T.Box3().setFromObject(m)
  assert.ok(box.min.x >= -1.2 - RAIL && box.max.x <= 1.2 + RAIL)
  assert.ok(box.max.y < -0.04 && box.min.y >= -0.16)
  disposeTree(m)
})
test('Lower lanes are kept free of piles and diagonal braces when two decks cross', () => {
  const bridge = {
    ...part('bridge', 'upper', -5, -8, 1.25, 90),
    length: 10,
    width: 2.6,
    walls: LEFT | RIGHT,
  }
  const c = lane({ width: 3 }, [bridge])
  const upper = pierRows(c).filter((r) => r.owner === 'upper')
  assert.ok(upper.length >= 2)
  for (const row of upper) for (const p of row.pair) assert.ok(Math.abs(p.x) > 1.81)
  const isolated = compile({ ...c.hole, parts: [bridge] })
  assert.ok(pierRows(isolated).length > upper.length)
  assert.deepEqual(pierRows(isolated, c), upper)
  assert.equal(clearBelow(c, 'upper', point(1.72, 1.25, -8)), false)
  assert.equal(clearBelow(c, 'upper', point(1.85, 1.25, -8)), true)
  assert.equal(clearBelow(c, 'upper', point(-3.12, WATER + 0.14, -8)), false)
  // A lower lane running under the middle of a bridge rules out the
  // crosspieces even though there is room for posts on both sides.
  const stacked = lane({ width: 0.98 }, [{ ...bridge, x: 0, z: 0, yaw: 0 }])
  const rows = pierRows(stacked).filter((r) => r.owner === 'upper')
  assert.ok(rows.length > 1 && rows.every((r) => !r.clear && r.pair.length === 2))
})
test('Supports use the same strip locations at every tier and stay bounded on a large draft', () => {
  const c = compile(original('krabi'))
  const rows = pierRows(c)
  for (const level of ['low', 'medium', 'high'] as const) {
    const posts = new Art('teak')
    pier(c, posts, level)
    const node = posts.build()
    const centres: T.Vector3[] = []
    node.traverse((obj) => {
      if (obj instanceof T.InstancedMesh) {
        for (let i = 0; i < obj.count; i++) {
          const m = new T.Matrix4()
          obj.getMatrixAt(i, m)
          if (
            new T.Vector3().setFromMatrixScale(m).y > 0.7 &&
            Math.abs(new T.Vector3().setFromMatrixScale(m).x - 0.204) < 0.00001
          )
            centres.push(new T.Vector3().setFromMatrixPosition(m))
        }
      }
    })
    assert.ok(centres.length > 10)
    assert.equal(centres.length, rows.flatMap((r) => r.pair).length)
    for (const p of rows.flatMap((r) => r.pair))
      assert.ok(centres.some((v) => Math.hypot(p.x - v.x, p.z - v.z) < 0.00001))
    disposeTree(node)
  }
  const parts = Array.from({ length: 210 }, (_, i) => ({
    ...part('straight', 'p' + i),
    ...offset(point(-70, 0, 66), 0, 44 * Math.floor(i / 70), 2 * (i % 70)),
    width: 1.9,
    length: 39,
  }))
  const giant = compile({ ...c.hole, parts })
  assert.equal(pierRows(giant).length, 432)
})
