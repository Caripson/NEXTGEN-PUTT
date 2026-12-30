import * as T from 'three'
import { DEG, blend, clamp, mix, offset, point, type Point } from '../course/model'
import { archRings } from './objects/arch'
import { Art, place, tint, type Paint } from './art'
import type { Detail } from './types'
import { Foliage } from './foliage'

type Random = () => number
type Formation = 'karst' | 'mesa' | 'crag' | 'islet'
type Row = [number, number]
/** Scaled cross sections from the tidal notch to the summit. */
const sections: Record<Formation, Row[]> = {
  karst: [
    [0, 1.08],
    [0.032, 0.87],
    [0.069, 0.843],
    [0.104, 0.99],
    [0.19, 0.96],
    [0.41, 0.84],
    [0.56, 0.848],
    [0.73, 0.69],
    [0.86, 0.565],
    [0.925, 0.48],
    [0.97, 0.34],
    [1, 0.01],
  ],
  mesa: [
    [0, 1.23],
    [0.1, 1.04],
    [0.18, 0.92],
    [0.32, 0.89],
    [0.49, 0.846],
    [0.69, 0.781],
    [0.753, 0.72],
    [0.782, 0.758],
    [0.91, 0.73],
    [0.985, 0.646],
    [1, 0.01],
  ],
  crag: [
    [0, 1.18],
    [0.16, 1.03],
    [0.45, 0.82],
    [0.66, 0.643],
    [0.82, 0.5],
    [0.933, 0.226],
    [1, 0.003],
  ],
  islet: [
    [0, 1.07],
    [0.13, 1.02],
    [0.48, 0.93],
    [0.71, 0.78],
    [0.87, 0.55],
    [0.98, 0.25],
    [1, 0.003],
  ],
}
/** Monotone cubic interpolation rounds the shelf transitions without
 * overshooting a narrow tidal notch. Set the slope to zero at a ledge. */
function profile(line: Row[], at: number) {
  const slope = (i: number) => (line[i][1] - line[i - 1][1]) / (line[i][0] - line[i - 1][0])
  const tangent = (i: number) => {
    if (i === 0) return slope(1)
    if (i === line.length - 1) return slope(i)
    const a = slope(i),
      b = slope(i + 1)
    return a * b > 0 ? (2 * a * b) / (a + b) : 0
  }
  for (let i = 1; i < line.length; i++) {
    const [u, a] = line[i - 1],
      [v, b] = line[i]
    if (at <= v) {
      const t = (at - u) / (v - u)
      return (
        mix(a, b, t * t * (3 - 2 * t)) + (v - u) * t * (1 - t) * mix(tangent(i - 1), -tangent(i), t)
      )
    }
  }
  return 0.001
}

/** A continuous indexed mesh carries narrow flutes, overhangs, eroded
 * shelves and a broken crest. All formations share a draw, including caps.
 * Smaller trees are distributed over the actual upper surface. */
