import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { scenery, type Decoration } from '../src/course/objects'
import { MAX_PARTS } from '../src/course/format'
import { defaultsFor } from '../src/editor/palette'
import { decor, tidalPalm } from '../src/render/props'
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
  for (const id of ['lantern', 'gardenLight', 'bamboo', 'windmill'] as const) {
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

import { longtails } from '../src/render/krabi'
import { SceneryCut } from '../src/render/clearance'
import { Rig } from '../src/render/camera'
import { v3 } from '../src/render/art'
import { compile, R, WATER } from '../src/course/geometry'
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

test('The tidal palm respects explicit foundations, including a request for no island', () => {
  const p = { ...defaultsFor('palm'), y: WATER + 0.09 }
  for (const mount of [undefined, 'auto'] as const) assert.ok(tidalPalm({ ...p, mount }))
  for (const mount of ['none', 'pier', 'plinth', 'sand'] as const)
    assert.equal(tidalPalm({ ...p, mount }), false)
  assert.equal(tidalPalm({ ...p, y: 0 }), false)
})

test('Krabi boats run continuously on separate paths. Rewinding restores hull attitude and the sea-level wake', () => {
  const boats = longtails(-30, true)
  const pose = (boat: (typeof boats)[number]) => {
    boat.group.updateMatrixWorld(true)
    return [
      boat.vessel.matrixWorld.elements.slice(),
      boat.vessel.children[0].matrixWorld.elements.slice(),
      Array.from(boat.wake.geometry.attributes.position.array),
    ]
  }
  const start = boats.map(pose)
  const prev = boats.map((b) => b.vessel.position.clone())
  for (let n = 1; n <= 2000; n++) {
    boats.forEach((boat, i) => {
      boat.update(n / 10)
      assert.ok(boat.vessel.position.distanceTo(prev[i]) < 0.131)
      prev[i].copy(boat.vessel.position)
      assert.ok(boat.vessel.position.z < -24)
      if (n % 35 === 0) {
        const pos = boat.wake.geometry.attributes.position
        for (let j = 0; j < pos.count; j++) {
          assert.ok(Math.abs(pos.getY(j) - WATER - 0.014) < 0.00001)
          assert.ok(Number.isFinite(pos.getX(j) + pos.getZ(j)))
        }
      }
    })
    assert.ok(
      boats[0].vessel.position.distanceTo(boats[1].vessel.position) > 3.5,
      'lane separation at ' + n / 10,
    )
  }
  assert.notDeepEqual(boats.map(pose), start)
  for (const boat of boats) boat.update(0)
  assert.deepEqual(boats.map(pose), start)
  for (const boat of boats) disposeTree(boat.group)
})

test('The fire volume, glow and sparks share one timeline and release the volume texture on removal', () => {
  const { group, update } = build('fire', 4)
  let field: T.ShaderMaterial | undefined
  let ash: T.Points | undefined
  group.traverse((o) => {
    if (o instanceof T.InstancedMesh && o.material instanceof T.ShaderMaterial) field = o.material
    if (o instanceof T.Points) ash = o
  })
  assert(field && ash)
  const noise = field.uniforms.field.value
  assert(noise instanceof T.Data3DTexture)
  assert.equal(noise.image.data?.length, 32 ** 3 * 2)
  let disposed = 0
  noise.addEventListener('dispose', () => disposed++)
  const wind = windAt(defaults(), 22, 270)
  function show(seconds: number, reduced = false) {
    update({ tick: Math.round(seconds * 120), daylight: 0.43, seconds, wind, reduced, detail: 'high' })
  }
  show(2)
  assert.equal(field.uniforms.time.value, 2)
  assert(ash.visible)
  show(4, true)
  assert.equal(field.uniforms.time.value, 0)
  assert.equal(ash.visible, false)
  show(2)
  assert.equal(field.uniforms.time.value, 2)
  assert.equal(field.uniforms.wind.value.x, wind.x)
  disposeTree(group)
  assert.equal(disposed, 1)
  const crowded = build('fire', MAX_PARTS)
  assert(inspect(crowded.group).draws <= 6)
  disposeTree(crowded.group)
})

import { Foliage } from '../src/render/foliage'
import { seeded } from '../src/course/model'

test('Coconut ribs stay rooted as individual high-quality blades lift in the wind, in one batch', () => {
  let previous = 0
  for (const detail of ['low', 'medium', 'high'] as const) {
    const leaves = new Foliage('frond', detail)
    const random = seeded(281)
    for (let i = 0; i < 4; i++)
      leaves.coconut({ x: i * 3, y: 3, z: -2 }, 3, 39 * i, random, detail !== 'low')
    const mesh = leaves.build()
    assert.ok(mesh instanceof T.Mesh)
    const {
      index,
      attributes: { flex, uv, position, normal },
    } = mesh.geometry as T.BufferGeometry
    assert.ok(index && index.count > previous)
    assert.ok(index!.count < 4 * 20000)
    previous = index!.count
    for (const att of [position, normal, uv, flex]) assert.ok(att.array.every(Number.isFinite))
    assert.ok(index!.array.every((i) => i < position.count))
    let fixed = 0,
      moving = 0
    for (let j = 0; j < position.count; j++) {
      if (uv.getY(j) === 0) {
        assert.equal(flex.getY(j), 0)
        fixed++
      }
      if (flex.getY(j) > 0.03) moving++
    }
    assert.ok(moving > fixed && fixed >= 4 * 14 * 2)
    assert.equal(mesh.castShadow, detail !== 'low')
    disposeTree(mesh)
  }
})

import { Meadow } from '../src/render/reeds'
test('Dune grass and bulrushes use fixed roots, flexing tips and at most two instance batches', () => {
  for (const species of ['marram', 'rush'] as const) {
    let last = 0
    for (const detail of ['low', 'medium', 'high'] as const) {
      const nursery = new Meadow(species, detail)
      for (let i = 0; i < 240; i++) nursery.add({ x: i * 0.23, y: -0.54, z: -2 }, 0.74 + i / 480)
      const root = nursery.build()
      const { draws, triangles } = inspect(root)
      assert.ok(draws <= 2 && triangles < 120000 && triangles > last)
      last = triangles
      let sprouts = 0
      for (const m of root.children) {
        assert.ok(m instanceof T.InstancedMesh)
        sprouts += m.count
        const { blade, position, color } = m.geometry.attributes
        assert.ok(blade.count === position.count && position.count === color.count)
        let anchored = 0,
          moving = 0
        for (let j = 0; j < position.count; j++) {
          if (blade.getX(j) === 0) anchored++
          if (blade.getX(j) > 0.71) moving++
        }
        assert.ok(anchored >= 20 && moving >= 1)
        assert.ok(m.geometry.index?.array.every((i: number) => i < position.count))
      }
      assert.equal(sprouts, 240)
      disposeTree(root)
    }
  }
})

import { kinderdijk } from '../src/render/kinderdijk'

test('Polder rows use shared moving bulbs rooted in the field and obey the vegetation dial', () => {
  let populated = 0
  for (const density of [0, 1, 2]) {
    const h = original('kinderdijk')
    h.conditions.vegetation = density
    const { group } = kinderdijk(compile(h), 'high')
    let petals = 0,
      batches = 0
    group.traverse((o) => {
      if (!(o instanceof T.InstancedMesh) || !o.material.userData.meadow) return
      const blade = o.geometry.getAttribute('blade'),
        v = o.geometry.getAttribute('position')
      if (v.count > 160) return
      assert.equal(blade.count, v.count)
      for (let i = 0; i < blade.count; i++) {
        if (v.getY(i) === 0) assert.equal(blade.getX(i), 0)
        else assert.ok(blade.getX(i) > 0)
      }
      batches++
      petals += o.count
    })
    if (!density) assert.equal(petals, 0)
    else {
      assert.ok(petals > populated)
      assert.ok(batches <= 8 && batches > 0)
      populated = petals
    }
    const { triangles } = inspect(group)
    assert.ok(triangles < 580000, 'kinderdijk ' + triangles)
    disposeTree(group)
  }
})

test('Upright gondolas orbit an arbitrarily turned wheel and the entire scene rewinds', () => {
  const { group, update } = decor(
    [
      { ...defaultsFor('wheel'), id: 'north', x: 3, z: -2, height: 6, phase: 0, speed: 30, yaw: 67 },
      { ...defaultsFor('wheel'), id: 'other', speed: 0, phase: 17 },
    ],
    true,
    new T.Texture(),
  )
  const ring = group.getObjectByName('Observation rim')
  const cars = group.getObjectByName('Level cabins')
  assert.ok(cars instanceof T.InstancedMesh && ring instanceof T.InstancedMesh)
  const pose = (seconds: number, reduced = false) => {
    update({
      tick: Math.round(seconds * 120),
      daylight: 0.25,
      seconds,
      wind: windAt(defaults(), 1, 0),
      reduced,
      detail: 'high',
    })
    return { ring: ring.instanceMatrix.array.slice(), cars: cars.instanceMatrix.array.slice() }
  }
  const start = pose(0)
  const after = pose(3)
  assert.notDeepEqual(start.ring.slice(0, 16), after.ring.slice(0, 16))
  assert.deepEqual(start.ring.slice(16), after.ring.slice(16))
  // Three seconds at 30 degrees/s move the first cabin from east to top.
  assert.deepEqual(start.cars.slice(0, 12), after.cars.slice(0, 12))
  assert.ok(Math.abs(after.cars[12] - 3) < 1e-5 && Math.abs(after.cars[14] + 2) < 1e-5)
  assert.ok(Math.abs(after.cars[13] - start.cars[13] - 6 * 0.433) < 1e-5)
  assert.deepEqual(start, pose(15, true))
  assert.deepEqual(after, pose(3))
  disposeTree(group)
})
test('240 wheels or light trees keep fixed draw counts', () => {
  for (const name of ['wheel', 'lightTree'] as const) {
    const { group } = build(name, MAX_PARTS)
    const { draws, triangles } = inspect(group)
    assert.ok(draws <= 9 && triangles < 410000, name + ' ' + draws + ' ' + triangles)
    disposeTree(group)
  }
})

import { archipelago } from '../src/render/objects/steamer'
import { Skerries } from '../src/render/skerries'
import { point } from '../src/course/model'

test('Stockholm steamer follows a closed course. Its flag, hull and wake rewind with the wind', () => {
  const boat = archipelago(62, -45, true)
  const weather = { ...defaults(), wind: 3, bearing: 192, gust: 0.29 }
  const stamp = () => {
    boat.group.updateMatrixWorld(true)
    return [
      boat.vessel.children[0].matrixWorld.elements.slice(),
      boat.vessel.matrixWorld.elements.slice(),
      Array.from(boat.flag.geometry.attributes.position.array),
      Array.from(boat.wake.geometry.attributes.position.array),
    ]
  }
  const start = windAt(weather, 837, 0)
  boat.update(0, start)
  const before = stamp()
  const prev = boat.vessel.position.clone()
  let turns = 0
  for (let i = 1; i <= 1800; i++) {
    boat.update(i / 10, windAt(weather, 837, i * 12))
    const { position: p } = boat.vessel
    assert.ok(p.distanceTo(prev) < 0.121)
    if ((p.x - 62) * (prev.x - 62) < 0) turns++
    assert.ok(p.z < -58.8 && p.z > -77.3)
    const wake = boat.wake.geometry.getAttribute('position')
    assert.ok(Math.abs(wake.getY(i % wake.count) - WATER - 0.014) < 0.00001)
    prev.copy(p)
  }
  assert.equal(turns, 3)
  const later = stamp()
  boat.update(180, { ...start, x: 0, z: -5 })
  const changed = stamp()
  for (let i = 0; i < changed.length; i++) {
    assert.notDeepEqual(later[i], before[i])
    if (i === 2) assert.notDeepEqual(changed[i], later[i])
    else assert.deepEqual(changed[i], later[i])
  }
  boat.update(0, start)
  assert.deepEqual(stamp(), before)
  disposeTree(boat.group)
})
test('Trees on a skerry sit on its actual mesh and the perimeter drops below the water', () => {
  for (const detail of ['low', 'medium', 'high'] as const) {
    const terrain = new Skerries(detail)
    const sources = [1.957, 5.41, 16.98].map((r, i) =>
      terrain.add(point(-r, WATER, 3), r, i === 1, 901 + i),
    )
    const mesh = terrain.build()
    const pos = mesh.geometry.attributes.position
    const points = new Set<string>()
    const key = (x: number, y: number, z: number) => [x, y, z].map(Math.fround).join('/')
    for (let i = 0; i < pos.count; i++) points.add(key(pos.getX(i), pos.getY(i), pos.getZ(i)))
    for (const root of sources) {
      for (let deg = -360; deg < 360; deg += 3) {
        const { x, y, z } = root(deg, 0.763)
        assert(points.has(key(x, y, z)))
        assert.ok(root(deg, 1).y < WATER)
      }
    }
    disposeTree(mesh)
  }
})
test('A harbour of 240 steamers or boathouses stays batched', () => {
  for (const tool of ['steamer', 'redHouse'] as const) {
    const { group } = build(tool, MAX_PARTS)
    const { triangles, draws } = inspect(group)
    assert.ok(triangles < 410000 && draws < 16, tool + ' ' + triangles + ' ' + draws)
    disposeTree(group)
  }
})

test('The oasis can display a full Studio collection of carved guardians or obelisks', () => {
  for (const id of ['sphinx', 'obelisk', 'pyramid'] as const) {
    const { group } = build(id, MAX_PARTS)
    const { triangles, draws } = inspect(group)
    assert.ok(triangles < 410000 && draws < 8, id + ' ' + triangles + ' ' + draws)
    disposeTree(group)
  }
})

import { promontory } from '../src/render/bens'
import { massif } from '../src/render/massif'

test('Highland headlands close at sea and anchor every planted root to its rendered triangle', () => {
  const base = point(-14.63, -1.27, 29.3)
  for (const detail of [true, false]) {
    const { mesh, top } = promontory(base, 8.719, 5.763, detail)
    const probe = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0))
    for (let i = 0; i < 56; i++) {
      const q = top(i * 2.39, (i % 7) * 0.116 + 0.044)
      probe.ray.origin.set(q.x, 12, q.z)
      const hits = probe.intersectObject(mesh)
      assert.ok(hits.some(({ point: p }) => Math.abs(p.y - q.y - 0.021) < 0.00001))
      assert.ok(top(i * 2.39, 1).y < -0.91)
    }
    const bounds = { minX: -8, maxX: 5, minZ: -15, maxZ: 4 }
    for (const ridge of [
      massif(bounds, detail, 'highlands', true),
      massif(bounds, detail, 'highlands', false),
    ]) {
      const coords = ridge.geometry.attributes.position
      for (let j = 0; j < coords.count; j++) {
        const x = coords.getX(j),
          z = coords.getZ(j)
        assert.ok(x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ)
        if (j % (detail ? 473 : 269) === 0) {
          const first = new T.Vector3().fromBufferAttribute(coords, j)
          const last = new T.Vector3().fromBufferAttribute(coords, j + (detail ? 472 : 268))
          assert.ok(first.distanceTo(last) < 0.0001)
        }
      }
      disposeTree(ridge)
    }
    disposeTree(mesh)
  }
})
test('Studio flags share one cloth, keep their mast pinned and rewind with wind and clock', () => {
  const { group, update } = build('castle', MAX_PARTS)
  const { draws, triangles } = inspect(group)
  assert.ok(draws <= 20 && triangles < 455000, draws + ' draws and ' + triangles + ' triangles')
  const flags: T.Mesh[] = []
  group.traverse((o) => {
    if (o instanceof T.Mesh && o.material.userData.finish === 'cloth' && !o.frustumCulled) flags.push(o)
  })
  assert.equal(flags.length, 1)
  const geo = flags[0].geometry
  const pose = (seconds: number, bearing: number, reduced = false) => {
    update({
      seconds,
      wind: windAt({ ...defaults(), wind: 3, bearing, gust: 0 }, 12, 0),
      tick: seconds * 120,
      detail: 'high',
      daylight: 0.4,
      reduced,
    })
    return geo.attributes.position.array.slice()
  }
  const first = pose(1, 90),
    later = pose(3, 90)
  assert.notDeepEqual(first, later)
  assert.deepEqual(first.slice(0, 3), later.slice(0, 3))
  assert.deepEqual(first, pose(1, 90))
  assert.notDeepEqual(first, pose(1, -90))
  assert.deepEqual(pose(1, 90, true), pose(3, 90, true))
  disposeTree(group)
})

