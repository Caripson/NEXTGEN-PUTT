import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readCourse, writeCourse } from '../src/course/format'
import { compile, DECK, WATER, trackSection } from '../src/course/geometry'
import { islands, soilAt } from '../src/course/landform'
import { envelope, offset, part, point, tourPlaces } from '../src/course/model'
import { Draft, emptyHole, signature } from '../src/editor/draft'
import { Sculpt } from '../src/editor/sculpt'
import { Landscape } from '../src/editor/landscape'
import { starterShapes, template } from '../src/editor/templates'
import { simulate, startBall } from '../src/simulation/physics'
import { original } from './helpers'

test('Surround each original and each starter in one edit, without changing shots, flags or validation signatures', () => {
  for (const h of [...tourPlaces.map(original), ...starterShapes.map((s) => template('Practice', s))]) {
    const d = new Draft(h)
    const pad = new Sculpt(d.course)
    pad.change({ kind: 'island', soil: 'moss', beach: 1.75 })
    pad.wrap()
    assert.equal(pad.plan.problem, undefined, h.name)
    const island = pad.plan.part!
    assert.equal(island.mount, 'moss')
    assert.ok(island.outline!.every((v) => v.rail === undefined))
    const attempt = (c: ReturnType<typeof compile>) =>
      simulate(c, startBall(c), { power: 0.479, yaw: c.tee.yaw, tick: 83 }, 5271)
    const shot = attempt(d.course)
    assert.ok(d.sculpt(pad))
    const next = readCourse(writeCourse(envelope([d.hole]))).holes[0]
    assert.equal(signature(next), signature(h))
    assert.deepEqual(attempt(compile(next)), shot)
    d.undo()
    assert.deepEqual(d.hole.parts, h.parts)
    d.redo()
    assert.deepEqual(d.hole.parts, next.parts)
  }
})

test('Surface samples correspond with both visible triangles including after rotation and mirroring', () => {
  for (const mirror of [false, true]) {
    const h = emptyHole('Caldera')
    const p = {
      ...part('island', 'land', 2, 3, 0.12, 37),
      mirror,
      mounds: [{ x: 0, z: 0, height: 0.62, radius: 1.63 }],
    }
    h.parts.push(p)
    const c = compile(h)
    assert.equal(c.faces.length, 0)
    const [f] = islands(c)
    assert.ok(f.points.length > 500)
    assert.equal(soilAt(c, -8, -8), undefined)
    assert.ok(soilAt(c, 2, 3)! > 0.65)
    const { cols, points } = f
    let evaluated = 0
    for (let i = 0; i < points.length - cols; i += 7) {
      if (i % cols === cols - 1) continue
      for (const tri of [
        [i, i + 1, i + cols],
        [i + 1, i + cols, i + cols + 1],
      ]) {
        const q = tri.map((i) => points[i])
        const avg = (key: 'x' | 'y' | 'z') => q.reduce((n, p) => n + p[key], 0) / 3
        if (avg('y') < WATER + 0.03) continue
        assert.ok(Math.abs(f.at(avg('x'), avg('z'))! - avg('y')) < 1e-8)
        evaluated++
      }
    }
    assert.ok(evaluated > 100)
    for (const bad of [
      { mount: 'pier' },
      { drape: true },
      { surface: 'felt' },
      { decor: 'palm' },
      { outline: p.outline!.map((q) => ({ ...q, rail: true })) },
    ]) {
      assert.throws(() =>
        readCourse(JSON.stringify(envelope([{ ...h, parts: [{ ...p, ...bad } as typeof p] }]))),
      )
    }
  }
})

