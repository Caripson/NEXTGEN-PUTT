import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { compile, DECK, floorAt, planeY, WATER } from '../src/course/geometry'
import { readCourse, writeCourse } from '../src/course/format'
import { baseWidth } from '../src/course/objects'
import { envelope, part, point, type Part } from '../src/course/model'
import { emptyHole, signature } from '../src/editor/draft'
import { dimensions, dimensionValue } from '../src/editor/reshape'
import { Art, disposeTree } from '../src/render/art'
import { banks, bankLimit, nativeSoil, type Root } from '../src/render/objects/banks'
import { foundation } from '../src/render/objects/foundation'
import { original } from './helpers'

test('The two windsock piles under Aurora Pass stop inside the pier below the playable bridge', () => {
  const c = compile(original('aurora-pass'))
  const windsock = c.hole.parts.find((p) => p.decor === 'windsock' && p.x < 0)!
  const art = new Art()
  foundation(c, art, windsock, [])
  const pier = art.build()
  for (const x of [-4, -2.24]) {
    const z = -9.85
    const deck = floorAt(c, x, z)!
    assert.equal(deck.owner.kind, 'bridge')
    const y = planeY(deck, x, z)
    const ray = new T.Raycaster(new T.Vector3(x, y + 1, z), new T.Vector3(0, -1, 0))
    const hits = ray.intersectObject(pier)
    assert.equal(hits.length, 2)
    const [platform, pile] = hits
    assert.ok(platform.object instanceof T.Mesh && platform.object.geometry instanceof T.BoxGeometry)
    assert.ok(platform.point.y < y - 0.0005)
    assert.ok(pile.point.y < platform.point.y - 0.01)
    assert.ok(pile.point.y > platform.point.y - 0.15)
  }
  disposeTree(pier)
})

test('Shared moss banks rise between trees, have a wet edge and are independent of layer order', () => {
  const c = compile(emptyHole('Garden'))
  const roots: Root[] = [-1.09, 1.09].map((x) => ({ ...point(x), radius: 1.55, soil: 'moss' }))
  const height = (list: Root[]) => {
    const mesh = banks(c, list, 'high')
    const m = mesh.children[0]
    assert.ok(m instanceof T.Mesh)
    const probe = (x: number) =>
      new T.Raycaster(new T.Vector3(x, 3, 0), new T.Vector3(0, -1, 0)).intersectObject(m, false)[0]
        ?.point?.y ?? -2
    const values = [probe(-1.09), probe(0), probe(1.09), probe(3.2)]
    disposeTree(mesh)
    return values
  }
  const both = height(roots)
  assert.deepEqual(height([...roots].reverse()), both)
  assert.ok(both[0] > -0.03 && both[2] > -0.03)
  assert.ok(both[1] > height(roots.slice(0, 1))[1] + 0.05)
  assert.ok(both[3] < WATER)
})

test('A natural foundation stays below a sloped lower lane as well as a bridge', () => {
  const h = emptyHole('Two levels')
  h.parts = [{ ...part('straight', 'a'), rise: 2, length: 4, width: 1.5 }, part('bridge', 'b', 0, 0, 4)]
  const c = compile(h)
  assert.ok(bankLimit(c, 0, -1, 0.1, 3) < 0.5 - DECK)
  assert.ok(bankLimit(c, 0.82, -1, 0.1, 3) < 0.5 - DECK)
  assert.equal(bankLimit(c, 4, -1, 0.1, 3), 3)
  const roots: Root[] = []
  foundation(c, new Art(), { ...part('decor', 'p', 0, -1, 0.5), mount: 'auto' }, roots)
  assert.equal(roots.length, 0)
})

test('A manual foundation width round trips without changing the model or the proof', () => {
  const h = emptyHole('Islands')
  const prop: Part = { ...part('decor', 'tree'), decor: 'sakura', height: 3.1, mount: 'moss' }
  const before = signature(h)
  assert.ok(dimensions(prop).includes('width'))
  assert.equal(dimensionValue(prop, 'width'), baseWidth(prop))
  assert.equal(nativeSoil('kyoto'), 'moss')
  assert.equal(nativeSoil('krabi'), 'sand')
  assert.equal(nativeSoil('vik'), 'rock')
  h.parts = [{ ...prop, width: 4.83 }]
  const saved = readCourse(writeCourse(envelope([h]))).holes[0]
  assert.equal(saved.parts[0].height, 3.1)
  assert.equal(signature(saved), before)
  const roots: Root[] = []
  foundation(compile(saved), new Art(), saved.parts[0], roots)
  assert.equal(roots[0].radius, 4.83 / 2)
  assert.equal(roots[0].soil, 'moss')
})

test('Two hundred and forty separated bases share one surface buffer and keep a bounded vertex count', () => {
  const c = compile(emptyHole('Grove'))
  const roots = Array.from({ length: 240 }, (_, i): Root => ({
    ...point((i % 16) * 4 - 29, 0, Math.floor(i / 16) * 4 - 29),
    radius: 1.5,
    soil: 'sand',
  }))
  for (const q of ['low', 'medium', 'high'] as const) {
    const model = banks(c, roots, q)
    const mesh = model.children[0]
    assert.ok(mesh instanceof T.Mesh)
    assert.ok(mesh.geometry.attributes.position.count < (q === 'low' ? 24000 : 76000))
    assert.ok(mesh.geometry.index.count > 240 * 60)
    disposeTree(model)
  }
})

import { islands, launches, flightLimit } from '../src/course/landform'
import { strand } from '../src/render/objects/strand'

test('Waterline detail respects both the landing corridor and the author’s planting density', () => {
  const h = emptyHole('Tides')
  h.parts = [
    {
      ...part('island', 'strand', 0, -2, -0.18, 13),
      mount: 'sand',
      width: 10,
      length: 16,
      edgeWidth: 1.55,
      mirror: true,
    },
    { ...part('ramp', 'jump'), width: 1.86, length: 1.55, rise: 0.417 },
  ]
  const run = (vegetation: number) => {
    const c = compile({ ...h, conditions: { ...h.conditions, vegetation } })
    const land = islands(c)
    const flights = launches(c)
    assert.equal(flights.length, 1)
    const { light, group } = strand(c, land, 'high')
    let stones = 0,
      tufts = 0,
      count = 0
    const m = new T.Matrix4()
    const out = Array.from(light.get(land[0])!)
    assert.equal(out.length, land[0].points.length)
    assert.ok(out.every((v) => v >= 0.289 && v <= 1))
    assert.ok(out.some((v) => v < 0.6))
    group.traverse((mesh) => {
      if (!(mesh instanceof T.InstancedMesh)) return
      count++
      const grass = mesh.material.userData.meadow
      if (grass) tufts += mesh.count
      else stones += mesh.count
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, m)
        const q = new T.Vector3().setFromMatrixPosition(m)
        assert.equal(flightLimit(flights, q, 0, 0), 0)
      }
    })
    assert.ok(count <= 3 && stones > 35 && stones <= 1146)
    disposeTree(group)
    return { out, stones, tufts }
  }
  const grown = run(1)
  assert.ok(grown.tufts >= 10 && grown.tufts <= 119)
  assert.deepEqual(run(1), grown)
  const bare = run(0)
  assert.equal(bare.tufts, 0)
  assert.equal(bare.stones, grown.stones)
  assert.ok(bare.out.some((v, i) => v > grown.out[i] + 0.13))
})
