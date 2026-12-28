import * as T from 'three'
import { DECK, WATER, floorAt, type Course } from '../course/geometry'
import { blend, clamp, distance, type Point } from '../course/model'
import { tint } from './art'
import type { Detail } from './types'

interface Edge {
  a: Point
  b: Point
  nx: number
  nz: number
  length: number
}

const key = (p: Point) =>
  Math.round(p.x * 10000) + '/' + Math.round(p.z * 10000) + '/' + Math.round(p.y * 10000)

/** Remove internal diagonals, rough-strip seams and matched sockets.
 * Derive the outside from the third vertex, independent of winding. */
function boundary(c: Course) {
  const edges = new Map<string, Edge>()
  const add = (a: Point, b: Point, t: Point) => {
    const ka = key(a),
      kb = key(b)
    if (ka === kb) return
    const id = ka < kb ? ka + '|' + kb : kb + '|' + ka
    if (edges.delete(id)) return
    const length = distance(a, b)
    if (length < 0.0001) return
    const u = (b.z - a.z) / length,
      v = (a.x - b.x) / length
    const sign = u * (t.x - a.x) + v * (t.z - a.z) < 0 ? 1 : -1
    edges.set(id, { a, b, nx: u * sign, nz: v * sign, length })
  }
  for (const { a, b, c: third, owner, roof } of c.faces) {
    if (roof || owner.kind === 'bridge' || Math.max(a.y, b.y, third.y) < WATER + DECK + 0.06) continue
    add(a, b, third)
    add(b, third, a)
    add(third, a, b)
  }
  return [...edges.values()]
}

/** A continuous eroded coast around the actual course footprint. All levels
 * meet the water, including the radial green. At overpasses omit the columns
 * on either side of the lower lane instead of filling the space beneath it. */
