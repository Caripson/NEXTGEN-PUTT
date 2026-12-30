import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { compile, floorAt, patchAt, planeY, type Course } from '../src/course/geometry'
import { distance, originalIds } from '../src/course/model'
import { covered } from '../src/render/particles/cover'
import { petalLandings } from '../src/render/particles/landings'
import type { SceneTime } from '../src/render/types'
import { petalField } from '../src/simulation/petals'
import { HZ, windAt } from '../src/simulation/world'
import { original } from './helpers'

function frame(c: Course, tick: number): SceneTime {
  return {
    seconds: tick / HZ,
    tick,
    wind: windAt(c.hole.conditions, 7, tick),
    detail: 'high',
    daylight: 0.8,
    reduced: false,
  }
}

test('Windblown leaves, seed heads, coastal fragments and petals land above the actual lane', () => {
  const matrix = new T.Matrix4(),
    centre = new T.Vector3(),
    vertex = new T.Vector3()
  const habitats = []
  for (const id of originalIds) {
    const c = compile(original(id))
    const root = new T.Group()
    const update = petalLandings(root, c)
    if (!update) continue
    habitats.push(c.hole.conditions.place)
    const mesh = root.children[0] as T.InstancedMesh
    const shadow = mesh.children[0] as T.InstancedMesh
    const positions = mesh.geometry.getAttribute('position')
    const time = frame(c, 200)
    update(time)
    assert.ok(mesh.count > shadow.count && shadow.count > 0, id)
    const initial = mesh.instanceMatrix.array.slice(0, mesh.count * 16)
    // Include the bridge at Bamboo Split and the two slopes at Heather Loop.
    for (let tick = 0; tick < HZ * 16; tick += 12) {
      update(frame(c, tick))
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix)
        const { x, y, z } = centre.setFromMatrixPosition(matrix)
        const f = floorAt(c, x, z)
        if (!f) continue
        const clearance = y - planeY(f, x, z)
        assert.ok(clearance > 0, id)
        // A seed can still clip the ground with its tip while banking.
        if (clearance > 0.005 && clearance < 0.08) {
          for (let j = 0; j < positions.count; j++) {
            const q = vertex.fromBufferAttribute(positions, j).applyMatrix4(matrix)
            const deck = floorAt(c, q.x, q.z)
            if (deck) assert.ok(q.y > planeY(deck, q.x, q.z), id)
          }
        }
      }
    }
    for (const detail of ['low', 'medium', 'high'] as const) {
      update({ ...time, detail })
      assert.deepEqual(mesh.instanceMatrix.array.slice(0, mesh.count * 16), initial, id)
    }
    update({ ...time, reduced: true })
    assert.equal(mesh.count, shadow.count)
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix)
      const { x, y, z } = centre.setFromMatrixPosition(matrix)
      assert.ok(distance(centre, c.tee) >= 0.72 && distance(centre, c.cup) >= 0.48, id)
      assert.ok(!covered(c, x, y, z) && !patchAt(c, x, y, z), id)
      for (let j = 0; j < positions.count; j++) {
        const q = vertex.fromBufferAttribute(positions, j).applyMatrix4(matrix)
        const f = floorAt(c, q.x, q.z)!
        const gap = q.y - planeY(f, q.x, q.z)
        assert.ok(gap > 0.001 && gap < 0.012, id)
      }
    }
    if (id !== 'kyoto') {
      const still = mesh.instanceMatrix.array.slice(0, mesh.count * 16)
      update({ ...frame(c, 854), reduced: true })
      assert.deepEqual(mesh.instanceMatrix.array.slice(0, mesh.count * 16), still, id)
      for (const opts of [{ plan: true }, { survey: true }, { particlesOff: true }]) {
        update({ ...time, ...opts })
        assert.equal(mesh.visible, false, id)
      }
    }
  }
  assert.deepEqual(habitats, [
    'tylosand',
    'stockholm',
    'kinderdijk',
    'madeira',
    'kyoto',
    'krabi',
    'bled',
    'highlands',
    'rio',
  ])
})

test('Legacy and Studio petals can settle without changing the drag field. Weather overrides still win', () => {
  for (const id of ['kyoto', 'stockholm', 'krabi'] as const) {
    const hole = original(id)
    delete hole.conditions.petalDrag
    if (id !== 'kyoto') hole.conditions = { ...hole.conditions, weather: 'petals', vegetation: 0 }
    const c = compile(hole)
    const root = new T.Group()
    petalLandings(root, c)!(frame(c, 320))
    assert.equal(root.children.length, 1)
    assert.equal(petalField(c).petals.length, 0)
    for (const weather of ['clear', 'rain', 'spray'] as const) {
      const wet = compile({ ...hole, conditions: { ...hole.conditions, vegetation: 1, weather } })
      assert.equal(petalLandings(new T.Group(), wet), undefined)
    }
  }
})