import { gulls } from '../src/render/gulls'

test('Seabirds bank along the path and both moving wings remain attached in a rewind', () => {
  const { flock, update } = gulls(point(-15, 4, 0), 12.71, 5.384, 6)
  const batches = flock.children as T.InstancedMesh[]
  const pose = (seconds: number, reduced = false) => {
    update({
      seconds,
      wind: windAt(defaults(), 51, seconds * 120),
      tick: seconds * 120,
      detail: 'high',
      daylight: 0.4,
      reduced,
    })
    return batches.map((m) => m.instanceMatrix.array.slice())
  }
  const first = pose(0)
  assert.notDeepEqual(first, pose(3))
  assert.deepEqual(first, pose(0))
  assert.deepEqual(pose(9, true), pose(3, true))
  assert.equal(flock.visible, false)
  for (let i = 0; i < 38; i++) {
    pose(i * 0.59)
    assert.equal(flock.visible, true)
    for (let n = 0; n < 6; n++) {
      const [torso, r, l, wr, wl] = batches.map((m) => {
        const mat = new T.Matrix4()
        m.getMatrixAt(n, mat)
        assert.ok(Math.abs(mat.determinant() - 1) < 0.00001)
        return mat
      })
      for (const [shoulder, hand, s] of [
        [r, wr, 1],
        [l, wl, -1],
      ] as const) {
        const joint = (p: T.Vector3, parent: T.Matrix4, child: T.Matrix4) =>
          assert.ok(
            p.applyMatrix4(parent).distanceTo(new T.Vector3().setFromMatrixPosition(child)) < 0.00001,
          )
        joint(new T.Vector3(0.038 * s, 0.027, -0.007), torso, shoulder)
        joint(new T.Vector3(0.255 * s, 0, 0), shoulder, hand)
      }
    }
  }
  disposeTree(flock)
})

