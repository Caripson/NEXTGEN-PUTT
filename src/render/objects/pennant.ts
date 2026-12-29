import * as T from 'three'
import { clamp, type Point } from '../../course/model'
import type { SceneTime } from '../types'

/** One indexed cloth batch for all nearby masts. The three coloured strips
 * meet on the diagonal of each panel, with no overlapping coplanar faces. */
export class Pennants {
  // The lakeside keep carries Alpine house colours. Highland castles fly a saltire.
  alpine = false
  private masts: { p: Point; width: number }[] = []
  private buffer?: T.BufferAttribute
  private normals?: T.BufferAttribute
  private panel: [number, number][] = []
  add(p: Point, width: number) {
    this.masts.push({ p, width })
  }
  build() {
    if (!this.masts.length) return new T.Group()
    const colors: number[] = [],
      indices: number[] = []
    const navy = new T.Color('#174498'),
      linen = new T.Color('#fff6de')
    // Exact diagonals form a saltire. Split columns where the diagonals
    // cross and at each selvage so there is no stair-stepping up close.
    const add = (u: number, v: number, c: T.Color) => {
      this.panel.push([u, v])
      colors.push(c.r, c.g, c.b)
    }
    const stripes = [linen, navy, new T.Color('#c82935')]
    const cut = [0, 0.076, 0.156, 0.24, 0.32, 0.424, 0.5, 0.576, 0.68, 0.76, 0.844, 0.924, 1]
    this.panel = []
    for (let i = 0; i < this.masts.length; i++) {
      for (let j = 1; j < cut.length; j++) {
        const a = cut[j - 1],
          b = cut[j],
          line = (u: number) => {
            if (this.alpine) return [0, 1 / 3, 2 / 3, 1]
            const g = Math.min(u, 1 - u)
            return [
              0,
              Math.max(0, g - 0.076),
              Math.min(0.5, g + 0.076),
              Math.max(0.5, 1 - g - 0.076),
              Math.min(1, 1 - g + 0.076),
              1,
            ]
          }
        const start = line(a),
          end = line(b)
        for (let band = 0; band < start.length - 1; band++) {
          const n = this.panel.length
          const c = this.alpine ? stripes[band] : band % 2 === 0 ? navy : linen
          add(a, start[band], c)
          add(b, end[band], c)
          add(b, end[band + 1], c)
          add(a, start[band + 1], c)
          if (end[band + 1] > end[band]) indices.push(n, n + 1, n + 2)
          if (start[band + 1] > start[band]) indices.push(n, n + 2, n + 3)
        }
      }
    }
    const g = new T.BufferGeometry()
    const pos = new T.BufferAttribute(new Float32Array(colors.length), 3)
    this.buffer = pos
    this.normals = new T.BufferAttribute(new Float32Array(colors.length), 3).setUsage(
      T.DynamicDrawUsage,
    )
    g.setAttribute('normal', this.normals)
    g.setAttribute('position', pos.setUsage(T.DynamicDrawUsage))
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    g.setIndex(indices)
    this.wave(0, 1.3, 1, 0)
    const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
    m.userData.finish = 'cloth'
    const mesh = new T.Mesh(g, m)
    mesh.frustumCulled = false
    mesh.castShadow = true
    mesh.receiveShadow = true
    return mesh
  }
  private wave(time: number, speed: number, dx: number, dz: number) {
    if (!this.buffer || !this.normals) return
    const n = this.panel.length / this.masts.length
    const lift = clamp(speed * 0.36, 0.08, 1)
    for (let i = 0; i < this.masts.length; i++) {
      const { p, width } = this.masts[i]
      for (let k = i * n; k < (i + 1) * n; k++) {
        const [u, v] = this.panel[k]
        const a = 5.63 * u + 0.91 * v - 5.19 * time + 1.6 * p.z
        const wave = (0.4 + 0.6 * lift) * (0.083 * Math.sin(a) + 0.045 * Math.cos(2.42 * a))
        const belly = u * wave
        // df/du cross df/dv in the two horizontal wind axes. A smooth
        // normal across ink boundaries keeps the folds continuous.
        const tilt = -(
          wave +
          u * (0.4 + 0.6 * lift) * 5.63 * (0.083 * Math.cos(a) - 0.1089 * Math.sin(2.42 * a))
        )
        const slope = 0.44 + lift * 0.51
        const norm = 1 / Math.hypot(slope, tilt)
        this.normals.setXYZ(k, (tilt * dx - slope * dz) * norm, 0, (tilt * dz + slope * dx) * norm)
        const f = u * (0.44 + lift * 0.51 - 0.074 * belly)
        this.buffer.setXYZ(
          k,
          p.x + width * (f * dx - belly * dz),
          p.y + width * (0.297 - 0.594 * v - (1 - lift) * u * 0.618 + 0.436 * belly),
          p.z + width * (f * dz + belly * dx),
        )
      }
    }
    this.buffer.needsUpdate = true
    this.normals.needsUpdate = true
  }
  update(t: SceneTime) {
    const { x, z, speed } = t.wind
    if (t.reduced) this.wave(0, 1.3, 1, 0)
    else this.wave(t.seconds, speed, speed > 0.001 ? x / speed : 1, speed > 0.001 ? z / speed : 0)
  }
}
