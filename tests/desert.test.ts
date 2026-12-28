import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { compile, DECK, WATER } from '../src/course/geometry'
import { point, part, seeded } from '../src/course/model'
import { objects } from '../src/course/objects'
import { disposeTree } from '../src/render/art'
import { caravan } from '../src/render/caravan'
import { redDesert } from '../src/render/desert'
import { archRings } from '../src/render/objects/arch'
import { gait, period, pace } from '../src/render/objects/camel'
import { lane, original } from './helpers'

test('Dunes leave low decks exposed. Foot contact interpolates the actual terrain triangles', () => {
  for (const detail of ['low', 'medium', 'high'] as const) {
    for (const c of [
      compile(original('wadi')),
      lane({ y: WATER + 0.02 }),
      lane({ y: WATER + 0.02 }, [{ ...part('water', 'pond', 0, -2), length: 1, width: 1 }]),
    ]) {
      const { land, y } = redDesert(c, detail)
      for (const f of c.faces) for (const p of [f.a, f.b, f.c]) assert.ok(y(p.x, p.z) < p.y - DECK)
      const g = land.geometry
      const v = g.getAttribute('position')
      const a = g.index!
      for (let k = 0; k < a.count; k += 39) {
        const sample = new T.Vector3()
        for (const [j, b] of [0.19, 0.27, 0.54].entries())
          sample.addScaledVector(new T.Vector3().fromBufferAttribute(v, a.getX(k + j)), b)
        assert.ok(Math.abs(sample.y - y(sample.x, sample.z)) < 1e-6)
      }
      disposeTree(land)
    }
  }
})

test('Caravan feet stay planted on the stance interval and scene time rewinds the full pose', () => {
  for (const s of [-1, 1])
    for (const front of [true, false]) {
      let count = 0
      for (let i = 0; i < 500; i++) {
        const u = i / 500
        const a = gait(u, front, s)
        const b = gait(u + 1 / 500, front, s)
        if (a.lift || b.lift) continue
        assert.ok(Math.abs(((a.x - b.x) * 500) / period - pace) < 1e-9)
        count++
      }
      assert.ok(count >= 300)
    }
  const { y, land } = redDesert(compile(original('wadi')), 'low')
  const { group, update } = caravan(0, -22, y, true)
  const pose = (t: number) => {
    update(t)
    return group.children.map((m) => {
      assert.ok(m instanceof T.Mesh)
      const a =
        m instanceof T.InstancedMesh
          ? m.instanceMatrix.array
          : m.geometry.getAttribute('position').array
      assert.ok(Array.from(a).every(Number.isFinite))
      return a.slice()
    })
  }
  assert.equal(group.children.length, 3)
  const a = pose(7.532)
  const b = pose(8.13)
  a.forEach((v, i) => assert.notDeepEqual(v, b[i]))
  pose(184.1)
  assert.deepEqual(pose(7.532), a)
  disposeTree(land)
  disposeTree(group)
})

test('Sandstone crowns leave an opening between two feet inside the Studio placement radius', () => {
  for (const detail of ['low', 'medium', 'high'] as const) {
    for (let i = 0; i < 8; i++) {
      let left = 0,
        right = 0,
        cap = 0,
        n = 0
      const { count, sides } = archRings(point, seeded(i), '#cf8873', detail, (p, c) => {
        assert.ok(Math.hypot(p.x, p.z) <= objects.stoneArch.radius)
        assert.ok(Number.isFinite(c.r + c.g + c.b))
        if (p.y < 0) {
          if (p.x < 0) left++
          else right++
        }
        if (Math.abs(p.x) < 0.38) {
          assert.ok(p.y > 0.56)
          cap++
        }
        n++
      })
      assert.ok(left > 5 && right > 5 && cap > 5)
      assert.equal(n, sides * (count + 1))
    }
  }
})