test('Lower the ground below every storey and keep space for a flying ball', () => {
  const h = template('Landing', 'jump')
  h.parts.push({ ...part('island', 'mountain', 0, -6, 2.1), length: 24, width: 12 })
  const c = compile(h)
  const lip = trackSection(
    h.parts.find((p) => p.kind === 'ramp')!,
    1,
  )
  for (const f of c.faces) {
    if (f.roof) continue
    for (const p of [f.a, f.b, f.c]) assert.ok((soilAt(c, p.x, p.z) ?? WATER) < p.y - DECK)
  }
  for (let i = 0; i < 8; i++) {
    const q = offset(lip.center, lip.yaw, i * 0.8)
    assert.ok((soilAt(c, q.x, q.z) ?? WATER) < lip.center.y - DECK)
  }
})

test('Dry planting follows the terrain mesh through a new hill, snap, undo and save', () => {
  const d = new Draft(template('Practice', 'line'))
  const island = new Sculpt(d.course)
  island.change({ kind: 'island', soil: 'rock' })
  island.pattern('rectangle', point(0, 0, -4))
  assert.ok(d.sculpt(island))
  const id = d.selected!.id
  const planted = d.add('decor', point(2.58, 0, -3.4), undefined, { decor: 'palm', mount: 'auto' })!
  assert.equal(soilAt(d.course, planted.x, planted.z), planted.y)
  const l = new Landscape(d.course)
  l.style.palette = ['reeds']
  assert.ok(l.style.dry && l.fill())
  for (const q of l.result.added) {
    assert.ok(q.y > WATER + 0.01)
    assert.equal(soilAt(d.course, q.x, q.z), q.y)
  }
  assert.ok(d.plant(l.result.added, l.result.removed))
  const raised = new Sculpt(
    d.course,
    d.hole.parts.find((p) => p.id === id),
  )
  raised.switchMode('earth')
  raised.add(planted)
  raised.adjust('height', 0.67)
  assert.ok(d.sculpt(raised))
  const p = d.hole.parts.find((p) => p.id === planted.id)!
  assert.ok(p.y > planted.y + 0.55)
  assert.equal(p.y, soilAt(d.course, p.x, p.z))
  d.undo()
  assert.equal(d.hole.parts.find((p) => p.id === planted.id)!.y, planted.y)
  d.redo()
  const file = readCourse(writeCourse(envelope([d.hole])))
  const saved = compile(file.holes[0])
  for (const q of saved.hole.parts.filter((q) => q.decor))
    assert.ok(Math.abs(q.y - soilAt(saved, q.x, q.z)!) < 1e-5)
})

import { isolines } from '../src/editor/planting'
test('The inspection map uses the sampled hills, channel and both cell diagonals', () => {
  const p = {
    ...part('island', 'rock', 0, 0, 0.4, 35),
    mirror: true,
    mounds: [{ x: 0, z: 0, height: 0.6, radius: 1.55 }],
  }
  const [f] = islands(compile({ ...emptyHole('Test'), parts: [p] }))
  const lines = isolines(f)
  assert.ok(lines.sections.length > 150)
  assert.equal(isolines(f), lines)
  assert.ok(lines.sections.some(([a]) => a.y > p.y + 0.389))
  assert.ok(lines.sections.some(([a]) => a.y < 0))
  for (const [a, b] of lines.sections) {
    assert.ok(Math.abs(a.y - b.y) < 1e-8)
    if (a.y < WATER + 0.02) continue
    assert.ok(Math.abs(f.at(a.x, a.z)! - a.y) < 1e-7)
    assert.ok(Math.abs(f.at(b.x, b.z)! - b.y) < 1e-7)
  }
})

import { inside } from '../src/course/triangulate'
import { MAX_KNOTS } from '../src/course/model'
import { drawSurvey } from '../src/render/surfaces/survey'
import * as T from 'three'
import { DECOR_LAYER, WORLD_LAYER, WATER_LAYER } from '../src/render/types'

