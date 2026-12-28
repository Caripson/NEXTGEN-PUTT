import * as T from 'three'
import { DEG, offset, type Point } from '../course/model'
import { WATER } from '../course/geometry'
import { tint, type Paint } from './art'

/** One indexed surface for all the sandbanks. Radius at the tide line and
 * surface height come from the same functions as the vegetation and foam. */
export class Strand {
  private xyz: number[] = []
  private faces: number[] = []
  private pigments: number[] = []

  bank(base: Point, radius: number, paint: Paint, near: boolean, high: boolean) {
    const phase = base.x * 0.753 + base.z * 4.29
    const sample = (yaw: number, reach: number) => {
      const a = yaw * DEG
      const d =
        Math.sin(3 * a + phase) * 0.054 +
        Math.sin(7 * a - phase) * 0.036 +
        Math.cos(11 * a + phase) * 0.017
      const drift =
        Math.sin(6 * a + phase + reach * 4) * 0.042 + Math.cos(13 * a - phase - reach * 3) * 0.022
      const v = reach ** 2.87
      const h = (WATER - base.y) * v + drift * 4 * reach * (1 - reach)
      return offset(base, yaw, radius * reach * (1 + d), 0, Math.min(0, h))
    }
    const sides = near ? (high ? 48 : 27) : 15
    const rings = near ? (high ? 11 : 7) : 4
    const start = this.xyz.length / 3
    const add = (p: Point, light: number) => {
      this.xyz.push(p.x, p.y, p.z)
      const rgb = tint(paint, light)
      this.pigments.push(rgb.r, rgb.g, rgb.b)
    }
    add(base, 0.756)
    for (let i = 1; i <= rings; i++) {
      const reach = (i / rings) * 1.12
      const row = start + 1 + (i - 1) * sides
      for (let j = 0; j < sides; j++) {
        const p = sample((j * 360) / sides, reach)
        add(p, 0.76 + reach * 0.22 + 0.067 * Math.sin(p.x * 3.1 - p.z * 7.7))
        const b = row + j,
          c = row + ((j + 1) % sides)
        if (i === 1) this.faces.push(start, c, b)
        else this.faces.push(b - sides, c, b, c, b - sides, c - sides)
      }
    }
    return sample
  }

  build() {
    if (!this.faces.length) return new T.Group()
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.pigments, 3))
    geometry.setIndex(this.faces)
    geometry.computeVertexNormals()
    const material = new T.MeshLambertMaterial({ vertexColors: true })
    material.userData.finish = 'sand'
    const mesh = new T.Mesh(geometry, material)
    mesh.receiveShadow = true
    return mesh
  }
}
