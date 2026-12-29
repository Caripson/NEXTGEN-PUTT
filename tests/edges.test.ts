import assert from 'node:assert/strict'
import { test } from 'node:test'
import { part, point, distance, offset, type Point, type Kind } from '../src/course/model'
import { compile, trackSection } from '../src/course/geometry'
import { validate } from '../src/course/validate'
import { readCourse } from '../src/course/format'
import { envelope } from '../src/course/model'
import { graduations, planScale } from '../src/editor/measure'
import { Draft } from '../src/editor/draft'
import { template } from '../src/editor/templates'
import { Reshape } from '../src/editor/reshape'
import { edges, dragEdge, projectEdges, hitEdge } from '../src/editor/edges'

const viewport = { left: 0, right: 900, top: 0, bottom: 750 }
const project = (p: Point) => ({ x: 450 + p.x * 26, y: 375 + p.z * 26 })

test('All thirteen direct resize tools keep the opposite edge fixed on a rotated plan', () => {
  const h = template('Resize', 'line')
  const kinds: Kind[] = [
    'straight',
    'hill',
    'bridge',
    'ramp',
    'landing',
    'tunnel',
    'cross',
    'fork',
    'rail',
    'gate',
    'water',
    'inlay',
    'sand',
  ]
  for (const kind of kinds)
    for (const yaw of [-139, 0, 47, 90]) {
      const p = { ...part(kind, 'p'), yaw }
      const course = compile({ ...h, parts: [p] })
      const plan = new Reshape(course, p)
      const handles = projectEdges(p, project, viewport)
      assert.equal(handles.length, ['rail', 'cross', 'fork'].includes(kind) ? 2 : 4)
      for (const g of handles) {
        assert.equal(hitEdge(handles, g.knob, true)?.name, g.name)
        const q = offset(g.at, g.yaw, 1.4)
        const v = dragEdge(p, g, g.at, q, false, false)
        const resized = plan.change(g.key, v.value, false, g.side)![0]
        const end = edges(resized).find((e) => e.key === g.key && e.side === g.side)!
        assert(Math.abs(end.value - g.value - 1.4) < 1e-6)
        assert(distance(end.at, q) < 1e-6)
        assert(distance(end.fixed, g.fixed) < 1e-6)
        assert.equal(end.fixed.y, g.fixed.y)
      }
    }
  assert(!edges(part('curve', 'a')).length)
  assert(!edges({ ...part('straight', 'b'), locked: true }).length)
  assert(!edges(part('tee', 'c')).length)
})

test('Both ends and both sides stay joined and replay as a single edit, including a cancel and import', () => {
  for (const index of [1, 2])
    for (const axis of ['length', 'width'] as const)
      for (const side of [-1, 1] as const) {
        const h = template('Resize', 'line')
        const d = new Draft(h)
        const source = h.parts[index]
        d.select(source.id)
        const plan = new Reshape(d.course, source)
        const old = edges(source).find((g) => g.key === axis && g.side === side)!
        d.begin()
        for (const dx of [0.1, 0.45, 0.6, 1])
          assert(d.reshape(plan.change(axis, old.value + dx, true, side)!))
        d.finish()
        assert(!validate(d.hole).some((i) => i.fatal))
        assert(distance(trackSection(d.hole.parts[1], 1).center, d.hole.parts[2]) < 1e-7)
        const serial = JSON.stringify(envelope([d.hole]))
        assert.deepEqual(readCourse(serial).holes[0].parts, d.hole.parts)
        d.undo()
        assert.deepEqual(d.hole.parts, h.parts)
        assert(!d.canUndo)
        d.redo()
        const saved = d.hole
        d.begin()
        assert(d.reshape(plan.change(axis, old.value + 2, true, side)!))
        d.finish(true)
        assert.deepEqual(d.hole, saved)
      }
})

test('Hit the whole side, leave the middle free and dock to aligned sockets at the same height only', () => {
  const h = template('Dock', 'line')
  const [, , next] = h.parts
  const p = h.parts[1]
  const grips = projectEdges(p, project, viewport)
  const g = grips.find((e) => e.name === 'length-end')!
  const side = grips.find((e) => e.name === 'width-start')!
  assert.equal(hitEdge(grips, { x: side.base.x + 2, y: side.base.y + 28 })?.name, side.name)
  assert.equal(hitEdge(grips, project(trackSection(p, 0.5).center), true), undefined)
  const reach = (up: number, yaw: number) =>
    dragEdge(
      p,
      g,
      g.at,
      offset(g.at, g.yaw, 1.97),
      true,
      false,
      compile({ ...h, parts: [p, { ...next, y: up, yaw, z: next.z - 2.013 }] }),
    )
  assert(reach(0, 0).joined)
  assert(Math.abs(reach(0, 0).value - p.length! - 2.013) < 1e-6)
  assert(!reach(0.12, 0).joined)
  assert(!reach(0, 15).joined)
  const fine = dragEdge(p, g, point(), point(0, 0, -1), true, true)
  assert(Math.abs(fine.value - g.value - 0.28) < 1e-7)
})

test('The metric plan scale matches the actual projection, clears controls and switches to centimetres', () => {
  for (const projected of [0.34, 0.88, 2, 7, 9.1, 17, 28.5, 50, 91, 112, 117, 344, 796]) {
    const bar = planScale(viewport, projected)!
    assert(Math.abs(bar.pixels / projected - bar.metres) < 1e-10)
    assert(bar.pixels <= 116 && bar.pixels > 44)
    assert(bar.x >= viewport.left && bar.x + bar.pixels <= viewport.right && bar.y < viewport.bottom)
    const right = planScale(viewport, projected, [bar])!
    assert(right.x > bar.x + bar.pixels)
    assert(!planScale(viewport, projected, [bar, right]))
  }
  assert.equal(planScale(viewport, 105)?.label, '1 m')
  assert.equal(planScale(viewport, 120)?.label, '50 cm')
  assert(!planScale({ ...viewport, bottom: 180 }, 56))
  assert(!planScale(viewport, Infinity))
  assert(!planScale(viewport, 0))
})

test('Metric edge ticks stay on the measured lane and clear both grips', () => {
  assert.deepEqual(graduations(4, 69), [])
  const marks = graduations(5.1, 375)
  assert.deepEqual(
    marks.filter((t) => t.major).map((t) => t.metres),
    [1, 2, 3, 4],
  )
  for (const size of [0.1, 0.45, 1.1, 2.4, 6, 9, 24, 46, 99]) {
    for (const span of [89, 117, 233, 721, 1880]) {
      const ticks = graduations(size, span)
      assert(ticks.length <= 96)
      let end = 0
      for (const tick of ticks) {
        assert(Math.abs(tick.t * size - tick.metres) < 1e-7)
        assert(tick.t * span >= 10 && (1 - tick.t) * span >= 14)
        assert((tick.t - end) * span >= 7.4999)
        end = tick.t
      }
    }
  }
})
