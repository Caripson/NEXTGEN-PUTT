import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { sceneryBounds } from '../src/render/clearance'
import { animalPose } from '../src/course/fauna'
import { readCourse, writeCourse } from '../src/course/format'
import { compile } from '../src/course/geometry'
import { distance, envelope, normalAngle, part } from '../src/course/model'
import { drivePoint } from '../src/course/motion'
import { signature } from '../src/editor/draft'
import { preset, templates } from '../src/editor/motion'
import { defaultsFor } from '../src/editor/palette'
import { reflect } from '../src/editor/selection'
import { Timing } from '../src/editor/timing'
import { disposeTree } from '../src/render/art'
import { wildlife } from '../src/render/objects/wildlife'
import { simulate, startBall } from '../src/simulation/physics'
import { windAt } from '../src/simulation/world'
import { lane } from './helpers'

const koi = { ...defaultsFor('koi'), id: 'fish', yaw: 37, x: 0.25, z: -5 }
test('Closed turns, stops and reversals share the same position and continuous heading across time zero', () => {
  for (const shape of [...templates, undefined]) {
    const route = shape ? preset(shape) : undefined
    if (route) route.pins[0].hold = 10
    for (const speed of [36, -36]) {
      const p = { ...koi, route, speed }
      const mirror = reflect([p])[0]
      let last = animalPose(p, -0.005)
      for (let i = 0; i < 2001; i++) {
        const pose = animalPose(p, i / 200)
        const reflection = animalPose(mirror, i / 200)
        const again = animalPose(p, i / 200 + 10)
        assert(distance(pose.at, again.at) < 1e-8)
        assert(Math.abs(normalAngle(pose.yaw - again.yaw)) < 1e-7)
        assert(
          Math.abs(normalAngle(pose.yaw - last.yaw)) < 8,
          [shape, speed, i, last.yaw, pose.yaw].join(' '),
        )
        assert(Math.abs(normalAngle(pose.yaw + reflection.yaw)) < 1e-8)
        assert(Math.abs(pose.at.x + reflection.at.x - 2 * p.x) < 1e-8)
        assert(Math.abs(pose.at.z - reflection.at.z) < 1e-8)
        last = pose
      }
    }
  }
})
test('Drawing the swim path does not change collision geometry, wind, obstacle times, proof or outcome', () => {
  const bumper = part('orbit', 'bumper', 0, -2.36)
  const first = lane({}, [bumper])
  const c = lane({}, [bumper, koi])
  const m = new Timing(c, ['fish'])
  assert.equal(m.tab, 'path')
  assert.equal(m.scenic, true)
  assert.equal(m.edits.length, 0)
  assert.deepEqual(m.phases, [])
  assert.equal(m.motion.shape('bend'), true)
  m.motion.focus(2)
  m.motion.edit({ hold: 17 })
  m.set({ speed: -42 })
  m.seek(0.394)
  m.set({ phase: m.motion.phaseAt(m.time) })
  assert(distance(animalPose(m.active, m.time).at, drivePoint(m.active, m.motion.selected!)) < 1e-8)
  const h = readCourse(writeCourse(envelope([m.preview]))).holes[0]
  assert.equal(signature(first.hole), signature(h))
  const edited = compile(h)
  assert.equal(edited.movers.length, 1)
  assert.equal(edited.movers[0].id, 'bumper')
  assert.deepEqual(new Timing(c).phases, new Timing(edited).phases)
  const hit = (course: typeof c) =>
    simulate(course, startBall(course), { power: 0.523, yaw: 0.7, tick: 183 }, 82453)
  assert.deepEqual(hit(edited), hit(first))
  assert.throws(() =>
    readCourse(writeCourse(envelope([{ ...h, parts: [{ ...m.active, decor: 'palm' }] }]))),
  )
  const undo = m.edits
  m.reset()
  assert.equal(m.edits.length, 0)
  m.back()
  assert.deepEqual(m.edits, undo)
})
test('Submerged paths reserve room for the whole route on an imported hole without foundations', () => {
  const p = { ...koi, mount: undefined, route: preset('line'), x: 3.47 }
  const c = lane({}, [p])
  assert(sceneryBounds(c).maxX > 4.46)
  assert.deepEqual(c.bounds, lane().bounds)
})
test('One draw per species and repeatable wing and tail phases, including independent preview in reduced motion', () => {
  for (const kind of ['butterfly', 'koi'] as const) {
    const parts = Array.from({ length: 240 }, (_, i) => ({
      ...defaultsFor(kind),
      id: 'animal' + i,
      x: i % 16,
      z: -Math.floor(i / 16),
    }))
    const root = new T.Group()
    const update = wildlife(root, parts, true)
    const mesh = root.getObjectByName(kind) as T.InstancedMesh
    assert.equal(root.children.length, 1)
    assert.equal(mesh.count, 240)
    assert((mesh.geometry.index!.count / 3) * mesh.count < 180000)
    for (const a of Object.values(mesh.geometry.attributes)) assert(a.array.every(Number.isFinite))
    const at = (seconds: number, reduced = false) => ({
      seconds,
      reduced,
      tick: 120 * seconds,
      wind: windAt(lane().hole.conditions, 51, 100),
      detail: 'high' as const,
      daylight: 0.6,
    })
    update(at(4.243))
    const matrix = () => mesh.instanceMatrix.array.slice()
    const state = () => mesh.geometry.attributes.motion.array.slice()
    const recorded = matrix(),
      times = state()
    update(at(1.954))
    assert.notDeepEqual(matrix(), recorded)
    update(at(4.243))
    assert.deepEqual(matrix(), recorded)
    assert.deepEqual(state(), times)
    update(at(15, true))
    const resting = matrix()
    update(at(65, true))
    assert.deepEqual(matrix(), resting)
    const replacement = { ...parts[0], route: preset('eight') }
    update({ ...at(65, true), drives: new Map([[replacement.id, replacement]]), animalTime: 2.56 })
    const expected = animalPose(replacement, 2.56).at
    assert(Math.hypot(expected.x - matrix()[12], expected.z - matrix()[14]) < 1e-6)
    assert.notDeepEqual(matrix().slice(0, 16), resting.slice(0, 16))
    assert.deepEqual(matrix().slice(16), resting.slice(16))
    disposeTree(root)
  }
})

