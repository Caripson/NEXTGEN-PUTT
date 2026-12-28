import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compile, contains, floorAt, patchAt, planeY, socketsFor } from '../src/course/geometry'
import {
  defaults,
  distance,
  envelope,
  offset,
  part,
  point,
  seeded,
  type Part,
} from '../src/course/model'
import {
  contourMesh,
  inPatch,
  knots,
  outline,
  toContourLocal,
  toContourWorld,
  validContour,
} from '../src/course/contour'
import { area, inside, simple, triangulate } from '../src/course/triangulate'
import { readCourse, writeCourse } from '../src/course/format'
import { validate } from '../src/course/validate'
import { lane } from './helpers'

const fork = [
  [-0.5, 0.5],
  [0.5, 0.5],
  [0.5, -0.5],
  [0.18, -0.5],
  [0.18, 0.08],
  [-0.18, 0.08],
  [-0.18, -0.5],
  [-0.5, -0.5],
].map(([x, z]) => ({ x, z }))
const custom = (change: Partial<Part> = {}): Part => ({
  ...part('contour', 'field'),
  width: 7,
  length: 9,
  outline: fork,
  ...change,
})
const hole = (green: Part) => ({
  id: 'crest',
  name: 'Crest',
  par: 3,
  conditions: defaults(),
  revision: 1,
  parts: [part('tee', 'start', -2.6, -2.36), green, part('cup', 'end', 2.52, -2.36)],
})
test('simple freeform outline accepts a concave loop and straight joints, rejects crossed or overlapping edges', () => {
  const collinear = [...fork.slice(0, 1), { x: 0, z: 0.5 }, ...fork.slice(1)]
  assert.ok(simple(collinear))
  assert.equal(triangulate(collinear).length, collinear.length - 2)
  assert.ok(!simple([...fork, fork[0]]))
  assert.ok(!simple([fork[0], fork[2], fork[1], fork[7]]))
  assert.ok(!simple([...fork.slice(0, 2), { x: 0, z: 0.5 }, ...fork.slice(2)]))
  assert.ok(inside(fork, 0.18, -0.48))
  assert.ok(inside(fork, 0.29, -0.39))
  assert.ok(!inside(fork, 0, -0.17))
  assert.ok(!inside(fork, 0.52, 0.33))
})
test('collision, attachment and reflected footprints use the actual contour, including the cut-out', () => {
  const field = custom({ outline: fork.map((q, i) => ({ ...q, rail: i !== 3 })) })
  assert.deepEqual(validate(hole(field)), [])
  for (const mirror of [false, true])
    for (const yaw of [-139, 0, 45, 91]) {
      const p = { ...field, x: 3.47, z: -5.2, y: 0.2, yaw, mirror }
      const c = compile(hole(p))
      const [exit] = socketsFor(p)
      assert.equal(c.sockets.length, 1)
      assert.equal(c.walls.length, 7)
      assert.ok(Math.abs(exit.width - 5.22) < 1e-8)
      const front = offset(exit, exit.yaw, 0.04)
      const back = offset(exit, exit.yaw, -0.04)
      assert.equal(floorAt(c, front.x, front.z), undefined)
      assert.ok(floorAt(c, back.x, back.z))
      for (const q of [point(0.01, 0, -0.26), point(0.324, 0, 0.131), point(0.37, 0, -0.265)]) {
        const world = toContourWorld(p, q)
        const local = toContourLocal(p, world.x, world.z)
        assert.ok(Math.hypot(q.x - local.x, q.z - local.z) < 1e-8)
        const hit = inside(fork, q.x, q.z)
        assert.equal(!!floorAt(c, world.x, world.z), hit)
        const sand = { ...p, kind: 'sand' as const, outline: fork }
        assert.equal(inPatch(sand, world.x, world.z), hit)
        const patch = lane({}, [sand])
        assert.equal(!!patchAt(patch, world.x, world.y, world.z), hit)
      }
    }
})

