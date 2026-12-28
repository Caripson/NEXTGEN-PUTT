import * as T from 'three'
import { offset, point, seeded, type Point } from '../course/model'
import { Art, tint } from './art'
import type { Detail } from './types'

/** One prototype per variety. Each flower grows from a root on a raised bed.
 * The nearest have folded leaves, a separate stalk and overlapping petals.
 * Their feet never sway and the outer petals follow the tip of the stalk. */
function bulb(colour: T.Color, close: boolean) {
  const mesh = new Art()
  const origin = point()
  const calyx = point(0, 0.32)
  if (close) {
    for (let i = 0; i < 3; i++) {
      const yaw = i * 137.5,
        bend = offset(origin, yaw, 0.095, 0, 0.146),
        tip = offset(origin, yaw, 0.167 + i * 0.027, 0, 0.363 - i * 0.037),
        left = offset(bend, yaw, -0.013, -0.041),
        right = offset(bend, yaw, -0.013, 0.044)
      mesh.tri(origin, bend, left, 0x283e24, 0x467030, 0x779343)
      mesh.tri(origin, right, bend, 0x283e24, 0x6a8b41, 0x416638)
      mesh.tri(left, bend, tip, 0x7f9e48, 0x456f39, 0x9db455)
      mesh.tri(bend, right, tip, 0x53753a, 0x7b9d44, 0x9cba50)
    }
    mesh.quad(point(-0.009), point(0.009), point(0.009, 0.34), point(-0.009, 0.34), 0x46682e, 0x83a440)
    mesh.quad(
      point(0, 0, -0.009),
      point(0, 0, 0.009),
      point(0, 0.34, 0.009),
      point(0, 0.34, -0.009),
      0x385024,
      0x85a743,
    )
    for (let j = 0; j < 6; j++) {
      const a = j * 60,
        b = j % 2 ? 0.072 : 0.087
      const mid = offset(calyx, a, b, 0, 0.068),
        left = offset(calyx, a, b * 0.7, -0.062, 0.087),
        right = offset(calyx, a, b * 0.7, 0.067, 0.088),
        rim = offset(calyx, a, b * 1.03, 0, 0.131 + (j % 2) * 0.027)
      const glow = colour.clone().lerp(tint(0xffdf9a), 0.196).multiplyScalar(1.46)
      mesh.tri(calyx, mid, left, tint(colour, 0.39), colour, glow)
      mesh.tri(calyx, right, mid, tint(colour, 0.47), tint(colour, 1.08), colour)
      mesh.tri(mid, rim, left, colour, glow, tint(colour, 1.15))
      mesh.tri(mid, right, rim, colour, tint(colour, 1.12), glow)
    }
    mesh.tri(
      point(-0.041, 0.411, 0.04),
      point(0, 0.414, -0.047),
      point(0.046, 0.412, 0.035),
      0x7a411e,
      0xe29d3a,
      0x984620,
    )
  } else {
    // Retain a cupped rim in the more distant beds. The dark centre
    // and alternating lower petals keep the flowers open in the plan view.
    mesh.tri(origin, point(-0.139, 0.272), calyx, 0x243825, 0x63893a, 0x3c7431)
    mesh.tri(origin, point(0, 0.224, -0.149), calyx, 0x284625, 0x55823a, 0x668237)
    mesh.tri(origin, point(0.131, 0.239, 0.116), calyx, 0x293826, 0x677733, 0x456b21)
    const inner = point(0, 0.378)
    for (let i = 0; i < 6; i++) {
      const petal = (j: number) => offset(calyx, 60 * j, 0.087, 0, 0.101 + 0.042 * (j % 2))
      const a = petal(i),
        b = petal(i + 1),
        mid = offset(calyx, i * 60 + 30, 0.092, 0, 0.053)
      mesh.tri(calyx, a, mid, tint(colour, 0.47), tint(colour, 0.97), tint(colour, 0.627))
      mesh.tri(a, b, mid, tint(colour, 0.942), tint(colour, 1.08), tint(colour, 0.819))
      mesh.tri(mid, b, calyx, tint(colour, 0.74), colour, tint(colour, 0.38))
      mesh.tri(b, a, inner, tint(colour, 1.24), tint(colour, 0.96), 0x6a291c)
    }
  }
  const geo = mesh.rigidGeometry()
  const p = geo.getAttribute('position'),
    flex: number[] = []
  for (let i = 0; i < p.count; i++) flex.push(Math.min(0.175, p.getY(i) ** 2 * 1.68), 0)
  geo.setAttribute('blade', new T.Float32BufferAttribute(flex, 2))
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
          ? 0.215
          : 0.312
        : this.detail === 'medium'
          ? near
            ? 0.277
            : 0.413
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
        const h = 0.884 + 0.297 * rnd()
        const spread = h * (near ? 1 : 1.115)
        this.size.set(spread, h, spread)
        this.q.setFromEuler(this.r.set(0.227 * (rnd() - 0.5), 6.28 * rnd(), 0.267 * (rnd() - 0.5)))
        rows.push(new T.Matrix4().compose(this.v.set(x, p.y - 0.012, z), this.q, this.size))
      }
  }
  build() {
    const group = new T.Group()
    for (const [key, transforms] of this.patches) {
      const geo = bulb(tint(cultivars[key % 4]), key >= 4)
      const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
      mat.userData.meadow = true
      const batch = new T.InstancedMesh(geo, mat, transforms.length)
      batch.receiveShadow = true
      transforms.forEach((v, i) => {
        batch.setMatrixAt(i, v)
        batch.setColorAt(i, tint(0xffffff, 0.55 + 0.58 * this.random()))
      })
      group.add(batch)
    }
    return group
  }
}
