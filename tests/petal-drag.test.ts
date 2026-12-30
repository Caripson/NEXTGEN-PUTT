import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { compile, floorAt, patchAt, planeY, R } from '../src/course/geometry'
import { distance, originalIds, part, point } from '../src/course/model'
import { signature } from '../src/editor/draft'
import { petalLandings } from '../src/render/particles/landings'
import type { SceneTime } from '../src/render/types'
import { pack, summaries, unpack, type PackedHole } from '../src/replay/packed'
import { Recorder } from '../src/replay/timeline'
import { commit, createRound } from '../src/rules/match'
import { fallTime, petalField, petalFlight, petalResistance } from '../src/simulation/petals'
import { simulate, startBall, step } from '../src/simulation/physics'
import { HZ, windAt } from '../src/simulation/world'
import { layout } from '../worker/courses'
import { original } from './helpers'

test('Only Bamboo Split opts in. Petals avoid shelters, the launch area, cup and hazards', () => {
  for (const id of originalIds) {
    if (id !== 'kyoto') assert.equal(petalField(compile(original(id))).petals.length, 0)
  }
  const hole = original('kyoto')
  hole.parts.push(
    part('water', 'pond', 1.2, -1.3),
    part('sand', 'trap', -1.2, -1.3),
    part('castleGate', 'arch', 0, -16),
  )
  const c = compile(hole)
  const { petals } = petalField(c)
  assert.ok(petals.length > 30 && petals.length <= 224)
  for (const p of petals) {
    const f = floorAt(c, p.x, p.z)!
    assert.equal(f.surface, 'felt')
    assert.equal(planeY(f, p.x, p.z), p.y)
    assert.ok(distance(p, c.tee) >= 0.72 && distance(p, c.cup) >= 0.48)
    assert.ok(Math.abs(p.x) > 1 || Math.abs(p.z + 16) > 0.55)
    assert.equal(patchAt(c, p.x, p.y, p.z), undefined)
  }
  for (const patch of [{ vegetation: 0 }, { weather: 'clear' as const }, { petalDrag: false }]) {
    const bare = { ...hole, conditions: { ...hole.conditions, ...patch } }
    assert.notEqual(signature(bare), signature(hole))
    assert.equal(petalField(compile(bare)).petals.length, 0)
  }
})

test('Touchdown activates drag at the rendered point on every quality setting, even with particles off', () => {
  const c = compile(original('kyoto'))
  const field = petalField(c)
  const p = field.petals.find((a) => field.petals.every((b) => b === a || distance(a, b) > 0.1))!
  const tick = p.period - p.phase + fallTime * HZ
  const center = point(p.x, p.y + R, p.z)
  assert.equal(petalResistance(c, center, tick - 1), 0)
  assert.equal(petalResistance(c, center, tick), 0.25)
  assert.equal(petalResistance(c, { ...center, y: center.y - 1 }, tick), 0)
  assert.equal(petalResistance(c, { ...center, x: center.x + 0.05 }, tick), 0)
  const group = new T.Group()
  const update = petalLandings(group, c)!
  const mesh = group.children[0] as T.InstancedMesh
  const time: SceneTime = {
    tick,
    seconds: tick / HZ,
    wind: windAt(c.hole.conditions, 11, tick),
    daylight: 0.73,
    detail: 'high',
    reduced: false,
  }
  const settled = field.petals.filter((leaf) => petalFlight(leaf, tick) === 0)
  update(time)
  assert.ok(mesh.count > settled.length)
  const shadow = mesh.children[0] as T.InstancedMesh
  assert.equal(shadow.count, settled.length)
  const before = mesh.instanceMatrix.array.slice()
  update({ ...time, wind: { ...time.wind, x: time.wind.x + 1 } })
  const after = mesh.instanceMatrix.array
  assert.ok(after.some((v, i) => i % 16 === 12 && Math.abs(v - before[i]) > 0.1))
  update({ ...time, tick: tick + HZ * 5 })
  update(time)
  assert.deepEqual(
    mesh.instanceMatrix.array.slice(0, mesh.count * 16),
    before.slice(0, mesh.count * 16),
  )
  for (const opts of [{ reduced: true }, { particlesOff: true }, { survey: true }]) {
    update({ ...time, ...opts, detail: 'low' })
    assert.equal(mesh.count, settled.length)
    const m = new T.Matrix4()
    for (const [i, leaf] of settled.entries()) {
      mesh.getMatrixAt(i, m)
      const q = new T.Vector3().setFromMatrixPosition(m)
      assert.ok(distance(q, leaf) < 1e-5 && q.y > leaf.y && q.y < leaf.y + 0.007)
    }
  }
  update({ ...time, plan: true })
  assert.equal(mesh.visible, false)
})

test('One petal shortens a tee putt by about 1 cm. Worker and packed replay preserve it exactly', () => {
  const hole = original('kyoto')
  const c = compile(hole)
  const r = createRound(
    'local',
    [hole],
    [{ name: 'Test', color: '#ffffff', pattern: 'classic' }],
    c,
    2026,
  )
  const shot = { yaw: -9, power: 0.23, tick: 120 }
  const s = commit(r, c, shot)!
  const tape = new Recorder(c, r, s, 7)
  while (s.outcome === 'moving') {
    step(c, s)
    tape.append(s)
  }
  const old = structuredClone(hole)
  delete old.conditions.petalDrag
  const legacy = simulate(compile(old), startBall(c), shot, s.seed)
  const short = distance(c.tee, legacy.ball) - distance(c.tee, s.ball)
  assert.ok(short > 0.006 && short < 0.015)
  const server = layout('kyoto')
  assert.deepEqual(simulate(server, startBall(server), shot, s.seed), s)
  const clip = tape.finish(s)
  const book: PackedHole = { id: 'kyoto', kind: 'replay-hole-v1', hole, shots: [] }
  assert.ok(pack(book, clip))
  assert.deepEqual(unpack(book, summaries(book)[0])?.data, clip.data)
})
