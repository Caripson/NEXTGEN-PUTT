import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { compile, floorAt, planeY } from '../src/course/geometry'
import { originalIds, part, seeded, type Point } from '../src/course/model'
import { deckBoundary, exposedDeck } from '../src/render/surfaces/deck'
import { lane, original } from './helpers'

function perimeter(deck: ReturnType<typeof exposedDeck>) {
  return deckBoundary(deck).reduce((sum, [a, b]) => sum + Math.hypot(a.x - b.x, a.z - b.z), 0)
}

const cross = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)

test('Only the first paint shows on a shared plane, while a bridge keeps both decks', () => {
  const slab = (id: string, x: number, height: number) => ({
    ...part('straight', id, x, 0, height),
    length: 5,
    width: 4,
  })
  const level = slab('extension', 2, 0)
  const c = lane({ length: 5 }, [
    { ...level, z: 1 },
    { ...slab('copy', 0, 0), z: 1 },
    { ...slab('bridge', 0, 2), z: 1 },
  ])
  const before = JSON.stringify(c.faces)
  const area = new Map<string, number>()
  for (const { a, b, c: p, face } of exposedDeck(c)) {
    const id = face.owner.id
    area.set(id, (area.get(id) ?? 0) + Math.abs(cross(a, b, p)) * 0.5)
  }
  assert.equal(area.size, 3)
  assert.equal(area.get('mat'), 20)
  assert.equal(area.get('extension'), 10)
  assert.equal(area.get('bridge'), 20)
  assert.equal(perimeter(exposedDeck(c)), 40)
  assert.equal(JSON.stringify(c.faces), before)
})

test('Where a narrow bridge meets a wide deck, only the outside gets a fascia', () => {
  const c = lane({ length: 5, width: 4 }, [
    { ...part('straight', 'narrow', 0, -4), length: 5, width: 2 },
  ])
  assert.equal(perimeter(exposedDeck(c)), 28)
})

test('All original fairways retain the surface the ball rolls on exactly once', () => {
  const random = seeded(457)
  for (const id of originalIds) {
    const c = compile(original(id))
    const deck = exposedDeck(c).filter((t) => !t.face.roof)
    const area = deck.reduce((sum, t) => sum + Math.abs(cross(t.a, t.b, t.c)), 0)
    const outline = deckBoundary(deck).reduce((sum, [a, b]) => sum + a.x * b.z - a.z * b.x, 0)
    assert.ok(Math.abs(area - outline) < 1e-4, id)
    for (const { a, b, c: p, face } of deck) {
      assert.ok(cross(a, b, p) * cross(face.a, face.b, face.c) > 0, id)
      for (const q of [a, b, p]) assert.ok(Math.abs(planeY(face, q.x, q.z) - q.y) < 1e-6, id)
    }
    for (const f of c.faces) {
      if (f.roof) continue
      // Interior samples of the original triangles also cover the small
      // slivers around curved approaches and between adjoining straights.
      for (let i = 0; i < 4; i++) {
        const a = random(),
          b = (1 - a) * random()
        const x = f.a.x * a + f.b.x * b + f.c.x * (1 - a - b),
          z = f.a.z * a + f.b.z * b + f.c.z * (1 - a - b)
        const y = planeY(f, x, z)
        const owner = floorAt(c, x, z, y + 1e-7)
        assert.ok(owner, id)
        const q = { x, y, z }
        const hits = deck.filter((t) => {
          if (Math.abs(planeY(t.face, x, z) - y) > 1e-7) return false
          const a = cross(t.a, t.b, q),
            b = cross(t.b, t.c, q),
            d = cross(t.c, t.a, q)
          return a * b > 0 && a * d > 0
        })
        assert.equal(hits.length, 1, id + ' ' + f.owner.id + ' at ' + x + ', ' + z)
        assert.equal(hits[0].face.owner.id, owner.owner.id, id)
      }
    }
  }
})
