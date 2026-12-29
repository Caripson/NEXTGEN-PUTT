import assert from 'node:assert/strict'
import { test } from 'node:test'
import { WATER } from '../src/course/geometry'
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