test('Follow the course leaves an inlet inside a return, holds back editable points and keeps undoable hills', () => {
  for (const h of [...tourPlaces.map(original), ...starterShapes.map((s) => template('Coast', s))]) {
    const d = new Draft(h)
    const s = new Sculpt(d.course)
    s.change({ kind: 'island', soil: 'sand' })
    assert(s.coast(0), h.name)
    const coast = s.plan.part!
    const nodes = s.data.nodes
    assert(nodes.length <= MAX_KNOTS - 10)
    assert.equal(s.plan.problem, undefined)
    assert(s.coast(0))
    assert.deepEqual(s.plan.part, coast)
    s.round()
    assert(!s.noRound)
    assert.equal(s.plan.problem, undefined)
    assert(s.data.nodes.length <= MAX_KNOTS)
    assert.notDeepEqual(s.data.nodes, nodes)
    s.undo()
    assert.deepEqual(s.plan.part, coast)
    if (h.name === 'Coast' && h.parts.some((p) => p.turn === 180)) {
      assert(!inside(nodes, 2.8, -1))
      assert(!inside(nodes, 2.8, -3))
      assert(inside(nodes, 0, -1))
      s.switchMode('earth')
      s.add({ x: -1.375, z: -1 })
      const before = s.plan.part!
      assert(s.coast(1))
      assert.notDeepEqual(s.data.nodes, nodes)
      assert.equal(s.data.peaks.length, 1)
      assert(Math.abs(s.data.peaks[0].x + 1.375) < 1e-5)
      const now = s.plan.part
      s.undo()
      assert.deepEqual(s.plan.part, before)
      s.redo()
      assert.deepEqual(s.plan.part, now)
    }
    assert(d.sculpt(s))
    const copy = readCourse(writeCourse(envelope([d.hole]))).holes[0]
    assert.equal(signature(copy), signature(h))
    assert.deepEqual(copy.parts.at(-1), d.hole.parts.at(-1))
  }
})

test('Disconnected shores leave the current island, its mounds and history untouched', () => {
  const h = template('Channel', 'line')
  h.parts.push({ ...part('straight', 'separate', 12, -3), width: 2, length: 5 })
  const pad = new Sculpt(compile(h))
  pad.change({ kind: 'island' })
  pad.wrap()
  pad.switchMode('earth')
  pad.add({ x: 4, z: -3 })
  const original = pad.plan.part
  assert(original && original.mounds?.length === 1)
  assert(!pad.coast())
  assert(pad.noCoast)
  assert.equal(pad.mode, 'earth')
  assert.deepEqual(pad.plan.part, original)
  pad.undo()
  assert(!pad.noCoast)
  assert.equal(pad.data.peaks.length, 0)
})

test('A 3D survey shares one complete shadow view and restores both colour masks on a failed draw', () => {
  const camera = new T.PerspectiveCamera()
  camera.layers.enable(WORLD_LAYER)
  camera.layers.enable(WATER_LAYER)
  camera.layers.enable(DECOR_LAYER)
  const scene = new T.Scene()
  const original = camera.layers.mask
  const masks: number[] = [],
    shadows: number[] = []
  const render = () => {
    if (api.shadowMap.autoUpdate) shadows.push(camera.layers.mask)
  }
  let fail = false
  const api = {
    shadowMap: { render, autoUpdate: true, enabled: true },
    autoClear: true,
    render: () => {
      masks.push(camera.layers.mask)
      if (fail && !api.autoClear) throw Error('draw')
      Reflect.apply(api.shadowMap.render, api.shadowMap, [[], scene, camera])
    },
    clearDepth: () => assert(!api.autoClear),
  }
  const renderer = api as unknown as T.WebGLRenderer
  for (const inspect of [true, false]) {
    masks.length = shadows.length = 0
    drawSurvey(renderer, scene, camera, inspect)
    assert.deepEqual(shadows, [original])
    assert.equal(masks[0] & masks[1], 0)
    assert.equal(masks[0] | masks[1], original)
    assert.equal(!!(masks[1] & (1 << DECOR_LAYER)), inspect)
    assert.equal(camera.layers.mask, original)
  }
  fail = true
  assert.throws(() => drawSurvey(renderer, scene, camera, true))
  assert.equal(api.shadowMap.render, render)
  assert(api.shadowMap.autoUpdate && api.autoClear)
  assert.equal(camera.layers.mask, original)
})
