import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { compile, DECK, WATER } from '../src/course/geometry'
import { part } from '../src/course/model'
import { escarpment } from '../src/render/escarpment'
import { lane, original } from './helpers'

test('Volcanic cliff follows the outside of real faces rather than internal triangulation seams', () => {
  const c = lane({ width: 4, y: 3, length: 10 })
  for (const detail of ['low', 'medium', 'high'] as const) {
    const coast = escarpment(c, detail)
    assert.ok(coast instanceof T.Mesh)
    const p = coast.geometry.getAttribute('position')
    let top = 0,
      base = 0
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i)
      assert.ok(y < 3 - DECK)
      if (y > 3 - DECK - 0.015) {
        top++
        assert.ok(Math.abs(x) > 1.9 || Math.abs(z + 4) > 4.9)
      }
      if (y < WATER) base++
    }
    assert.ok(top > 19 && base >= top)
    assert.ok((coast.geometry.index?.count ?? 0) > 100)
    assert.ok(coast.geometry.getAttribute('normal').array.every(Number.isFinite))
  }
})

test('Bridge is open. An upper crossing cannot wall off the lower playing surface', () => {
  const c = lane({ kind: 'bridge', width: 4, y: 3, length: 10 })
  assert.ok(escarpment(c, 'high') instanceof T.Group)
  const crossed = lane({ width: 4, y: 3, length: 10 }, [
    { ...part('straight', 'under', -8, -4, 0, 90), width: 2, length: 16 },
  ])
  const coast = escarpment(crossed, 'high')
  assert.ok(coast instanceof T.Mesh)
  const p = coast.geometry.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(p.getX(i)) > 4 || Math.abs(p.getZ(i) + 4) > 0.898) continue
    assert.ok(p.getY(i) < 0)
  }
  const short = lane({ length: 10, y: 2, width: 4 }, [
    { ...part('straight', 'next', 0, -9, 2), width: 4, length: 12 },
  ])
  const joined = escarpment(short, 'high')
  assert.ok(joined instanceof T.Mesh)
  const verts = joined.geometry.getAttribute('position')
  for (let i = 0; i < verts.count; i++)
    assert.ok(Math.abs(verts.getZ(i) + 9) > 0.18 || Math.abs(verts.getX(i)) > 1.74)
})

test('The rounded Madeira cup end has its own rock wall at all detail levels', () => {
  const c = compile(original('madeira'))
  for (const detail of ['low', 'medium', 'high'] as const) {
    const coast = escarpment(c, detail)
    assert.ok(coast instanceof T.Mesh)
    const p = coast.geometry.getAttribute('position')
    assert.ok(p.count < 41000)
    let lava = 0
    for (let i = 0; i < p.count; i++)
      if (p.getY(i) > 4.32 && p.getX(i) > c.cup.x + 0.72 && p.getZ(i) > c.cup.z) lava++
    assert.ok(lava > 1)
  }
})
