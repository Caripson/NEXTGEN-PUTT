import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { scenery, type Decoration } from '../src/course/objects'
import { MAX_PARTS } from '../src/course/format'
import { defaultsFor } from '../src/editor/palette'
import { decor } from '../src/render/props'
import { disposeTree } from '../src/render/art'
import { windAt } from '../src/simulation/world'
import { defaults } from '../src/course/model'

const build = (name: Decoration, count: number, high = true) =>
  decor(
    Array.from({ length: count }, (_, i) => ({
      ...defaultsFor(name),
      x: i % 16,
      z: -Math.floor(i / 16),
      id: 'cost' + i,
      speed: i * 6,
      phase: i * 3,
    })),
    high,
    new T.Texture(),
  )

function inspect(root: T.Group) {
  let triangles = 0,
    draws = 0
  root.traverse((obj) => {
    if (obj instanceof T.Mesh) {
      const geo = obj.geometry
      const instances = obj instanceof T.InstancedMesh ? obj.count : 1
      draws++
      triangles += ((geo.index?.count ?? geo.attributes.position.count) / 3) * instances
      geo.computeBoundingBox()
      assert.ok(Number.isFinite(geo.boundingBox!.max.length()))
      if (obj instanceof T.InstancedMesh) {
        assert.ok(obj.instanceMatrix.array.every(Number.isFinite))
      }
    }
  })
  assert.ok(triangles >= 2 && draws > 0)
  return { draws, triangles }
}

test('Every registered scenery model creates a finite nonempty mesh at both detail levels', () => {
  for (const id of scenery) {
    for (const high of [false, true]) {
      const { group } = build(id, 1, high)
      inspect(group)
      disposeTree(group)
    }
  }
})

test('Up to 240 mills or lamps share geometry and material batches. Rotation is independent and rewindable', () => {
  for (const id of ['lantern', 'windmill'] as const) {
    const { group, update } = build(id, MAX_PARTS)
    const advance = (seconds: number) =>
      update({
        tick: Math.round(seconds * 120),
        daylight: 0.35,
        seconds,
        wind: windAt(defaults(), 1, 0),
        reduced: false,
        detail: 'high',
      })
    advance(0)
    const { draws, triangles } = inspect(group)
    assert.ok(draws <= 8, id)
    assert.ok(triangles < 400000, id)
    if (id === 'windmill') {
      let rotor: T.InstancedMesh | undefined
      group.traverse((o) => {
        if (o instanceof T.InstancedMesh && o.instanceMatrix.usage === T.DynamicDrawUsage && !rotor)
          rotor = o
      })
      assert.ok(rotor)
      const before = rotor.instanceMatrix.array.slice()
      advance(3)
      assert.deepEqual(rotor.instanceMatrix.array.slice(0, 16), before.slice(0, 16))
      assert.notDeepEqual(rotor.instanceMatrix.array.slice(16, 32), before.slice(16, 32))
      advance(0)
      assert.deepEqual(rotor.instanceMatrix.array, before)
    }
    disposeTree(group)
  }
})
