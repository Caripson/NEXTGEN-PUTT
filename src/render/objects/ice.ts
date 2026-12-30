import * as T from 'three'
import { clamp, type Point } from '../../course/model'

type Basis = (x: number, y: number, z: number) => Point

/** A piece of glacier is a broken shelf, much wider at the waterline than
 * at the summit. The same fissures run up the face and across the roof.
 * The rings share normals along a fault and close below the water as well. */
export class Glacier {
  private positions: number[] = []
  private colours: number[] = []
  private indices: number[] = []

  add(at: Basis, random: () => number, tint: string, detail: boolean, mirror = false, floe = false) {
    const TAU = Math.PI * 2
    const n = floe ? 12 : detail ? 56 : 24
    const rows = floe ? 2 : detail ? 10 : 4
    const phase = TAU * random()
    const heading = TAU * random()
    const cos = Math.cos(heading),
      sin = Math.sin(heading)
    const stretch = 0.68 + random() * 0.25
    // Fresh slabs have a fractured near-vertical face and a relatively
    // flat cap. Older ones have rolled and melted into a sloping ridge.
    const worn = 0.5 + 0.5 * Math.sin(heading + phase)
    const bank = 0.051 + 0.14 * random() + 0.069 * worn
    const tilt = 0.073 + 0.268 * random()
    const cleft = 0.36 * random() - 0.24
    const crest = 0.409 + 0.16 * random() + 0.101 * worn
    const depth = 0.138 + random() * 0.18
    const pale = new T.Color('#eff8fe')
    const body = new T.Color(tint)
    const blue = body.clone().multiply(new T.Color('#4c96b1'))
    const atLevel = (x: number, z: number, r: number) => {
      // Cross-bedded ice is split into two irregular ridges by a deep
      // runnel. No radial cone, and no identical outline between parts.
      const u = x * cos + z * sin,
        v = z * cos - x * sin
      const line = u - cleft + 0.072 * Math.sin(7 * v + phase) + 0.045 * Math.sin(13 * u + phase * 0.43)
      const breakage = Math.max(0, 1 - Math.abs(line) * 9.4) ** 1.12
      const spine = Math.max(0, 1 - 1.83 * Math.abs(u - 0.19 + v * 0.39))
      const frost =
        0.014 * Math.sin(13 * u - 7 * v + phase) +
        0.018 * Math.cos(21 * v + 11 * x) +
        0.013 * Math.sin(35 * z + phase)
      const step = 0.077 * Math.tanh(31 * line) + 0.046 * Math.tanh(27 * (v + 0.86 * u + 0.094))
      const slope =
        crest + (0.055 + 0.107 * worn) * spine + step + tilt * (u + 0.37 * v) - bank * r ** 3.8
      const y = clamp(slope + frost - depth * breakage, 0.164, 0.978)
      return [y, breakage] as const
    }
    const add = (x: number, y: number, z: number, pigment: T.Color) => {
      const point = at(x, y, z)
      this.positions.push(point.x, point.y, point.z)
      this.colours.push(pigment.r, pigment.g, pigment.b)
      return this.positions.length / 3 - 1
    }
    const tri = (a: number, b: number, c: number) => {
      if (mirror) this.indices.push(a, c, b)
      else this.indices.push(a, b, c)
    }
    const bottom = add(0, -0.52, 0, blue)
    const [rise, gap] = atLevel(0, 0, 0)
    const top = add(0, rise, 0, pale.clone().lerp(body, 0.56 * gap))
    const lower = top + 1
    const rings = 5 + rows
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n
      const ridge = 0.078 * Math.cos(3 * a + phase) + 0.051 * Math.sin(5 * a + heading)
      const crease = Math.abs(
        Math.sin(4 * a + phase + 0.85 * Math.sin(5 * a + heading) + 0.26 * Math.cos(8 * a - phase)),
      )
      const chips = 0.038 * Math.sin(11 * a + phase) + 0.014 * Math.cos(19 * a + heading)
      // Intersect the perimeter with several oblique cleavage planes.
      // Vary their depths and keep the shallow chips along their edges.
      const seam = a - heading
      const slab = Math.min(
        0.87,
        0.589 / Math.max(0.1, Math.cos(seam)),
        0.683 / Math.max(0.1, Math.cos(seam - 2.27)),
        0.56 / Math.max(0.1, Math.cos(seam + 1.47)),
        0.598 / Math.max(0.1, Math.cos(seam + 3.17)),
      )
      const r = clamp(
        0.68 * slab +
          0.231 +
          ridge * (0.41 + 0.36 * worn) +
          chips * 0.67 -
          0.126 * Math.max(0, 1 - 3.5 * crease),
        0.429,
        0.827,
      )
      const x = r * Math.cos(a),
        z = r * stretch * Math.sin(a)
      const [edge, split] = atLevel(x, z, 1)
      const base = 0.041 + 0.013 * Math.sin(3 * a + heading) + 0.009 * Math.cos(7 * a + phase)
      const recess = 0.856 + 0.072 * crease
      const middle = body.clone().lerp(blue, 0.27 + 0.33 * (1 - crease) + 0.31 * split)
      // Broader submerged toe, a scalloped melt notch, then the slightly
      // overhanging lip above it. Vertices never coincide at low tide.
      add(x * 0.65, -0.43, z * 0.66, blue)
      add(x * 1.087, -0.057, z * 1.087, blue)
      add(x * recess, base, z * recess, middle)
      add(x, base + (edge - base) * 0.19, z, middle.clone().lerp(body, 0.55))
      const crown = 0.943 + 0.047 * crease + 0.027 * Math.sin(a * 7 + phase)
      add(x * crown, 0.863 * edge + 0.005, z * crown, body.clone().lerp(pale, 0.17 * crease))
      for (let j = 0; j < rows; j++) {
        const radius = 0.87 * (1 - j / rows)
        const u = x * radius + (1 - radius) * radius * 0.12 * cos,
          v = z * radius - (1 - radius) * radius * 0.105 * sin
        const [y, fracture] = atLevel(u, v, radius)
        const cap = pale.clone().lerp(body, 0.07 + fracture * 0.8 + (j === 0 ? 0.34 : 0.017 * crease))
        add(u, Math.max(j === 0 ? edge * 0.91 + 0.026 : 0.18, y), v, cap)
      }
    }
    for (let i = 0; i < n; i++) {
      const a = lower + i * rings,
        b = lower + ((i + 1) % n) * rings
      tri(bottom, b, a)
      for (let j = 1; j < rings; j++) {
        tri(a + j - 1, b + j - 1, a + j)
        tri(a + j, b + j - 1, b + j)
      }
      tri(top, a + rings - 1, b + rings - 1)
    }
  }

  build(cast = true) {
    const group = new T.Group()
    if (!this.indices.length) return group
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.colours, 3))
    geometry.setIndex(this.indices)
    geometry.computeVertexNormals()
    const mat = new T.MeshLambertMaterial({ vertexColors: true })
    mat.userData.finish = 'ice'
    const ice = new T.Mesh(geometry, mat)
    ice.castShadow = cast
    ice.receiveShadow = true
    group.add(ice)
    return group
  }
}
