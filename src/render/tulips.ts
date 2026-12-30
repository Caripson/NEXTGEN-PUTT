import * as T from 'three'
import { offset, point, seeded, type Point } from '../course/model'
import { type Art, tint, type Paint } from './art'
import type { Detail } from './types'

/** One prototype per variety. Each flower grows from a root on a raised bed.
 * The nearest have folded leaves, a separate stalk and overlapping petals.
 * Their feet never sway and the outer petals follow the tip of the stalk. */
function bulb(colour: T.Color, close: boolean) {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [],
    veins: number[] = [],
    flex: number[] = []
  const vertex = (p: Point, paint: Paint, across = 0, height = 0) => {
    const index = positions.length / 3,
      c = tint(paint)
    positions.push(p.x, p.y, p.z)
    colors.push(c.r, c.g, c.b)
    veins.push(across, height)
    flex.push(Math.min(0.175, p.y ** 2 * 1.68), 0)
    return index
  }
  const origin = point(),
    calyx = point(0.013, 0.317)
  // Two crossed strips stay visible from the side. The leaves curl out from
  // the root with a pale rim and a cooler, shaded central crease.
  for (const yaw of [0, 90]) {
    const a = vertex(offset(origin, yaw, -0.006), 0x25481f)
    vertex(offset(origin, yaw, 0.006), 0x446131)
    vertex(offset(calyx, yaw, -0.005), 0x698c39)
    vertex(offset(calyx, yaw, 0.005), 0x9cad52)
    indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3)
  }
  for (let i = 0; i < 3; i++) {
    const yaw = i * 137.5,
      reach = 0.164 + 0.038 * i
    const base = vertex(origin, 0x193725)
    const bend = offset(origin, yaw, reach * 0.42, 0, 0.173)
    const l = vertex(offset(bend, yaw, -0.011, -0.05), 0x749744)
    const r = vertex(offset(bend, yaw, -0.01, 0.047), 0x5f8745)
    const tip = vertex(offset(origin, yaw, reach, 0.041, 0.384 - 0.035 * i), 0xb5ca6d)
    if (close) {
      const m = vertex(bend, 0x346039)
      const shoulder = offset(origin, yaw, reach * 0.76, 0.015, 0.286 - 0.017 * i)
      const a = vertex(offset(shoulder, yaw, 0, -0.032), 0x629047)
      const b = vertex(offset(shoulder, yaw, 0, 0.038), 0x809f48)
      indices.push(base, l, m, base, m, r, l, a, m, m, a, b, m, b, r, a, tip, b)
    } else indices.push(base, l, r, l, tip, r)
  }

  const root = tint(colour, 0.29)
  const rim = colour.clone().lerp(tint(0xffedb5), 0.12).multiplyScalar(1.24)
  if (close) {
    // Three broad outer tepals wrap around three smaller ones. Vertices
    // are shared within a petal so the light follows the curve of its cup.
    for (let j = 0; j < 6; j++) {
      const inner = j % 2 === 1,
        steps = inner ? 2 : 4
      const yaw = j * 60 + Math.sin(j * 3.52) * 7
      const base = vertex(calyx, root)
      for (let row = 0; row < 3; row++) {
        const half = [62, 69, 43][row],
          radius = [0.057, 0.085, 0.077][row] * (inner ? 0.78 : 1)
        for (let k = 0; k <= steps; k++) {
          const s = (2 * k) / steps - 1
          const a = yaw + s * half + row * 5
          const height =
            [0.028, 0.087, 0.147][row] +
            0.008 * Math.cos(j * 2.15) +
            (row === 2 ? 0.017 * (inner ? 1 : 0) - 0.032 * s * s : 0)
          const r = radius * (1 - 0.126 * s * s + 0.054 * Math.sin(j * 3.1 + s))
          const shade = [0.53, 0.87, 1.02][row] + s * s * 0.16
          const tone = tint(colour, shade).lerp(rim, row === 2 ? 0.58 : 0.036 * s * s)
          const v = vertex(offset(calyx, a, r, 0, height), tone, s, height / 0.157)
          if (k === 0) continue
          if (!row) indices.push(base, v - 1, v)
          else {
            const u = v - steps - 1
            indices.push(u - 1, v - 1, u, u, v - 1, v)
          }
        }
      }
    }
    for (let i = 0; i < 6; i++) {
      const a = i * 60
      const base = vertex(offset(calyx, a, 0, 0, 0.018), 0x4c1a17)
      vertex(offset(calyx, a, 0.023, 0.007, 0.098), 0xdf8223)
      vertex(offset(calyx, a, 0.024, -0.007, 0.102), 0xffcf5a)
      indices.push(base, base + 1, base + 2)
    }
  } else {
    // In the outer rows one scalloped cup replaces the separate petals.
    const base = vertex(calyx, root),
      throat = vertex(offset(calyx, 0, 0, 0, 0.047), 0x522014)
    const n = 9
    for (let i = 0; i < n; i++) {
      const a = (i * 360) / n
      const notch = i % 3 === 0
      const belly = vertex(
        offset(calyx, a, 0.081, 0, 0.054),
        tint(colour, notch ? 0.71 : 0.93),
        notch ? 1 : 0,
        0.35,
      )
      const lip = vertex(
        offset(calyx, a + 6, notch ? 0.056 : 0.069, 0, notch ? 0.125 : 0.151),
        notch ? colour : rim,
        notch ? 1 : 0,
        notch ? 0.8 : 1,
      )
      const next = i === n - 1 ? base + 2 : belly + 2
      indices.push(base, belly, next, belly, lip, next, next, lip, next + 1, lip, throat, next + 1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setAttribute('blade', new T.Float32BufferAttribute(flex, 2))
  geo.setAttribute('petal', new T.Float32BufferAttribute(veins, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

const cultivars = [0xe53531, 0xffbb27, 0xd9135c, 0xffcfbb]

export class Tulips {
  private patches = new Map<number, T.Matrix4[]>()
  private random = seeded(245)
  private v = new T.Vector3()
  private q = new T.Quaternion()
  private r = new T.Euler()
  private size = new T.Vector3()
  constructor(private detail: Detail) {}
  /** A strip follows a row of planting holes. The soil remains when vegetation is zero. */
  row(soil: Art, p: Point, length: number, variety: number, vegetation: number, front: boolean) {
    const rnd = this.random
    const base = point(p.x, p.y - 0.042, p.z)
    soil.put('box', base, 0.984, 0.082, length, vegetation > 0.38 ? '#394c24' : '#705531')
    const shade = variety % cultivars.length
    const near = front && this.detail !== 'low'
    const spacing =
      this.detail === 'high'
        ? near
          ? 0.256
          : 0.346
        : this.detail === 'medium'
          ? near
            ? 0.32
            : 0.431
          : 0.565
    const across = near ? 3 : 2
    const count = Math.floor((length * Math.min(1.34, vegetation)) / spacing)
    if (!count) return
    const key = shade + (near ? 4 : 0)
    let rows = this.patches.get(key)
    if (!rows) {
      rows = []
      this.patches.set(key, rows)
    }
    for (let i = 0; i < count; i++)
      for (let j = 0; j < across; j++) {
        const x = p.x + ((j + 0.34 + 0.32 * rnd()) * 0.935) / across - 0.4675,
          z = p.z - length * 0.5 + (length * (i + 0.22 + 0.55 * rnd())) / count
        const h = 0.84 + 0.408 * rnd()
        const spread = (near ? 0.82 : 0.94) + 0.436 * rnd()
        this.size.set(spread, h, spread * (0.91 + 0.18 * rnd()))
        this.q.setFromEuler(this.r.set(0.343 * (rnd() - 0.5), 6.28 * rnd(), 0.419 * (rnd() - 0.5)))
        rows.push(new T.Matrix4().compose(this.v.set(x, p.y - 0.012, z), this.q, this.size))
      }
  }
  build() {
    const group = new T.Group()
    for (const [key, transforms] of this.patches) {
      const geo = bulb(tint(cultivars[key % 4]), key >= 4)
      const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
      mat.userData.meadow = true
      mat.userData.tulip = true
      const batch = new T.InstancedMesh(geo, mat, transforms.length)
      batch.receiveShadow = true
      transforms.forEach((v, i) => {
        batch.setMatrixAt(i, v)
        const tone = tint(0xffffff, 0.61 + 0.48 * this.random())
        tone.g *= 0.74 + 0.42 * this.random()
        tone.b *= 0.72 + 0.61 * this.random()
        batch.setColorAt(i, tone)
      })
      group.add(batch)
    }
    return group
  }
}
