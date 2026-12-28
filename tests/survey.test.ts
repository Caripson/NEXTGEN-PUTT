import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compile, DECK, R, WATER } from '../src/course/geometry'
import { readCourse } from '../src/course/format'
import { part, point, type Part } from '../src/course/model'
import { emptyHole } from '../src/editor/draft'
import { profile, decks, fallLines } from '../src/editor/profile'
import { Survey, surfacePoint } from '../src/editor/survey'

const lane = (parts: Part[]) => compile({ ...emptyHole('Survey'), parts })
const krabi = () => compile(readCourse(readFileSync('public/holes/krabi.ngputt.json', 'utf8')).holes[0])

test('The cross section measures landings and gaps exactly, even when narrower than a pixel', () => {
  const a = point(0, 0, -1),
    b = point(0, 0, -7)
  const c = lane([
    { ...part('straight', '1'), length: 3.333 },
    { ...part('straight', '2', 0, -3.35), length: 5 },
  ])
  for (const cut of [profile(c, a, b), profile(c, b, a)]) {
    assert.equal(cut.length, 6)
    assert.equal(cut.gaps.length, 1)
    assert.ok(Math.abs(cut.gap - 0.017) < 1e-6)
    assert.equal(cut.low, WATER)
  }
  assert.equal(profile(c, a, a).length, 0)
})

test('Height, clearance and surface are determined separately for both lanes of a crossing', () => {
  const c = lane([
    { ...part('straight', 'bed'), surface: 'felt', rise: 0.4 },
    { ...part('bridge', 'fly', -2, -2, 1.5, 90), length: 4, width: 1, surface: 'wood' },
    { ...part('sand', 'trap', 0, -2, 0.2), width: 0.6, length: 0.8 },
  ])
  const stack = decks(c, 0, -2)
  assert.equal(stack.length, 2)
  const [top, bed] = stack
  assert.equal(top.surface, 'wood')
  assert.equal(bed.surface, 'sand')
  const cut = profile(c, point(0, 0, -1), point(0, 0, -3))
  assert.ok(cut.patches.length > 0 && cut.patches.every((q) => q.id === 'bed' && q.paint === 'sand'))
  assert.ok(Math.abs(cut.patches[0].start - 0.3) < 0.00001)
  assert.ok(Math.abs(cut.patches.at(-1)!.end - 0.7) < 0.00001)
  assert.ok(Math.abs(bed.clearance! - (1.5 - 0.2 - DECK)) < 1e-6)
  assert.ok(Math.abs(bed.grade - 0.1) < 1e-6)
  assert.ok(fallLines(c).some((q) => q.end.z > q.p.z && q.end.y < q.p.y))
  const probe = new Survey(c)
  probe.select(0)
  probe.move(point(0, 1.5, -2))
  assert.equal(probe.at.floor?.id, 'fly')
  probe.level(0.2)
  assert.equal(probe.at.floor?.id, 'bed')
  assert.equal(probe.cut.rise, probe.pins[1].y - 0.2)
  assert.ok(Math.abs(probe.eye.y - 0.2 - R) < 1e-6)
  const hit = surfacePoint(c, point(0, 0, -2), point(0.1, 1, -2))
  assert.ok(hit && Math.abs(hit.y - 1.5) < 1e-7 && Math.abs(hit.x - 0.15) < 1e-7)
  const below = surfacePoint(c, point(0, 0, -2), point(0, 1, -1.5), 1)
  assert.ok(below && Math.abs(below.y - 0.2 / 1.05) < 1e-6)
})

test('Section includes the rounded ends of fixed rails. Roofs show headroom without becoming a floor', () => {
  const c = lane([{ ...part('straight', 'deck'), width: 2, length: 6 }, part('cave', 'grotto', 0, -3)])
  const cut = profile(c, point(0, 0, -0.5), point(0, 0, -5.5))
  assert.ok(cut.slices.some((v) => v.roof))
  assert.equal(cut.gaps.length, 0)
  assert.ok((decks(c, 0, -3)[0].clearance ?? 0) > 0.6)
  const cross = profile(c, point(-2, 0, -1), point(2, 0, -1))
  assert.equal(cross.rails.length, 2)
  assert.ok(cross.rails.every((w) => Math.abs((w.end - w.start) * 4 - 2 * c.walls[0].radius) < 1e-5))
  const end = profile(c, point(-2, 0, 0.01), point(2, 0, 0.01))
  assert.equal(end.rails.length, 2)
  assert.ok(end.rails[0].end - end.rails[0].start < cross.rails[0].end - cross.rails[0].start)
})

test('A cancelled survey and a tee preview never edit Krabi. Dropouts cannot become starts', () => {
  const c = krabi(),
    original = structuredClone(c.hole),
    s = new Survey(c)
  assert.ok(s.cut.gap > 1)
  const start = [...s.pins]
  s.begin(1)
  s.move(point(59, 0, 50))
  assert.equal(s.at.floor, undefined)
  assert.equal(s.marker('tee'), undefined)
  assert.equal(s.fault, 'outside')
  s.end(true)
  assert.deepEqual(s.pins, start)
  assert.ok(s.look(true))
  assert.equal(s.heading, c.tee.yaw)
  assert.equal(s.eye.y, c.tee.y + R)
  s.heading = 398
  assert.equal(s.marker('tee')?.next.yaw, 38)
  s.seek(1)
  assert.equal(s.marker('tee'), undefined)
  assert.equal(s.fault, 'tooClose')
  s.swap()
  assert.equal(s.progress, 0)
  assert.deepEqual(s.at.p, start[1])
  assert.deepEqual(c.hole, original)
})
