import { test } from 'node:test'
import assert from 'node:assert/strict'
import { distance, envelope, normalAngle, point, type Point } from '../src/course/model'
import { compile, socketsFor } from '../src/course/geometry'
import { readCourse, writeCourse } from '../src/course/format'
import { validate } from '../src/course/validate'
import { Navigation } from '../src/ai/navigation'
import { plan } from '../src/ai/planner'
import { nextLie, startBall, simulate } from '../src/simulation/physics'
import { shotSeed } from '../src/simulation/world'
import { Draft, emptyHole } from '../src/editor/draft'
import { Sketch } from '../src/editor/sketch'
import { fitStroke, Freehand } from '../src/editor/freehand'
import { pathDefaults, planPath } from '../src/editor/route'

const defaults = pathDefaults(true)
const curve = (fn: (u: number) => [number, number], n = 310, noise = 0.036) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const [x, z] = fn(i / n)
    return point(x + noise * Math.sin(i / 2.5), 0, z + noise * 0.64 * Math.cos(i / 1.26))
  })
const channel = (x: number) =>
  curve((t) => (t < 0.4 ? [0, -20 * t] : t < 0.6 ? [5 * x * (t - 0.4), -8] : [x, 20 * t - 20]))
const sPath = curve((t) => [2.62 * Math.sin(Math.PI * 2 * t), -13 * t])
function draw(sketch: Sketch, path: Point[]) {
  sketch.beginLine(path[0])
  for (const q of path.slice(1, -1)) sketch.stroke!.add(q)
  assert(sketch.endLine(path.at(-1)!))
}

test('A noisy, unevenly sampled stroke keeps the endpoints and offers fewer editable bends', () => {
  const counts = []
  for (const mode of ['trace', 'flow', 'simple'] as const) {
    const fit = fitStroke(sPath, defaults, 240, mode)
    const result = planPath(fit.pins, defaults)
    assert.equal(fit.ink.issue, false)
    assert.equal(result.problem, undefined)
    assert.equal(result.crossing, false)
    assert.deepEqual(fit.pins[0], sPath[0])
    assert.deepEqual(fit.pins.at(-1), sPath.at(-1))
    assert(fit.ink.error < 0.55)
    counts.push(fit.pins.length)
    const track = result.pieces.slice(1, -1)
    for (let i = 1; i < track.length; i++) {
      const a = socketsFor(track[i - 1])[1],
        b = socketsFor(track[i])[0]
      assert(distance(a, b) < 1e-8 && Math.abs(normalAngle(a.yaw - b.yaw + 180)) < 1e-8)
    }
  }
  assert(counts[0] > counts[1] && counts[1] > counts[2])
  const uneven = curve((t) => [2.62 * Math.sin(2 * Math.PI * t * t), -13 * t * t], 180, 0.014)
  assert(fitStroke(uneven, defaults, 240).ink.error < 0.37)
})

test('The width or radius suggestion is optional, reversible and never cuts a hairpin straight across', () => {
  for (const [path, kind] of [
    [channel(1.8), 'width'],
    [curve((t) => (t < 0.4 ? [0, -12.5 * t] : [(t - 0.4) * 12.5, -5 + (t - 0.4) * 5])), 'radius'],
  ] as const) {
    const s = new Sketch(compile(emptyHole('Ink')), () => {})
    draw(s, path)
    const before = s.data
    assert(s.plan.problem)
    assert(s.data.ink?.issue)
    assert.equal(s.data.options.width, 2)
    assert.equal(s.data.options.radius, 2.4)
    const change = s.data.ink.suggestion
    assert(change && change[kind] < defaults[kind])
    if (kind === 'radius') assert.equal(change.width, 2)
    s.options(change)
    assert.equal(s.plan.problem, undefined)
    assert.equal(s.data.ink?.issue, false)
    assert(s.plan.length > 9)
    s.undo()
    assert.deepEqual(s.data, before)
    s.redo()
    assert(!s.plan.problem)
  }
})

test('Retrace, compare, reshape, cancel and undo keep exactly one edit per stroke', () => {
  const s = new Sketch(compile(emptyHole('Ink')), () => {})
  draw(s, sPath)
  const first = s.data
  s.refine('simple')
  assert.equal(s.data.ink?.smoothing, 'simple')
  s.undo()
  assert.equal(s.data, first)
  s.begin(1)
  const selected = s.data
  assert.deepEqual(selected, { ...first, active: 1 })
  s.change({ x: 1.04 })
  assert(!s.data.ink)
  s.end(true)
  assert.equal(s.data, selected)
  s.toggleRedraw()
  s.beginLine(point())
  s.stroke?.add(point(1, 0, 1))
  s.end(true)
  assert(!s.stroke)
  assert.equal(s.data, selected)
  draw(s, channel(5))
  assert(!s.redraw)
  assert(s.data.ink)
  s.undo()
  assert.equal(s.data, selected)
  s.undo()
  assert.deepEqual(s.data.pins, [])
  assert(!s.canUndo)
})

test('A long gesture is bounded. An infeasible route is never silently accepted', () => {
  const stroke = new Freehand(point())
  for (let i = 0; i < 38000; i++) stroke.add(point(4 * Math.sin(i * 0.1), 0, 3 * Math.sin(i * 0.05)))
  stroke.add(point(7, 0, 14), true)
  assert(stroke.path.length <= 512)
  assert.deepEqual(stroke.path[0], point())
  assert.deepEqual(stroke.path.at(-1), point(7, 0, 14))
  for (const path of [[point(), point(0, 0, -0.7)], channel(0.55), [point(), point(0, 0, -94)]]) {
    const s = new Sketch(compile(emptyHole('Ink')), () => {})
    draw(s, path)
    assert(s.plan.problem)
    assert(s.data.ink?.issue)
  }
  assert(fitStroke(sPath, defaults, 3).ink.issue)
})

test('A whole freehand U becomes a playable sequence of ordinary parts. Master finishes it after reimport', () => {
  const d = new Draft(emptyHole('River'))
  const s = new Sketch(d.course, () => {})
  draw(s, channel(5))
  assert.equal(s.plan.problem, undefined)
  assert(d.layPath(s.plan))
  const file = writeCourse(envelope([d.hole]))
  assert(!file.includes('"ink"'))
  const h = readCourse(file).holes[0]
  assert.deepEqual(validate(h), [])
  d.undo()
  assert.equal(d.hole.parts.length, 0)
  const c = compile(h)
  const nav = new Navigation(c)
  let ball = startBall(c)
  for (let i = 0; i < 8; i++) {
    const seed = shotSeed(775, 0, i)
    const { shot } = plan(nav, { seed, ball, level: 'Master', earliest: 139, person: 1 })
    const result = simulate(c, ball, shot, seed)
    if (result.outcome === 'sunk') return
    if (result.outcome === 'stopped') ball = nextLie(result)
  }
  assert.fail('Master could not play the imported route')
})