test('Every coastal gull keeps flying through turns, trims its wings and clears its neighbours', () => {
  const matrix = new T.Matrix4(),
    position = new T.Vector3(),
    heading = new T.Vector3(),
    tangent = new T.Vector3()
  const wind = windAt(defaults(), 51, 0)
  for (const [rx, rz, count] of [
    [12.71, 5.384, 6],
    [9.998, 3.17, 7],
    [6, 3.12, 5],
    [24.315, 3.12, 5],
    [13.11, 4.92, 7],
  ]) {
    const { flock, update } = gulls(point(), rx, rz, count)
    const [body, wing] = flock.children as T.InstancedMesh[]
    const prev = Array.from({ length: count }, () => new T.Vector3())
    const min = prev.map(() => 1),
      max = prev.map(() => -1)
    for (let frame = 0; frame < 60 * 30; frame++) {
      update({
        seconds: frame / 30,
        tick: frame * 4,
        wind,
        detail: 'high',
        daylight: 0.5,
        reduced: false,
      })
      for (let i = 0; i < count; i++) {
        body.getMatrixAt(i, matrix)
        position.setFromMatrixPosition(matrix)
        if (frame) {
          tangent.subVectors(position, prev[i])
          assert(tangent.length() * 30 > 2)
          assert(tangent.normalize().dot(heading.set(0, 0, -1).transformDirection(matrix)) > 0.99)
        }
        for (let j = 0; j < i; j++) assert(position.distanceTo(prev[j]) > 1.4)
        prev[i].copy(position)
        wing.getMatrixAt(i, matrix)
        min[i] = Math.min(min[i], matrix.elements[1])
        max[i] = Math.max(max[i], matrix.elements[1])
        if (frame % 30 === 29) {
          assert(max[i] - min[i] > 0.06)
          min[i] = 1
          max[i] = -1
        }
      }
    }
    disposeTree(flock)
  }
})