import { WATER, floorAt, planeY } from '../src/course/geometry'
import { point } from '../src/course/model'
import { pondAt, swimLevel } from '../src/course/pond'
import { placeSet, exampleSet } from '../src/editor/sets'

test('Koi School stamps follow a raised pond or open water and keep separate render passes', () => {
  const level = 1.28
  const wet = { ...part('water', 'pond', 0, -4, level), width: 3.98, length: 6, drape: true }
  const c = lane({ y: level }, [wet, { ...part('bridge', 'bridge', 0, -1, 3.8), length: 9 }])
  const at = point(0, level, -4)
  const set = exampleSet('lilyPond', 'Lily pond')
  const pond = placeSet(set, at, 18, c)
  const open = placeSet(set, point(6, 0, -3), 27, c)
  assert(pond.every((p) => Math.abs(p.y - level) < 1e-8))
  assert(open.every((p) => Math.abs(p.y - WATER) < 1e-8))
  assert.equal(pondAt(c, at)?.level, level)
  assert.equal(pondAt(c, point(0, 3.8, -4)), undefined)
  assert.equal(swimLevel(c, at, 1)?.visibility, 1)
  assert.equal(swimLevel(c, point(1.98, level, -4), 1)?.visibility, 0)
  assert.equal(swimLevel(c, point(2.17, level, -4), 1), undefined)
  const root = new T.Group()
  wildlife(root, [...pond, ...open], true, false, c)
  const coast = root.getObjectByName('koi') as T.InstancedMesh
  const fish = root.getObjectByName('pond') as T.InstancedMesh
  assert.equal(coast.userData.underwater, 'sea')
  assert.equal(fish.userData.underwater, 'pond')
  assert.equal(coast.count, 3)
  assert.equal(fish.count, 3)
  assert.equal(coast.geometry.getAttribute('coast'), undefined)
  for (let i = 0; i < fish.count; i++) assert.equal(fish.geometry.getAttribute('coast').getZ(i), 1)
  disposeTree(root)
})

test('A painted pond follows a slope and a later brush stroke removes its water', () => {
  const slope = { ...part('straight', 'ramp'), width: 3, length: 8, rise: 0.54 }
  const patch = { ...part('water', 'pond', 0, -3, 0.2025), width: 3, length: 5, drape: true }
  const c = lane(slope, [patch])
  for (const z of [-1, -2, -3.18, -4.9]) {
    const p = point(0.13, 0.21, z)
    const f = floorAt(c, p.x, p.z)!
    const spot = pondAt(c, p)
    assert(spot)
    assert(Math.abs(spot.level - planeY(f, p.x, p.z)) < 1e-7)
    assert(Math.abs(spot.dz + 0.54 / 8) < 1e-6)
  }
  const cover = { ...part('inlay', 'felt', 0, -3, 0.2), surface: 'felt' as const, drape: true }
  const newer = lane(slope, [patch, cover])
  assert(!pondAt(newer, point(0, 0.2, -3)))
  assert.equal(pondAt(newer, point(0, 0.2, -4))?.patch.id, patch.id)
})