test('custom hills and depressions have watertight shared edges, real inclines and a flat rim', () => {
  const rnd = seeded(9483)
  for (let turn = 0; turn < 28; turn++) {
    const mounds = [
      { x: 0, z: 0, height: 0.45, radius: 1.55 },
      { x: 0, z: 0.32, height: -0.223, radius: 1 },
    ]
    if (turn > 1)
      for (let k = 0; k < turn % 5; k++)
        mounds.push({
          x: rnd() * 0.65 - 0.325,
          z: rnd() * 0.41 - 0.24,
          height: rnd() * 0.77 - 0.39,
          radius: 0.35 + 2.18 * rnd(),
        })
    const p = { ...part('contour', 'court'), yaw: turn * 13, mirror: turn % 2 === 1, mounds }
    assert.ok(validContour(p))
    const { points, triangles, boundary } = contourMesh(p)
    const edges = new Map<string, number>()
    const mark = (a: number, b: number) => Math.min(a, b) + '-' + Math.max(a, b)
    let size = 0
    for (const [a, b, c] of triangles) {
      const patch = [points[a], points[b], points[c]]
      const signed = area(patch)
      assert.ok(signed < 0)
      size -= signed
      for (const [u, v] of [
        [a, b],
        [b, c],
        [c, a],
      ]) {
        const id = mark(u, v)
        edges.set(id, (edges.get(id) ?? 0) + 1)
      }
    }
    assert.ok(Math.abs(size - Math.abs(area(outline(p)))) < 1e-7)
    const rim = new Set(knots(p).map((_, i) => mark(i, (i + 1) % boundary)))
    for (const [id, n] of edges) assert.equal(n, rim.has(id) ? 1 : 2)
    for (const k of rim) assert.ok(edges.has(k))
    const course = compile(hole(p))
    assert.ok(course.faces.some((f) => f.dx > 0.1))
    for (const q of points) {
      const f = floorAt(course, q.x, q.z)
      assert.ok(f)
      assert.ok(Math.abs(planeY(f, q.x, q.z) - q.y) < 0.00001)
    }
    if (!turn) {
      const centre = floorAt(course, 0, 0)!
      assert.ok(Math.abs(planeY(centre, 0, 0) - 0.45) < 1e-7)
      const pit = floorAt(course, 0, 1.92)!
      assert.ok(Math.abs(planeY(pit, 0, 1.92) + 0.223) < 1e-7)
      const slope = course.faces.filter((f) => contains(f, 0.42, 0.13))
      assert.ok(slope.some((f) => f.dx < 0))
      assert.ok(points.some((p) => distance(p, point()) < 0.01))
    }
  }
})

test('course files bound custom outlines, knot count and mound placement and preserve edits exactly', () => {
  const green = custom({ mounds: [{ x: 0, z: 0.3, radius: 1.42, height: 0.26 }] })
  const data = envelope([hole(green)])
  assert.deepEqual(readCourse(writeCourse(data)), data)
  const fails = (patch: Partial<Part>) =>
    assert.throws(() => readCourse(JSON.stringify(envelope([hole({ ...green, ...patch })]))))
  fails({ outline: [...fork, fork[0]] })
  fails({ kind: 'decor' })
  fails({ kind: 'water' })
  fails({ mounds: [{ x: 0, z: -0.2, radius: 1, height: 0.1 }] })
  fails({ mounds: Array(7).fill(green.mounds![0]) })
  fails({ outline: fork.map((v, i) => (i === 1 ? { ...v, x: 0.501 } : v)) })
  fails({ outline: fork.map((v, i) => (i === 1 ? { ...v, src: 'https://example.com/' } : v)) })
  fails({ outline: Array(49).fill(fork[0]) })
  fails({ outline: fork.slice(0, 2) })
})

test('paint adheres to just one physical layer, including the slope directly under a bridge', () => {
  const hill = { ...part('hill', 'hill', 0, 2), height: 0.48, length: 4, width: 4 }
  const bridge = { ...part('bridge', 'bridge', 0, 2, 2), width: 3 }
  const sand = { ...part('sand', 'trap'), drape: true, width: 3, length: 3 }
  const stamp = () => compile({ ...hole(hill), parts: [hill, sand, bridge] })
  let c = stamp()
  assert.equal(c.coatings.get('trap')?.id, 'hill')
  for (const z of [-1.25, 0, 0.68, 1.14]) {
    const y = planeY(floorAt(c, 0, z, 1)!, 0, z)
    assert.equal(patchAt(c, 0, y, z)?.id, 'trap')
    assert.equal(patchAt(c, 0, 2, z), undefined)
  }
  sand.y = 1.96
  c = stamp()
  assert.equal(c.coatings.get('trap')?.id, 'bridge')
  assert.equal(patchAt(c, 0, 2, 0)?.id, 'trap')
  assert.equal(patchAt(c, 0, 0.48, 0), undefined)
  sand.z = 10
  assert.ok(validate(stamp().hole).some((i) => i.key === 'support' && i.id === 'trap'))
})