export function escarpment(c: Course, detail: Detail) {
  const edges = boundary(c)
  const corners = new Map<string, { x: number; z: number }>()
  let perimeter = 0
  for (const { a, b, nx, nz, length } of edges) {
    perimeter += length
    for (const p of [a, b]) {
      const id = key(p)
      const t = corners.get(id) ?? { x: 0, z: 0 }
      t.x += nx
      t.z += nz
      corners.set(id, t)
    }
  }
  const positions: number[] = [],
    colours: number[] = [],
    indices: number[] = []
  const lattice = new Map<string, number>()
  const high = detail === 'high',
    low = detail === 'low'
  const columns = low ? 500 : high ? 2400 : 1300
  const spacing = Math.max(perimeter / columns, low ? 0.324 : high ? 0.083 : 0.168)
  const levels = low ? 11 : high ? 29 : 19
  const capacity = columns + (low ? 1400 : 2700)
  const base = WATER - 0.473
  const dry = c.hole.conditions.place === 'wadi'
  const basalt = tint(dry ? 0xb55a35 : 0x70685d),
    rust = tint(dry ? 0xe79665 : 0xb16e48),
    moss = tint(0x567138)
  const vegetation = dry ? 0 : Math.min(1, c.hole.conditions.vegetation)
  const column = (p: Point, nx: number, nz: number) => {
    const id = key(p),
      cached = lattice.get(id)
    if (cached !== undefined) return cached
    if (lattice.size >= capacity) return -1
    const normal = corners.get(id)
    if (normal) {
      const n = Math.hypot(normal.x, normal.z)
      if (n > 0.15) {
        nx = normal.x / n
        nz = normal.z / n
      }
    }
    const y = p.y - DECK - 0.013,
      h = y - base
    lattice.set(id, -1)
    if (y <= WATER || floorAt(c, p.x, p.z, y - 0.354)) return -1
    const spread = clamp(h * 0.22, 0.19, 1.58)
    if (p.y - c.bounds.minY > 0.484) {
      for (let d = -0.12; d < spread * 1.52; d += 0.22) {
        const x = p.x + nx * d,
          z = p.z + nz * d
        for (const lateral of [-0.141, 0.141])
          if (floorAt(c, x + nz * lateral, z - nx * lateral, y - 0.354)) return -1
      }
    }
    const start = positions.length / 3
    lattice.set(id, start)
    const { x, z } = p
    const ledge = 0.5 + 0.5 * Math.cos(x * 2.7 - z * 0.41 + 1.75 * Math.sin(z * 1.4 + x * 0.592))
    const fold = 0.5 + 0.5 * Math.sin(2.56 * x + 4.38 * z + 0.82 * Math.sin(z * 2.39))
    const cap = 0.23 * fold + 0.26 * ledge + 0.48
    const notch = 0.57 * Math.cos(4.13 * x - 6.15 * z) + 0.31 * Math.sin(15.84 * x + 7.13 * z)
    for (let b = 0; b <= levels; b++) {
      const v = b / levels,
        up = 1 - v
      const phase = (x * 3.1 + z * 2.4) * 0.26 + v * 1.831
      const striation = Math.sin(49 * v + phase * 1.75 + 2.49 * ledge + 1.73 * notch)
      const flute =
        0.5 + 0.5 * Math.cos(14.55 * x + 10.14 * z + 0.539 * phase + Math.sin(17.2 * v + phase) * 0.251)
      const bend = 0.52 * Math.cos(phase * 6.86) + 0.48 * Math.sin(v * 41 + x * 9.3 + z * 14.64)
      const taper = Math.min(1, up * 9.4)
      const lip = 0.287 * Math.exp(-286 * (v - 0.883) ** 2)
      const r =
        spread *
          (0.306 +
            0.621 * up ** 2 +
            lip +
            0.199 * notch +
            0.071 * striation +
            0.052 * flute +
            0.064 * bend) *
          cap *
          taper -
        0.066
      const ly = base + v * h + 0.091 * (notch + bend * 0.383) * Math.sin(v * Math.PI) * Math.min(1, h)
      positions.push(x + nx * r, ly, z + nz * r)
      const bands = 0.5 + 0.5 * Math.sin(22 * v + phase * 1.19 + 0.38 * fold)
      const stain = clamp((v - 0.42 + notch * 0.182 + ledge * 0.34) * 1.48, 0, 1)
      const growth =
        vegetation *
        Math.min(stain, clamp((0.55 * flute + 0.88 * ledge + v * 0.317 - 1.11) * 1.82, 0, 1))
      const stone = basalt
        .clone()
        .lerp(rust, 0.438 * bands)
        .lerp(moss, growth)
      const occlusion =
        (0.687 + 0.159 * striation + 0.306 * flute + 0.11 * bend + 0.188 * notch) *
        (b === levels ? 0.34 : 1)
      const shade = clamp(occlusion, 0.19, 1.31)
      colours.push(stone.r * shade, stone.g * shade, stone.b * shade)
    }
    return start
  }
  for (const edge of edges) {
    const { a, b, nx, nz } = edge
    const n = Math.ceil(edge.length / spacing)
    let prev = -1
    for (let j = 0; j <= n; j++) {
      const i = column(blend(a, b, j / n), nx, nz)
      if (i !== -1 && prev !== -1) {
        const outward = (b.z - a.z) * nx - (b.x - a.x) * nz > 0
        const l = outward ? prev : i,
          r = outward ? i : prev
        for (let s = 0; s < levels; s++)
          indices.push(l + s, l + s + 1, r + s, r + s, l + s + 1, r + s + 1)
      }
      prev = i
    }
  }
  if (!indices.length) return new T.Group()
  const geo = new T.BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colours, 3))
  geo.computeVertexNormals()
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  mat.userData.finish = dry ? 'sandstone' : 'rock'
  const mesh = new T.Mesh(geo, mat)
  mesh.name = dry ? 'Valley foundation' : 'Atlantic escarpment'
  mesh.receiveShadow = true
  mesh.castShadow = !low
  return mesh
}
