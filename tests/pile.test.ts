import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compile, CUP, floorAt, patchAt, planeY, R, type Course } from '../src/course/geometry'
import { part, point, type Point } from '../src/course/model'
import { template } from '../src/editor/templates'
import { PilePatch } from '../src/render/surfaces/pile'
import { teeSpan } from '../src/render/surfaces/ground'

function seed(patch: PilePatch, course: Course, focus: Point) {
  const size = patch.seed(course, focus)
  const { roots, bed } = patch
  assert(size <= roots.count && roots.count <= 129 ** 2)
  return Array.from({ length: size }, (_, i) => ({
    x: roots.getX(i),
    y: roots.getY(i),
    z: roots.getZ(i),
    tone: roots.getW(i),
    dx: bed.getX(i),
    dz: bed.getY(i),
    rough: bed.getZ(i),
    spin: bed.getW(i),
  }))
}

test('Close fibres stay fixed under a moving camera and leave both brass markers and the cup open', () => {
  const h = template('Nap', 'line')
  const c = compile(h),
    span = teeSpan(c)
  for (const fine of [true, false]) {
    const patch = new PilePatch(fine)
    const a = seed(patch, c, point(0, R, 0))
    const b = seed(patch, c, point(-0.38, R, -0.8))
    assert(a.length > 1800)
    const shared = ({ x, z }: Point) => Math.abs(z) < 1 && Math.abs(x) < 1
    assert.deepEqual(a.filter(shared), b.filter(shared))
    for (const { x, z } of a) assert(Math.hypot(Math.abs(x) - span, z) >= 0.07299)
    const cup = seed(patch, c, point(c.cup.x, R, c.cup.z))
    assert(cup.length > 1100)
    for (const { x, z } of cup) assert(Math.hypot(x - c.cup.x, z - c.cup.z) > CUP + 0.0189)
  }
})
test('The pile follows the actual face and omits the sand and water draped on a banked hill', () => {
  const h = template('Crest', 'line')
  h.parts[1] = { ...h.parts[1], kind: 'hill', height: 0.32, bank: 0.11, rise: 0.08 }
  for (const kind of ['sand', 'water'] as const) {
    h.parts.push({
      ...part(kind, kind, kind === 'sand' ? -0.53 : 0.42, -1.03, 0.31),
      drape: true,
      width: 0.59,
      length: 1.55,
    })
  }
  const c = compile(h),
    patch = new PilePatch(true)
  const bank = seed(patch, c, point(0, 0.35 + R, -1))
  assert(bank.some((root) => Math.abs(root.dx) > 0.1))
  for (const root of bank) {
    const { x, y, z } = root
    const f = floorAt(c, x, z)
    assert(f)
    assert(Math.abs(planeY(f, x, z) - y) < 1e-6)
    assert(Math.abs(f.dx - root.dx) < 1e-6)
    assert(Math.abs(f.dz - root.dz) < 1e-6)
    assert(!patchAt(c, x, y, z))
  }
  assert.equal(c.coatings.size, 2)
  for (const [x, kind] of [
    [-0.53, 'sand'],
    [0.42, 'water'],
  ] as const) {
    const y = planeY(floorAt(c, x, -1.03)!, x, -1.03)
    assert.equal(patchAt(c, x, y, -1.03)?.kind, kind)
  }
})
test('Rough above felt changes layers on a crossing without cloning surface roots onto a wood deck', () => {
  const h = template('Layers', 'line')
  const deck = {
    ...h.parts[1],
    kind: 'bridge' as const,
    id: 'bridge',
    surface: 'rough' as const,
    y: 0.68,
  }
  h.parts.push(deck)
  const c = compile(h),
    patch = new PilePatch(false)
  const bottom = seed(patch, c, point(0, R, 0)),
    top = seed(patch, c, point(0, R + 0.68, 0))
  assert(bottom.length > 1800 && bottom.every((r) => r.rough === 0 && r.y === 0))
  assert(top.length >= bottom.length && top.every((r) => r.rough === 1 && Math.abs(r.y - 0.68) < 1e-6))
  h.parts[1].surface = 'stone'
  h.parts[h.parts.length - 1].surface = 'wood'
  assert.equal(patch.seed(compile(h), point(0, R, 0)), 0)
})