import { sockProfile } from '../src/render/objects/windsock'

test('Windsocks droop in calm conditions and lift in gusts without stretching the fabric', () => {
  for (const n of [10, 20]) {
    for (const speed of [0, 0.53, 2.51, 4.7, 9.88]) {
      for (let i = 0; i < 30; i++) {
        const profile = sockProfile(n, i * 0.347, speed)
        let length = 0
        for (let j = 1; j <= n; j++) {
          const a = profile[j - 1],
            b = profile[j]
          length += Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
        }
        assert.ok(Math.abs(length - 0.437) < 1e-10)
        const tail = profile[n]
        if (speed === 0) assert.ok(tail.y < 0.563 && tail.across < 0.026)
        if (speed >= 4.7) assert.ok(tail.y > 0.81 && tail.x > 0.521)
      }
    }
  }
})

test('All 240 wind indicators use one striped tube, follow the live wind and replay exactly', () => {
  const { group, update } = build('windsock', MAX_PARTS)
  const { draws, triangles } = inspect(group)
  assert.ok(draws <= 6 && triangles < 143000, draws + ' draws and ' + triangles + ' triangles')
  const socks: T.InstancedMesh[] = []
  group.traverse((o) => {
    if (o instanceof T.InstancedMesh && o.material.userData.finish === 'cloth') socks.push(o)
  })
  assert.equal(socks.length, 2)
  assert.equal(socks[0].geometry.attributes.position, socks[1].geometry.attributes.position)
  const pose = (seconds: number, bearing: number, reduced = false, speed = 4.2) => {
    const wind = windAt({ ...defaults(), wind: speed, bearing, gust: 0 }, 7, seconds * 120)
    update({ seconds, wind, detail: 'high', daylight: 0.4, tick: seconds * 120, reduced })
    const axis = new T.Vector3(1, 0, 0).transformDirection(
      new T.Matrix4().fromArray(socks[0].instanceMatrix.array),
    )
    if (speed > 0) assert.ok((axis.x * wind.x + axis.z * wind.z) / speed > 0.99)
    return [socks[0].geometry.attributes.position.array.slice(), socks[0].instanceMatrix.array.slice()]
  }
  for (const bearing of [-90, 0, 90, 173, 212]) {
    const p = pose(1, bearing)
    assert.notDeepEqual(p, pose(3, bearing))
    assert.deepEqual(p, pose(1, bearing))
    assert.deepEqual(pose(9, bearing, true), pose(3, bearing, true))
    assert.deepEqual(pose(3, bearing, false, 0), pose(7, bearing, false, 0))
  }
  disposeTree(group)
})

