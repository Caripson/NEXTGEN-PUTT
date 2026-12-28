import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  point,
  offset,
  normalAngle,
  envelope,
  part,
  seeded,
  isArc,
  isTrack,
  distance,
  type Hole,
  type Part,
} from '../src/course/model'
import { compile, trackSection } from '../src/course/geometry'
import { readCourse, writeCourse } from '../src/course/format'
import { generate, layouts, recipe } from '../src/editor/quickBuild'
import { readPath, sameRoute } from '../src/editor/recover'
import { pathDefaults, planPath } from '../src/editor/route'
import { Draft, emptyHole } from '../src/editor/draft'
import { Sketch } from '../src/editor/sketch'
import { reflect, rotateAround } from '../src/editor/selection'

const roundtrip = (hole: Hole) => readCourse(writeCourse(envelope([hole]))).holes[0]
function path(d: Draft) {
  const source = readPath(d.hole)
  assert(source)
  return new Sketch(d.course, () => {}, undefined, source)
}
const find = (h: Hole, id: string) => h.parts.find((p) => p.id === id)!

test('Recover imported ordinary strokes with paired, constrained fillets and varying start and finish pads', () => {
  const rng = seeded(71708)
  let checked = 0
  for (let i = 0; i < 640; i++) {
    const o = {
      ...pathDefaults(true),
      width: 0.8 + 4.2 * rng(),
      radius: 10 * rng(),
      rails: rng() < 0.5,
      round: rng() < 0.5,
      bank: rng() < 0.5,
    }
    const pins = [point(0, 5, 0)]
    let yaw = rng() * 360
    const n = 1 + Math.floor(rng() * 12)
    for (let j = 0; j < n; j++) {
      yaw += rng() < 0.1 ? 0 : (rng() - 0.5) * 208
      pins.push(offset(pins.at(-1)!, yaw, 2 + 8 * rng(), 0, rng() < 0.6 ? 0 : (rng() - 0.5) * 0.8))
    }
    const plan = planPath(pins, o, 240, false)
    if (plan.problem) continue
    const h = { ...emptyHole('Corners'), parts: plan.pieces.map((p, j) => ({ ...p, id: 'part-' + j })) }
    const recovered = readPath(roundtrip(h))
    assert(recovered)
    assert(sameRoute(h.parts, planPath(recovered.pins, recovered.options, 240, false).pieces))
    checked++
  }
  assert(checked >= 450)
})

test('Imported quick starts with mirrored spans survive reopening exactly. Replacing a connected path with a jump disables it', () => {
  for (const layout of layouts) {
    const { hole } = generate({ ...recipe(), layout }, 'Quick', 'a')
    const h = roundtrip({ ...hole, parts: rotateAround(reflect(hole.parts), 36) })
    if (layout === 'fly') {
      assert(!readPath(h))
      continue
    }
    const d = new Draft(h)
    const s = path(d)
    assert.equal(s.plan.problem, undefined)
    assert.equal(s.preview, d.course)
    assert.equal(s.revision?.next, d.hole)
    assert(d.revisePath(s.revision))
    assert(!d.canUndo)
    s.options({ width: 2.6, bank: false })
    assert(d.revisePath(s.revision))
    assert.deepEqual(
      d.hole.parts.filter(isTrack).map((p) => p.id),
      h.parts.filter(isTrack).map((p) => p.id),
    )
    if (layout === 'loop') assert(d.hole.parts.some((p) => p.kind === 'bridge'))
    assert(readPath(roundtrip(d.hole)))
    d.undo()
    assert.deepEqual({ ...h, revision: 3 }, d.hole)
  }
})

