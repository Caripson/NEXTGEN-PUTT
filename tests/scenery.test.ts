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

import { SceneryCut } from '../src/render/clearance'
import { Rig } from '../src/render/camera'
import { v3 } from '../src/render/art'
import { compile, R } from '../src/course/geometry'
import { launch, startBall, step } from '../src/simulation/physics'
import { shotSeed } from '../src/simulation/world'
import { original } from './helpers'
import fixture from './fixtures/tour.json'

test('Look through the boathouse during the bank shot while keeping its shadow and reflection', () => {
  const hole = original('stockholm')
  const c = compile(hole)
  const { group } = decor(
    hole.parts.filter((p) => p.kind === 'decor'),
    true,
    new T.Texture(),
  )
  group.updateMatrixWorld(true)
  const cut = new SceneryCut(group, hole.parts)
  const route = fixture.routes.find((r) => r.route === 'brass bank')!
  const sim = launch(c, startBall(c), route.shots[0], shotSeed(fixture.seed, route.index, 0))
  const rig = new Rig()
  const ray = new T.Raycaster()
  let blocked = 0
  while (sim.outcome === 'moving') {
    const ball = sim.ball
    rig.update(
      c,
      {
        yaw: route.shots[0].yaw,
        focus: ball,
        mode: 'shot',
        locked: false,
        zoom: 1,
        pitch: 0,
        reduced: false,
        seconds: sim.tick / 120,
      },
      1 / 60,
      1280,
      720,
    )
    const eye = rig.camera.position
    const aim = v3(ball).sub(eye)
    ray.near = rig.camera.near
    ray.far = aim.length() - R
    ray.set(eye, aim.normalize())
    const hits = ray.intersectObject(group, true)
    cut.follow(eye, ball)
    for (const hit of hits) {
      const m = (hit.object as T.Mesh<T.BufferGeometry, T.Material>).material
      assert.equal(m.clippingPlanes?.[0], cut.plane)
      assert.equal(m.clipShadows, false)
      assert.ok(cut.plane.distanceToPoint(hit.point) < 0)
    }
    if (hits.length) blocked++
    cut.off()
    for (const hit of hits) assert.ok(cut.plane.distanceToPoint(hit.point) > 0)
    for (let i = 0; i < 2 && sim.outcome === 'moving'; i++) step(c, sim)
  }
  assert.ok(blocked > 0, 'test should cross the actual boathouse geometry')
  assert.equal(sim.outcome, 'sunk')
  disposeTree(group)
})
test('A pyramid covering the tee is cut beyond its full footprint from either side', () => {
  const p = { ...defaultsFor('pyramid'), z: 2.1 }
  const { group } = decor([p], true, new T.Texture())
  const cut = new SceneryCut(group, [p])
  const corners = new T.Box3().setFromObject(group)
  for (const x of [-0.7, 0, 0.7]) {
    cut.follow({ x, y: 1, z: 1.93 }, { x: 0, y: R, z: 0 })
    for (const q of [corners.min, corners.max, new T.Vector3(corners.max.x, 0, corners.min.z)])
      assert.ok(cut.plane.distanceToPoint(q) < 0)
  }
  cut.off()
  assert.ok(cut.plane.distanceToPoint(corners.max) > 0)
  disposeTree(group)
})