import { column } from '../src/render/objects/basalt'
import { Art as StoneArt } from '../src/render/art'

test('Basalt pillars close around their feet and chipped crest at both levels of detail', () => {
  const shape = (detailed: boolean) => {
    const art = new StoneArt('basalt')
    column(art, point(1, -0.974, -2), 0.734, 2.77, 0.341, 97621, detailed)
    const group = art.build()
    const { triangles } = inspect(group)
    const g = (group.children[0] as T.Mesh).geometry
    const points = g.getAttribute('position'),
      normals = g.getAttribute('normal')
    const edges = new Map<string, number>(),
      caps: number[] = []
    for (let i = 0; i < points.count; i++) {
      const vertex = (k: number) => new T.Vector3().fromBufferAttribute(points, k)
      const u = vertex(i),
        v = vertex(i % 3 === 2 ? i - 2 : i + 1)
      const n = new T.Vector3().fromBufferAttribute(normals, i)
      assert.ok(Math.abs(n.length() - 1) < 1e-5)
      const key = u.toArray().join(',') + '|' + v.toArray().join(',')
      const rev = v.toArray().join(',') + '|' + u.toArray().join(',')
      assert.ok(!edges.has(key))
      edges.set(key, 1)
      if (edges.has(rev)) {
        edges.delete(key)
        edges.delete(rev)
      }
      if (u.y < -0.9 || u.y > 1.591) caps.push(...u.toArray())
    }
    assert.equal(edges.size, 0)
    disposeTree(group)
    return { caps: [...new Set(caps)].sort((a, b) => a - b), triangles }
  }
  const sparse = shape(false),
    fine = shape(true)
  assert.ok(fine.triangles > sparse.triangles)
  assert.deepEqual(fine.caps, sparse.caps)
  const { group } = build('basalt', MAX_PARTS)
  const budget = inspect(group)
  assert.ok(budget.draws <= 4 && budget.triangles < 216000, JSON.stringify(budget))
  disposeTree(group)
})

test('The heads, pollen, stems and folded leaves in a full garden share one bounded instance batch', () => {
  for (const id of ['flowers', 'wildflowers'] as const) {
    const { group } = build(id, MAX_PARTS)
    const { draws, triangles } = inspect(group)
    assert.ok(triangles < 410000 && draws <= 6, id + ' ' + triangles + ' ' + draws)
    const bed = group.getObjectByName('Flower bed') as T.InstancedMesh
    assert.ok(bed.count >= 6 * MAX_PARTS)
    const { position, color, pigment, floret, bloom } = bed.geometry.attributes
    assert(
      position.count === color.count &&
        position.count === pigment.count &&
        position.count === floret.count,
    )
    assert.equal(bloom.count, bed.count)
    assert(bloom.array.every(Number.isFinite))
    const types = new Set()
    for (let i = 0; i < floret.count; i++) types.add(floret.getZ(i))
    assert.deepEqual(types, new Set([-1, 0, 1]))
    assert(Math.max(...Array.from(bed.geometry.index!.array)) < position.count)
    disposeTree(group)
  }
})
