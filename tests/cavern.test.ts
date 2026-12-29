import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { compile, WATER } from '../src/course/geometry'
import { plunge, cutPool, lip, runout } from '../src/course/plunge'
import { dryGround } from '../src/course/shore'
import { part, distance, point, seeded } from '../src/course/model'
import { cascades } from '../src/render/cenote'
import { sceneryBounds } from '../src/render/clearance'
import { Art, disposeTree } from '../src/render/art'
import { quartz } from '../src/render/objects/crystal'
import { decor } from '../src/render/props'
import { lane, original } from './helpers'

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
            const edge = o.geometry.getAttribute('jet')
            assert.equal(edge.count, flow.count)
            assert.ok(edge.array.every(Number.isFinite))
            const series = new Set<number>()
            for (let j = 0; j < flow.count; j++) if (flow.getW(j) > 0) series.add(edge.getY(j))
            assert(series.size > 6)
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

test('The fall starts at its own lip and meets the pool at every scale and rotation, including high authored anchor points', () => {
  for (const id of ['jade-hollow', 'cenote-dive'] as const) {
    const c = compile(original(id))
    for (const p of c.hole.parts.filter((q) => q.decor === 'waterfall')) {
      const { center, h, level, drop, duration } = plunge(p, c)
      assert.equal(level, WATER)
      assert(Math.abs(drop - (9.81 * duration * duration) / 2) < 1e-8)
      assert(Math.abs(p.y + h * lip - drop - level) < 1e-8)
      assert(Math.abs(distance(center, p) - runout * h) < 1e-7)
      assert(cutPool(c, center.x, center.z, p.y + 0.5) < WATER)
      assert.equal(cutPool(c, p.x + h, p.z, 1), 1)
      assert(!dryGround(c, center.x, center.z))
    }
  }
  for (const mirror of [true, false])
    for (const scale of [0.56, 2, 7]) {
      const p = {
        ...part('decor', 'waterfall', 12, -3, -0.17, scale * 185),
        decor: 'waterfall' as const,
        mirror,
        height: scale,
        mount: 'auto' as const,
      }
      const course = lane({}, [p])
      const { center } = plunge(p, course)
      const { group } = decor([p], true, undefined, course)
      const mesh: T.Mesh[] = []
      group.traverse((o) => {
        if (o instanceof T.Mesh && o.material.userData.finish === 'cascade') mesh.push(o)
      })
      const geo = mesh[0].geometry
      const flow = geo.getAttribute('flow'),
        pos = geo.getAttribute('position')
      let close = Infinity,
        ends = 0
      for (let j = 0; j < flow.count; j++) {
        if (flow.getW(j) < 0) {
          close = Math.min(close, Math.hypot(pos.getX(j) - center.x, pos.getZ(j) - center.z))
        } else if (flow.getZ(j) === 1) {
          assert(pos.getY(j) <= center.y)
          ends++
        }
      }
      assert(close < 0.055 * scale)
      assert(ends >= 16)
      disposeTree(group)
    }
})
