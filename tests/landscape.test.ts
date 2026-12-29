import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MAX_PARTS, readCourse } from '../src/course/format'
import { compile, trackSection } from '../src/course/geometry'
import { envelope, offset, part, point, originalIds } from '../src/course/model'
import { Draft, signature, emptyHole } from '../src/editor/draft'
import { Landscape, Clearance, mixes, mixNames } from '../src/editor/landscape'
import { reach, defaultsFor, clearanceAboveGround } from '../src/editor/palette'
import { template } from '../src/editor/templates'
import { original } from './helpers'

test('Paint the banks on all eighteen holes. Decorators stay clear and round-trip without changing play', () => {
  let total = 0
  for (const id of originalIds) {
    const h = original(id)
    const d = new Draft(h)
    const p = new Landscape(d.course)
    const guard = new Clearance(d.course)
    assert(p.fill(), id)
    const { added, removed } = p.result
    assert(added.length > 4, id)
    total += added.length
    for (const a of added) {
      assert.equal(a.kind, 'decor')
      assert(guard.clear(a, reach(a) + p.style.margin))
    }
    assert(d.plant(added, removed))
    const copy = readCourse(JSON.stringify(envelope([d.hole]))).holes[0]
    assert.equal(signature(copy), signature(h))
    assert(!copy.parts.some((p) => p.id.startsWith('foliage')))
    d.undo()
    assert.deepEqual(d.hole.parts, h.parts)
    assert(!d.canUndo)
  }
  assert(total > 240)
})
test('Keep the ramp landing open, and ignore all parts on erasure except scenery', () => {
  const h = template('Gap', 'jump')
  const c = compile(h)
  const guard = new Clearance(c)
  const end = trackSection(h.parts[2], 1).center
  assert(!guard.clear(offset(end, 0, 0.91), 0.15))
  assert(guard.clear(offset(end, 0, 0.91, 4), 0.15))
  const palm = { ...part('decor', 'frond'), x: 2 }
  const d = new Draft({ ...h, parts: [...h.parts, palm] })
  const p = new Landscape(d.course)
  p.style.erase = true
  p.start(point())
  p.extend(end)
  assert(p.end())
  assert.deepEqual([...p.result.removed], ['frond'])
  assert.deepEqual(p.parts, h.parts)
  p.undo()
  assert(!p.changed)
  p.redo()
  assert(p.changed)
  p.result.removed.add(h.parts[0].id)
  d.plant(p.result.added, p.result.removed)
  assert.deepEqual(d.hole.parts, h.parts)
})
test('Resample a stroke by metres. Variants replace the latest batch and cancel is transactional', () => {
  const c = compile(emptyHole('Woods'))
  const brush = (steps: number) => {
    const l = new Landscape(c)
    l.start(point(-5))
    for (let i = 1; i <= steps; i++) l.extend(point(-5 + (10 * i) / steps))
    l.end()
    return l
  }
  const a = brush(1),
    b = brush(94)
  assert.deepEqual(a.parts, b.parts)
  assert(a.total > 3)
  a.start(point(5))
  a.cancel()
  assert(!a.end())
  assert.deepEqual(a.parts, b.parts)
  a.choose('forest')
  for (let i = 0; i < 9; i++) {
    const prev = a.parts
    assert(a.vary())
    assert(!a.parts.some((p) => prev.some((q) => q.id === p.id)))
    assert(a.total <= 48)
    assert(a.parts.every((p) => (mixes.forest as readonly string[]).includes(p.decor!)))
  }
  for (let i = 0; i < 9; i++) a.undo()
  assert.deepEqual(a.parts, b.parts)
  a.undo()
  assert(!a.changed && !a.canUndo)
})
test('Every planting mix respects the shared part budget and cannot change gameplay', () => {
  const h = template('City', 'line')
  while (h.parts.length < MAX_PARTS - 1) h.parts.push(part('decor', 'object' + h.parts.length, 55, 55))
  const d = new Draft(h)
  for (const name of mixNames) {
    const l = new Landscape(d.course)
    l.choose(name)
    assert(l.fill())
    assert.equal(l.total, MAX_PARTS)
    assert(l.result.added.every((q) => (mixes[name] as readonly string[]).includes(q.decor!)))
    assert(!l.fill())
    assert.equal(signature(h), signature({ ...h, parts: l.parts }))
  }
  assert(!d.plant([part('rotor', 'invalid')], new Set()))
})

test('The studio starts with local scenery and keeps airborne props clear of the brush plane', () => {
  for (const [id, name] of [
    ['sun-vault', 'pagodas'],
    ['jade-hollow', 'cavern'],
    ['crown-keep', 'alpine'],
    ['aurora-pass', 'fjord'],
    ['neon-cascade', 'neon'],
    ['sugarloaf', 'bay'],
  ] as const) {
    const l = new Landscape(compile(original(id)))
    assert.deepEqual(l.style.palette, mixes[name], id)
  }
  for (const kind of ['balloon', 'cableCar'] as const) {
    const l = new Landscape(compile(emptyHole('Flight')))
    l.style.level = 1.15
    l.style.palette = [kind]
    const first = defaultsFor(kind)
    assert.equal(first.mount, 'none')
    const lift = clearanceAboveGround(kind)
    assert(lift >= 4)
    assert.equal(first.y, lift)
    l.start(point(-10))
    l.end()
    assert(l.result.added.length > 0)
    for (const p of l.result.added) {
      assert.equal(p.decor, kind)
      assert.equal(p.mount, 'none')
      assert.equal(p.y, l.style.level + lift)
    }
  }
})
