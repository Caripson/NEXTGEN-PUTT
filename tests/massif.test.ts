import assert from 'node:assert/strict'
import { test } from 'node:test'
import { WATER } from '../src/course/geometry'
import { environments } from '../src/render/environments'
import { Relief } from '../src/render/relief'
import { point, seeded } from '../src/course/model'
import { disposeTree } from '../src/render/art'
import * as T from 'three'
import { massif } from '../src/render/massif'

const b = { minX: -137, maxX: 67, minZ: -50, maxZ: -43 }
for (const place of ['lofoten', 'highlands', 'bled'] as const) {
  test(
    place + ' ridges close position, colour and normals outside the Studio rectangle at both settings',
    () => {
      for (const high of [false, true])
        for (const far of [false, true]) {
          const m = massif(b, high, place, far),
            g = m.geometry
          const { position, normal, color } = g.attributes
          let columns = 1
          while (
            columns < position.count &&
            (position.getX(columns) !== position.getX(0) || position.getZ(columns) !== position.getZ(0))
          )
            columns++
          columns++
          const rows = position.count / columns
          assert(Number.isInteger(rows) && rows >= 10)
          assert(g.index && g.index.count <= (high ? 171000 : 39000))
          let peak = 0
          for (let j = 0; j < position.count; j++) {
            const x = position.getX(j),
              z = position.getZ(j),
              y = position.getY(j)
            assert(x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ)
            assert(normal.getY(j) > 0, 'outward winding at ' + j)
            assert(Number.isFinite(y))
            assert(color.getX(j) >= 0 && color.getY(j) >= 0 && color.getY(j) <= 1)
            if (j < columns || j >= position.count - columns) assert(y < WATER)
            peak = Math.max(peak, y)
            if (j % columns === 0)
              for (const data of [position, normal, color]) {
                const end = j + columns - 1
                assert.equal(data.getX(j), data.getX(end))
                assert.equal(data.getY(j), data.getY(end))
                assert.equal(data.getZ(j), data.getZ(end))
              }
          }
          assert(peak > (far ? 11 : 4))
          m.material.dispose()
          g.dispose()
        }
    },
  )
}

test('The erosion field is local to the places that use it, with themed rock in a single batch', () => {
  for (const p of ['lofoten', 'highlands', 'bled', 'vik', 'krabi', 'wadi', 'madeira', 'rio'] as const)
    assert.equal(environments[p].ridges, true, p)
  for (const p of ['stockholm', 'singapore', 'tokyo', 'kyoto', 'kinderdijk'] as const)
    assert(!environments[p].ridges)
  for (const [shape, paint] of [
    ['crag', 'headwall'],
    ['karst', 'karst'],
    ['mesa', 'mesa'],
  ] as const) {
    for (const level of ['low', 'high'] as const) {
      const relief = new Relief(level, paint === 'karst')
      const points = Array.from({ length: 5 }, (_, i) => point(i * 30, WATER - 0.29, 2.4))
      for (const [i, p] of points.entries())
        relief.peak(shape, p, 4.6, 13.4, seeded(i * 33 + 172), 0, i % 2 === 0)
      const group = relief.build(paint)
      let cliffs = 0
      group.traverse((o) => {
        if (!(o instanceof T.Mesh) || o.material.userData.finish !== paint) return
        cliffs++
        const pos = o.geometry.getAttribute('position')
        assert(pos.array.every(Number.isFinite))
        assert(o.geometry.getAttribute('normal').array.every(Number.isFinite))
        const summits = points.map(() => -Infinity)
        for (let i = 0; i < pos.count; i++) {
          const owner = Math.round(pos.getX(i) / 30)
          summits[owner] = Math.max(summits[owner], pos.getY(i))
        }
        assert(summits.every((y) => y > 11.8 && y < 17))
      })
      assert.equal(cliffs, 1)
      disposeTree(group)
    }
  }
})

test('Loose boulders stay embedded in the rendered cliff, including beneath an overhang', () => {
  const centre = new T.Vector3(),
    nearest = new T.Vector3()
  const triangle = new T.Triangle(),
    matrix = new T.Matrix4()
  for (const shape of ['karst', 'mesa', 'crag'] as const) {
    for (const detail of ['low', 'medium', 'high'] as const) {
      const relief = new Relief(detail, shape === 'karst')
      relief.peak(shape, point(17, WATER - 0.29, -7), 4.6, 13.4, seeded(172))
      const group = relief.build('headwall')
      const wall = group.children.find((o) => o instanceof T.Mesh)
      assert(wall instanceof T.Mesh)
      const { index, attributes } = wall.geometry
      assert(index)
      let checked = 0
      group.traverse((o) => {
        if (!(o instanceof T.InstancedMesh) || o.material.userData.finish !== 'rock') return
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, matrix)
          centre.setFromMatrixPosition(matrix)
          let distance = Infinity
          for (let k = 0; k < index.count && distance > 1e-5; k += 3) {
            triangle.a.fromBufferAttribute(attributes.position, index.getX(k))
            triangle.b.fromBufferAttribute(attributes.position, index.getX(k + 1))
            triangle.c.fromBufferAttribute(attributes.position, index.getX(k + 2))
            distance = Math.min(
              distance,
              triangle.closestPointToPoint(centre, nearest).distanceTo(centre),
            )
          }
          assert(distance < 1e-5, shape + ' ' + detail + ': offset ' + distance)
          checked++
        }
      })
      assert(checked > 0)
      disposeTree(group)
    }
  }
})
