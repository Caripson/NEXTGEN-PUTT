import assert from 'node:assert/strict'
import { test } from 'node:test'
import { part, point, distance, envelope } from '../src/course/model'
import { projector, standardBeam, train } from '../src/course/beam'
import { readCourse, writeCourse } from '../src/course/format'
import { signature } from '../src/editor/draft'
import { defaultsFor } from '../src/editor/palette'
import { rotateAround, reflect, moveBy } from '../src/editor/selection'
import { lightPlan, tileIndex, source } from '../src/render/surfaces/practicals'
import { lane } from './helpers'

test('Spotlight targets survive movement, rotation and reflection, even when aimed up from a lower course', () => {
  const p = { ...defaultsFor('spotlight'), x: 2, z: 5, y: -0.745 }
  const cup = part('cup', 'cup', -1, 1, 1.093)
  const aimed = { ...p, ...train(p, cup) }
  const g = projector(aimed)
  assert.ok(distance(g.target, cup) < 0.0002)
  assert.equal(g.settings.distance, 5)
  assert.equal(g.settings.rise, 1.838)
  assert.equal(g.settings.intensity, 1)
  for (const [fixture, marker] of [
    rotateAround([aimed, cup], -119),
    reflect([aimed, cup]),
    moveBy([aimed, cup], 10, -9, 4),
  ]) {
    const { target } = projector(fixture)
    assert.ok(distance(target, marker) < 0.0002 && Math.abs(marker.y - target.y) < 1e-8)
  }
  const edge = train(aimed, point(69, 22, -54))
  assert.equal(edge.lamp!.distance, 24)
  assert.equal(edge.lamp!.rise, 12)
  const f = lane().hole,
    lit = { ...f, parts: [...f.parts, aimed] }
  assert.equal(signature(f), signature(lit))
  assert.deepEqual(readCourse(writeCourse(envelope([lit]))).holes[0], lit)
  for (const patch of [
    { intensity: 3.01 },
    { radius: 0 },
    { rise: -13 },
    { distance: 24.1 },
    { code: 'bad' },
  ]) {
    const h = { ...f, parts: [...f.parts, { ...aimed, lamp: { ...g.settings, ...patch } }] }
    assert.throws(() => readCourse(JSON.stringify(envelope([h]))))
  }
})

test('Unlit holes need no light texture. Local cells track 240 emitters without a material per bulb', () => {
  assert.equal(lightPlan(lane().hole.parts), undefined)
  const base = defaultsFor('spotlight')
  assert.equal(source({ ...base, lamp: { ...standardBeam, intensity: 0 } }), undefined)
  const lamps = Array.from({ length: 240 }, (_, k) => ({
    ...base,
    x: (k % 16) * 7 - 52.5,
    z: Math.floor(k / 16) * 7 - 49,
    lamp: { ...standardBeam, radius: 0.8 },
  }))
  const plan = lightPlan(lamps)!
  const t = plan.ngBeamAtlas.value
  const data = t.image.data as Float32Array
  const grid = plan.ngBeamGrid.value
  assert.ok(data.byteLength < 160000)
  assert.ok(data.every(Number.isFinite))
  for (const [k, p] of lamps.entries()) {
    const { target } = projector(p)
    const i = Math.floor((target.x - grid.x) * grid.z),
      j = Math.floor((target.z - grid.y) * grid.w)
    const at = tileIndex(i, j) * 4
    assert.equal(data[at], k + 1)
    assert.equal(data[at + 1], 0)
  }
  t.dispose()
  const overlap = lightPlan(
    Array.from({ length: 18 }, (_, i) => ({
      ...base,
      lamp: { ...standardBeam, intensity: (i + 1) / 6 },
    })),
  )!
  const tex = overlap.ngBeamAtlas.value
  const centre = tileIndex(32, 32) * 4
  assert.deepEqual(
    Array.from(tex.image.data.slice(centre, centre + 8)),
    [18, 17, 16, 15, 14, 13, 12, 11],
  )
  tex.dispose()
})

test('High lights the same paper centres as the low-cost sprites and recomputes their heights on a live atlas', () => {
  const posts = ['lantern', 'gardenLight', 'fire'] as const
  const fixtures = posts.map((name, i) => ({
    ...defaultsFor(name),
    x: i * 3,
    y: i - 1,
    height: 1.04,
    id: 'lit' + i,
  }))
  assert.equal(lightPlan(fixtures), undefined)
  const atlas = lightPlan(fixtures, undefined, true)!
  const data = atlas.ngBeamAtlas.value.image.data as Float32Array
  for (const [i, p] of fixtures.entries()) {
    const s = source(p, true)!
    assert.equal(s.emitter, i === 2 ? 'fire' : 'lantern')
    assert.ok(Math.abs(s.start.y - (p.y + [0.733, 0.698, 0.426][i] * p.height)) < 1e-8)
    assert.equal(data[4 * i], p.x)
    assert.ok(Math.abs(data[4 * i + 1] - s.start.y) < 1e-6)
    assert.equal(data[4 * (2 * 256 + i) + 3], i === 2 ? -2 : -1)
  }
  const old = data[1]
  assert.equal(
    atlas,
    lightPlan(
      fixtures.map((p) => ({ ...p, y: p.y + 1 })),
      atlas,
      true,
    ),
  )
  assert.ok(Math.abs(data[1] - old - 1) < 1e-6)
  atlas.ngBeamAtlas.value.dispose()
})
test('Moving an illuminated sign updates the same emitter used by deck reflections and airborne particles', () => {
  const fixture = { ...defaultsFor('neonSign'), height: 4, y: 3, color: '#22ddff' }
  assert(!source(fixture, false))
  const lamp = source(fixture, true)!
  assert.equal(lamp.emitter, 'neon')
  assert(Math.abs(lamp.start.y - 5.392) < 1e-6)
  assert(lamp.color.b > lamp.color.g && lamp.color.g > lamp.color.r)
  const atlas = lightPlan([fixture], undefined, true)!
  const data = atlas.ngBeamAtlas.value.image.data as Float32Array
  assert.equal(data[4 * 512 + 3], -3)
  lightPlan([{ ...fixture, x: 6, color: '#ff1493' }], atlas, true)
  assert.equal(data[0], 6)
  assert(data[4 * 512] > data[4 * 512 + 2])
  atlas.ngBeamAtlas.value.dispose()
})