export class Relief {
  private positions: number[] = []
  private pigments: number[] = []
  private indices: number[] = []
  private copses = new Art('leaves')
  private talus = new Art('rock')
  private jungle?: Foliage
  constructor(
    private detail: Detail,
    tropical = false,
  ) {
    if (tropical) this.jungle = new Foliage('jungle', detail)
  }
  arch(at: (x: number, y: number, z: number) => Point, rnd: Random, color: Paint) {
    const start = this.positions.length / 3
    const { count, sides } = archRings(at, rnd, color, this.detail, (p, c) => this.addPoint(p, c))
    for (let i = 0; i < count; i++)
      for (let j = 0; j < sides; j++) {
        const a = start + i * sides + j,
          b = start + i * sides + ((j + 1) % sides)
        this.indices.push(a, a + sides, b, b, a + sides, b + sides)
      }
  }
  peak(
    type: Formation,
    p: Point,
    r: number,
    h: number,
    rnd: Random,
    vegetation = 0,
    far = false,
    onLedge?: (root: Point, yaw: number, span: number, index: number) => void,
  ) {
    const base = sections[type],
      ochre = type === 'mesa',
      tropical = type === 'karst'
    const budget =
      (this.detail === 'low' ? 0.51 : this.detail === 'medium' ? 0.76 : 1) * (far ? 0.57 : 1)
    const n = Math.max(14, Math.floor((ochre ? 35 : 61) * budget)),
      m = Math.max(8, Math.floor((ochre ? 27 : 32) * budget))
    const lean = (rnd() - 0.55) * 0.47,
      drift = rnd() * 0.274 - 0.14
    const a0 = rnd() * 6.28,
      a1 = rnd() * 6.28,
      a2 = rnd() * 6.28
    const cap = (u: number, a: number) =>
      0.093 * Math.sin(3.0 * a + a1 + u * 1.6) +
      0.041 * Math.sin(5.0 * a - a0) +
      0.022 * Math.cos(23 * a + a2)
    const vertical = tropical ? 0.14 * Math.sin(a1 * 2.7) + 0.09 : 0
    const slot = (a: number, v: number) => {
      const x = a + a0 + 0.081 * Math.sin(5.1 * v + a1) + 0.14 * Math.sin(3 * a + a2)
      const groove = Math.max(0, Math.sin(5 * x + a1)) ** 6
      const notch = Math.max(0, Math.cos(11 * x + 0.91 * Math.cos(a * 4) + 0.47 * v)) ** 6
      return 0.72 * groove + 0.42 * notch
    }
    const line = (a: number) => {
      // Water and soil collect in the same creases. Some wooded shelves run
      // almost down to the sea, with exposed walls in between.
      const cuts = Math.pow(0.5 + 0.5 * Math.cos(a * 5 + a0 + 0.85 * Math.sin(a * 3 + a2)), 3)
      return clamp(
        0.751 +
          0.16 * Math.cos(a * 3 + a1) +
          0.06 * Math.sin(13 * a + a2) -
          cuts * 0.421 -
          0.171 * slot(a, 0.64),
        0.198,
        0.927,
      )
    }
    // Sample the sea notch and the crown more closely than the long
    // wall in between, keeping the original mesh and draw budgets.
    const levels = Array.from({ length: m + 1 }, (_, i) => {
      const t = i / m
      return t + 0.59 * t * (1 - t) * (2 * t - 1)
    })
    const detail = clamp((n - 12) / 39, 0, 1)
    const contour = (a: number, v: number, extra: number, width: number) => {
      const u = Math.min(v, 0.999999)
      const wave = cap(u, a)
      const flutes =
        Math.sin(8 * a + a2 - u * 1.44) * 0.078 +
        detail * (Math.sin(17 * a + a0) * 0.05 + Math.sin(24 * a + u * 1.6 + a2) * 0.032)
      const layer = ochre
        ? (far ? 0.408 : 1) *
          (0.043 * Math.sin(42 * u + a2 + wave * 2.7) + 0.023 * Math.cos(101 * u + a0))
        : tropical
          ? 0.022 * Math.sin(31 * u + wave * 3) +
            0.037 * Math.sin(17 * u + a2 + a * 3) +
            0.089 * Math.max(0, Math.sin(7 * a + a1 + u * 1.03)) ** 5 -
            0.06 * Math.exp(-108 * (u - 0.093) ** 2)
          : 0.017 * Math.sin(33 * u + a2 + wave * 4)
      const f = 1 + 0.139 * Math.sin(3 * a + a0 + u * 0.88) + wave * 0.59 + flutes + layer + extra
      // Solution pipes in limestone and gullies under the harder caprock
      // vary with azimuth. Even distant stacks keep their own silhouette.
      const fissure = slot(a, u)
      const shoulder = tropical
        ? 0.123 * Math.cos(2 * a + a0) -
          0.163 * fissure +
          0.023 * Math.sin(u * 17.96 + a0) -
          0.169 * Math.exp(-((u - 0.048) ** 2) * 627) +
          vertical * Math.min(1, 1.3 * u)
        : ochre
          ? 0.127 * Math.cos(2 * a + a1) -
            0.146 * fissure +
            (far ? 0.387 : 1) *
              (0.0397 * Math.sin(23 * u + wave * 4.1) +
                0.076 * Math.max(0, Math.cos(58 * u + a2 + 0.73 * wave)) ** 3)
          : type === 'crag'
            ? 0.117 * Math.sin(3 * a + a0) - 0.127 * fissure
            : 0
      const radius = width * Math.max(0.18, f + shoulder)
      const falloff = clamp((1 - u) / 0.214, 0, 1)
      const t = falloff * falloff * (3 - 2 * falloff)
      const y =
        u *
        h *
        (1 +
          (wave * u ** 2 +
            (ochre ? 0.018 : 0.066) * Math.cos(2 * a + a2) * u +
            extra * 0.28 +
            (tropical || type === 'crag'
              ? 0.114 * Math.sin(a + a1) * u - 0.151 * fissure * u ** 3
              : ochre
                ? -0.077 * fissure * u ** 4
                : 0)) *
            t)
      return point(
        p.x + radius * Math.sin(a) + lean * r * u,
        p.y + y,
        p.z - radius * Math.cos(a) + drift * r * u,
      )
    }
    const first = this.positions.length / 3
    for (let i = 0; i <= m; i++) {
      const v = levels[i]
      const width = r * profile(base, v)
      for (let j = 0; j < n; j++) {
        const a = (2 * Math.PI * j) / n
        const hot = (rnd() - 0.5) * 0.084
        const q = contour(a, v, hot * 0.46, width)
        const rock = ochre ? '#c76239' : tropical ? '#938c7e' : type === 'crag' ? '#77797b' : '#918371'
        const soil = ochre ? '#cb7544' : tropical ? '#264e33' : '#345136'
        const band =
          0.86 +
          Math.sin(a * 7 + a0) * 0.17 +
          0.09 * Math.sin(17 * a + v * 1.84) +
          0.056 * Math.cos(54 * v)
        const capTone =
          vegetation > 0
            ? this.jungle
              ? clamp((v - line(a) + hot) * 11 + 0.34, 0, 1) * clamp(vegetation * 1.5, 0, 1)
              : clamp((v - 0.855 + cap(v, a)) * 9, 0, 1)
            : 0
        const tone = tint(rock).lerp(tint(soil), capTone)
        const light = clamp(band + hot * 4, 0.42, 1.3) * (i === 0 ? 0.37 : 1) * (v < 0.092 ? 0.76 : 1)
        this.addPoint(q, tone.multiplyScalar(light))
        if (i !== m) {
          const k = first + i * n + j,
            u = first + i * n + ((j + 1) % n)
          this.indices.push(k, k + n, u, u, k + n, u + n)
        }
      }
    }
    const top = this.positions.length / 3
    this.addPoint(
      point(p.x + lean * r, p.y + h, p.z + drift * r),
      tint(vegetation > 0 ? '#344d2c' : ochre ? '#b86239' : '#797a74'),
    )
    for (let j = 0; j < n; j++) this.indices.push(top - n + j, top, top - n + ((j + 1) % n))

    // Fair adjacent sections before sampling the vegetation. A weighted
    // one-ring average removes isolated tips but keeps the broad flutes.
    const raw = this.positions.slice(3 * first, 3 * top)
    for (let i = 1; i < m; i++)
      for (let j = 0; j < n; j++) {
        const k = 3 * (i * n + j)
        const l = j ? k - 3 : k + 3 * (n - 1)
        const right = j + 1 < n ? k + 3 : k - 3 * (n - 1)
        for (let d = 0; d < 3; d++) {
          this.positions[first * 3 + k + d] =
            0.42 * raw[k + d] +
            0.16 * (raw[l + d] + raw[right + d]) +
            0.13 * (raw[k + d - 3 * n] + raw[k + d + 3 * n])
        }
      }

    // Interpolate the actual two triangles of a cliff cell. Sampling the
    // analytic contour again would leave some roots hanging in mid-air at a
    // different mesh resolution, especially at the undercut of the rock.
    const anchorAt = (a: number, v: number) => {
      const x = ((a / (Math.PI * 2)) % 1) * n
      let i = 0
      while (i + 1 < m && levels[i + 1] < v) i++
      const j = Math.floor(x),
        u = x - j,
        t = (v - levels[i]) / (levels[i + 1] - levels[i])
      const vertex = (xx: number, yy: number) => {
        const k = (first + (i + yy) * n + ((j + xx) % n)) * 3
        return point(this.positions[k], this.positions[k + 1], this.positions[k + 2])
      }
      const root = u + t <= 1 ? vertex(0, 0) : vertex(1, 1)
      const b = vertex(1, 0),
        d = vertex(0, 1),
        k = Math.abs(1 - u - t)
      const l = u + t <= 1 ? u : 1 - t,
        r = u + t <= 1 ? t : 1 - u
      return point(
        root.x * k + b.x * l + d.x * r,
        root.y * k + b.y * l + d.y * r,
        root.z * k + b.z * l + d.z * r,
      )
    }
    if (!far)
      for (let i = 0; i < Math.ceil(n * 0.39); i++) {
        const u = rnd() * 0.12,
          q = anchorAt((i * 137.5 + 6 * rnd()) * DEG, u)
        const size = r * ((tropical ? 0.049 : 0.07) + (tropical ? 0.149 : 0.28) * rnd())
        this.talus.put(
          this.detail === 'high' ? 'clod' : 'stone',
          q,
          size,
          size * (0.54 + 0.86 * rnd()),
          size * 1.13,
          tint(ochre ? '#a4462b' : '#646158', 0.54 + 0.91 * rnd()),
          rnd() * 5,
          rnd(),
          rnd(),
        )
      }
    if (!vegetation) return
    const count = Math.floor(vegetation * (far ? 60 : 289) * budget)
    for (let i = 0; i < count; i++) {
      const a = i * 137.508 * DEG
      const edge = line(a)
      const y = this.jungle
        ? clamp(edge + (1 - edge) * Math.pow(rnd(), 1.28) - (i % 7 === 0 ? 0.077 : 0), 0.117, 0.999)
        : i % 6 === 0
          ? 0.078 + rnd() * 0.77
          : clamp(0.737 + 0.073 * Math.cos(a * 4 + a0) + 0.29 * rnd(), 0.39, 0.997)
      const q = anchorAt(a, y)
      const spread =
        r *
        (0.053 + 0.116 * rnd()) *
        (y < 0.631 ? 0.712 : 1) *
        (far ? 1.58 : 1) *
        (0.815 + 0.229 * Math.sin(2 * a + a1) + 0.122 * Math.cos(5 * a + a2))
      onLedge?.(q, i * 137.508, spread, i)
      const shade = 0.63 + 0.72 * rnd() - 0.12 * (1 - y)
      const color = tint(['#2c5e33', '#5b782c', '#33602e', '#456425', '#3d5d29'][i % 5], shade)
      if (this.jungle) {
        const angle = i * 137.508
        // Break up a continuous dark canopy with folded sprays of leaf tips.
        // On the cliff face the tips grow from real crevices instead of
        // equally-sized spheres suspended outside the stone.
        const rising = y > edge + 0.055
        const width = spread * (rising ? 1.31 : 1.04)
        const anchor = offset(q, angle, width * 0.13)
        if (!far && this.detail !== 'low' && !rising && i % 3 !== 0)
          this.jungle.drape(
            anchor,
            angle,
            width,
            Math.min(width * (0.75 + 1.09 * rnd()), q.y - p.y - 0.32),
          )
        if (i % 6 === 0)
          this.copses.put(
            'bush',
            anchor,
            width * 1.52,
            width * 0.93,
            width * 1.22,
            tint(color, 0.792),
            a,
          )
        this.jungle.crown(
          anchor,
          angle,
          width,
          far ? 1 : this.detail === 'high' ? 3 : 2,
          tint(i % 5 ? 0x8acbc8 : 0xd4e399, shade * (rising ? 1.05 : 0.75)),
        )
        continue
      }
      this.copses.put(
        'bush',
        q,
        spread * 1.54,
        spread,
        spread * 1.33,
        color,
        a,
        rnd() * 0.34,
        rnd() * 0.56,
      )
      if (!far && this.detail !== 'low') {
        for (let l = 0; l < 4; l++) {
          const w = spread * (0.29 + rnd() * 0.51)
          const b = offset(q, l * 90 + a * 57, spread * (0.33 + 0.32 * rnd()), 0, spread * 0.36)
          this.copses.put(
            'leaf',
            b,
            w,
            w * (0.69 + rnd() * 0.53),
            w * 1.23,
            tint(color, 1.22 + rnd() * 0.46),
            a,
            l * 0.32,
          )
          if (y < 0.71 && l % 2 === 1) {
            const tip = place(b, 0.01, -rnd() * r * 0.232, 0.032)
            this.copses.tri(
              b,
              place(b, 0.14, 0, 0.112),
              tip,
              color,
              tint(color, 0.8),
              tint(color, 0.55),
            )
          }
        }
      }
    }
  }
  private addPoint(p: Point, c: T.Color) {
    this.positions.push(p.x, p.y, p.z)
    this.pigments.push(c.r, c.g, c.b)
  }
  build(finish: 'karst' | 'rock' | 'sandstone' | 'mesa' | 'headwall' = this.jungle ? 'karst' : 'rock') {
    const group = new T.Group()
    if (this.indices.length) {
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
      geo.setAttribute('color', new T.Float32BufferAttribute(this.pigments, 3))
      geo.setIndex(this.indices)
      geo.computeVertexNormals()
      const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
      m.userData.finish = finish
      const mesh = new T.Mesh(geo, m)
      mesh.receiveShadow = finish === 'sandstone' || finish === 'mesa'
      group.add(mesh)
    }
    if (this.jungle) group.add(this.jungle.build(false))
    group.add(this.copses.build(false), this.talus.build(false))
    return group
  }
}

/** Low, overlapping leaves project beyond crevices instead of clipping the stone. */
export function foliage(art: Art, p: Point, h: number, rnd: Random, color: string, n = 17) {
  for (let j = 0; j < n; j++) {
    const a = j * 137.5
    const r = (0.18 + 0.82 * rnd()) * h,
      side = 0.136 * r
    const tip = offset(p, a, r * 0.66, 0, r * (0.31 + rnd() * 0.73))
    const spine = place(blend(p, tip, 0.61), 0, 0.24 * r)
    const l = offset(spine, a, 0, -side, -0.04 * r),
      b = offset(spine, a, 0, side, -0.04 * r)
    const base = tint(color, 0.35 + 0.42 * rnd()),
      edge = tint(color, 1.23 + 0.6 * rnd())
    art.tri(p, l, spine, base, edge, tint(edge, 0.57))
    art.tri(p, spine, b, base, tint(edge, 0.57), edge)
    art.tri(l, tip, spine, edge, tint(edge, 1.16), tint(edge, 0.72))
    art.tri(b, spine, tip, edge, tint(edge, 0.72), tint(edge, 1.12))
  }
}
