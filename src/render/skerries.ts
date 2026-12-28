import * as T from 'three'
import { DEG, clamp, mix, seeded, type Point } from '../course/model'
import { place, tint } from './art'
import type { Detail } from './types'

/** Glacier-polished Baltic bedrock. Rings descend from a worn granite
 * crest under the sea. Planted roots use actual vertices of the mesh. */
export class Skerries {
  private positions: number[] = []
  private colours: number[] = []
  private triangles: number[] = []
  constructor(private detail: Detail) {}
  add(p: Point, radius: number, settled: boolean, seed: number, stretch = 0.79) {
    const far = radius > 8
    const light = this.detail === 'low'
    const n = far ? (light ? 19 : 34) : light ? 33 : this.detail === 'high' ? 88 : 63
    const rows = far ? (light ? 6 : 12) : light ? 12 : this.detail === 'high' ? 31 : 22
    const rnd = seeded(seed)
    const phase = rnd() * 6.28,
      angle = 0.3 + rnd() * 0.58
    const rose = tint('#ab8a7b'),
      blue = tint('#747a7c')
    const centre = this.positions.length / 3
    const summit = Math.min(3.21, radius * (0.17 + 0.188 * rnd()))
    const sample = (a: number, v: number) => {
      const curve = 1 + 0.051 * Math.sin(3 * a + phase) - 0.059 * Math.cos(5 * a - phase)
      const x = Math.sin(a) * v * curve
      const z = -Math.cos(a) * v * curve
      const sx = x * Math.cos(angle) - z * Math.sin(angle),
        sz = z * Math.cos(angle) + x * Math.sin(angle)
      const vein = 2.85 * sz + 0.32 * sx + Math.sin(sx * 3.23 + phase) * 0.103
      const seam = Math.pow(Math.max(0, Math.cos(vein * Math.PI * 2)), 5)
      const crown = 0.531 + 0.096 * Math.sin(3.55 * sx + phase) + 0.089 * Math.sin(sz * 5.2 + phase)
      const line = 0.25 * Math.cos(sx * 4.07 + 0.4) - 0.46 * sz
      const erosion =
        0.04 * Math.sin(14.69 * sx + phase) * Math.cos(14.72 * sz) +
        0.024 * Math.sin(sx * 22.4 + sz * 11.83)
      const depth = 1.16 * v ** 3.8 + 0.16 * v ** 12
      const h = summit * (crown + line * 0.39 + erosion - 0.093 * seam - depth) + 0.086
      const quay = clamp((z - 0.014) * 4, 0, 1) * clamp((0.69 - Math.abs(x - 0.086)) * 5, 0, 1)
      const dock = settled ? Math.min(h, mix(h, 0.39, quay)) : h
      const o = place(p, x * radius, dock, z * radius * stretch)
      const pigment = rose
        .clone()
        .lerp(blue, clamp((sx + 1) * 0.34 + 0.31 * Math.sin(vein * 6.28), 0, 1))
      pigment.multiplyScalar(0.84 + 0.19 * Math.sin(13.71 * vein + phase) + 0.22 * rnd() - 0.38 * seam)
      this.positions.push(o.x, o.y, o.z)
      this.colours.push(pigment.r, pigment.g, pigment.b)
    }
    const index = (i: number, j: number) =>
      j === 0 ? centre : centre + 1 + (j - 1) * n + (((i % n) + n) % n)
    sample(0, 0)
    for (let j = 1; j <= rows; j++) {
      for (let i = 0; i < n; i++) {
        sample((2 * Math.PI * i) / n, j / rows)
        const a = index(i, j - 1),
          b = index(i + 1, j - 1),
          c = index(i + 1, j),
          d = index(i, j)
        this.triangles.push(a, c, d)
        if (j > 1) this.triangles.push(a, b, c)
      }
    }
    return (bearing: number, distance: number) => {
      const i = Math.round(((bearing * DEG) / (2 * Math.PI)) * n)
      const j = Math.round(clamp(distance, 0, 1) * rows)
      const k = index(i, j) * 3,
        v = this.positions
      return { x: v[k], y: v[k + 1], z: v[k + 2] }
    }
  }
  build() {
    const geo = new T.BufferGeometry()
    geo.setIndex(this.triangles)
    geo.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.colours, 3))
    geo.computeVertexNormals()
    const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
    mat.userData.finish = 'skerry'
    const mesh = new T.Mesh(geo, mat)
    mesh.receiveShadow = true
    return mesh
  }
}