test('Opt in or out of carrying anchors along a turn. Locking, obstacle heading, height and local finish survive one undo', () => {
  const pieces = planPath([point(), point(0, 0, -6), point(5, 0, -6)], {
    ...pathDefaults(true),
    bank: true,
  }).pieces
  const bend = pieces.find(isArc)!
  Object.assign(bend, { trim: 'brass', color: '#afc35a', layer: 'Bend' })
  const base = trackSection(bend, 0.5)
  const pos = offset(base.center, base.yaw, 0, 0.4, -0.4 * bend.bank!)
  const fixture = { ...part('bumper', 'A'), ...pos, yaw: base.yaw + 30, layer: 'Barrels' }
  const locked = { ...part('sand', 'B', 0.02, -4), locked: true }
  const hanging = part('gate', 'C', 0, -2, 0.2)
  const plant = part('decor', 'D', 0, -1)
  const d = new Draft({ ...emptyHole('Joy'), parts: [...pieces, fixture, locked, hanging, plant] })
  const s = path(d)
  assert.equal(s.rework?.count, 1)
  assert.equal(s.data.carry, true)
  s.select(1)
  s.change({ x: 1, y: 0.3, z: -8 })
  assert(!s.plan.problem)
  const next = s.preview.hole
  const after = find(next, 'A')
  assert(distance(after, fixture) > 0.3)
  assert(Math.abs(normalAngle(after.yaw - fixture.yaw)) > 1)
  assert(after.y > 0.15)
  assert.equal(after.layer, 'Barrels')
  assert.equal(after.width, fixture.width)
  s.carry(false)
  assert.deepEqual(find(s.preview.hole, 'A'), fixture)
  s.undo()
  assert.deepEqual(s.preview.hole, next)
  assert(d.revisePath(s.revision))
  assert.equal(find(d.hole, bend.id).trim, 'brass')
  assert.equal(find(d.hole, bend.id).layer, 'Bend')
  assert.equal(find(d.hole, bend.id).color, '#afc35a')
  for (const p of [locked, hanging, plant]) assert.deepEqual(find(d.hole, p.id), p)
  assert.deepEqual(d.hole.parts, next.parts)
  assert.equal(d.hole.revision, 2)
  d.undo()
  assert.deepEqual(find(d.hole, 'A'), fixture)
  assert(!d.canUndo)
  d.redo()
  assert.deepEqual(find(d.hole, 'A'), after)
})

test('Rework can add, remove and redraw spans in an otherwise full draft, preserving IDs and rejecting stale changes', () => {
  const parts = planPath([point(), point(0, 0, -10)], pathDefaults(true)).pieces
  parts.push(part('decor', 'span-2', 4, 0))
  const d = new Draft({ ...emptyHole('Rework'), parts })
  const s = path(d)
  s.split()
  s.change({ x: 3 })
  s.options({ round: true })
  const updated = s.revision
  assert(updated)
  assert(d.revisePath(updated))
  assert(!d.revisePath(updated))
  const next = roundtrip(d.hole)
  assert.equal(next.parts.filter((p) => p.kind === 'cup').length, 1)
  assert.equal(next.parts.filter((p) => p.kind === 'green').length, 1)
  assert.deepEqual(find(next, 'span-2'), parts.at(-1))
  const r = path(d)
  r.toggleRedraw()
  r.beginLine(point(2, 0, 3))
  r.endLine(point(0, 0, -9))
  assert(d.revisePath(r.revision))
  assert(readPath(roundtrip(d.hole)))
  d.undo()
  assert.deepEqual(d.hole.parts, next.parts)
  const full = new Draft({
    ...emptyHole('Full'),
    parts: [...parts, ...Array.from({ length: 236 }, (_, i) => part('decor', 'plant' + i))],
  })
  const pad = path(full)
  assert.equal(pad.capacity, 3)
  pad.split()
  assert.equal(pad.plan.problem, 'limit')
  assert(!full.revisePath(pad.revision))
  pad.undo()
  pad.change({ z: -14 })
  assert(full.revisePath(pad.revision))
  assert.equal(full.hole.parts.length, 240)
})

test('The inverse refuses changed walls, raised seams, locked spans, a moved cup, branches and mixed finishes', () => {
  const h = generate({ ...recipe(), scenery: false, island: false }, 'Lock', 'h').hole
  for (const patch of [
    { walls: 0 },
    { y: 0.002 },
    { locked: true },
    { surface: 'wood' as const },
    { width: 1.9 },
    { yaw: 10 },
  ]) {
    const copy = structuredClone(h)
    Object.assign(copy.parts[1], patch)
    assert(!readPath(copy))
  }
  const cup = h.parts.find((p) => p.kind === 'cup')!
  const change = (p: Part) => (p === cup ? { ...p, x: p.x + 0.01 } : p)
  assert(!readPath({ ...h, parts: h.parts.map(change) }))
  assert(!readPath({ ...h, parts: [...h.parts, part('straight', 'stray')] }))
  assert.equal(compile(h).hole, h)
})
