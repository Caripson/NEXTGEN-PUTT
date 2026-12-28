import { clamp, offset, seeded, type Point } from '../course/model'
import { WATER } from '../course/geometry'
import { landscapeGrid, perimeter } from './coast'
import { Art, place, tint } from './art'

type Bounds = Parameters<typeof perimeter>[0]
const tau = Math.PI * 2
/** Angular harmonics all close at the same seam. The main spine and high
 * saddles have separate frequencies. Small ridges run down to the valley. */
function glen(u: number, v: number, far: boolean) {
  const a = u * tau + (far ? 1.73 : 0)
  const bend = 0.035 * Math.sin(a * 7) + 0.026 * Math.cos(a * 11 + v * 1.14) + 0.0065 * Math.sin(a * 31)
  const arc = a + bend + 0.079 * (v - 0.5)
  const peaks =
    0.66 + 0.192 * Math.sin(arc * 6) + 0.173 * Math.cos(arc * 10) + 0.11 * Math.sin(arc * 17 + 2.63)
  const rill = (k: number) =>
    Math.abs(
      Math.sin(
        k * arc +
          0.19 * Math.sin(4 * k * arc + v * 2.7) +
          0.29 * Math.sin(Math.round(k * 2.35) * arc + v),
      ),
    )
  const scale =
    peaks -
    0.038 * rill(38) -
    0.021 * rill(74) -
    0.011 * rill(98) +
    0.021 * Math.sin(a * 93 + v * 9.29) +
    0.011 * Math.cos(a * 157 + v * 2.3)
  const saddle = 1 - (far ? 0.54 : 0.89) * Math.pow(0.5 + 0.5 * Math.cos(a * 3 + 2.39), 3.4)
  return [scale * saddle, (far ? 7 : 4) * Math.sin(7 * a + 0.44 * Math.sin(15 * a) + v * 1.1)]
}

export function bens(bounds: Bounds, near: boolean, far: boolean) {
  const h = far ? 22.82 : 10.77
  return landscapeGrid(
    near ? 472 : 268,
    near ? 21 : 12,
    (u, v) => {
      const [rise, drift] = glen(u, v, far)
      const w = far ? 39 : 19
      const radius = (far ? 31 : 13.21) + v * w + drift
      const p = perimeter(bounds, u, radius)
      const flow = Math.pow(Math.max(0, Math.sin(v * Math.PI)), 1.197)
      p.y = WATER - 1.42 + flow * h * rise
      const c = tint(
        far ? '#91888c' : '#8b8b73',
        (0.683 + 0.31 * v + 0.47 * rise) * (0.746 + 0.254 * Math.cos(36 * Math.PI * u + v * 4.77)),
      )
      return [p, c]
    },
    'moor',
  )
}

/** A continuous, slumped slope along the shore. Interpolate the actual
 * triangle under each tree rather than re-evaluating the height field. */
export function promontory(base: Point, r: number, h: number, near: boolean) {
  const phase = base.x * 0.37 - base.z * 0.11
  const cols = near ? 152 : 93,
    rows = near ? 23 : 16
  const rand = seeded(5721)
  const mesh = landscapeGrid(
    cols,
    rows,
    (u, v) => {
      const a = tau * u
      const fold = Math.sin(a * 7 + phase + 0.219 * Math.sin(a * 11 + phase))
      const wash = 0.12 * Math.sin(a * 4 + phase) + 0.083 * Math.cos(a * 9) + 0.041 * fold
      const edge =
        0.14 * Math.sin(a * 3 + v + phase) +
        0.111 * fold -
        0.117 * Math.sin(13 * a + v) -
        0.028 * Math.cos(37 * a + phase)
      const slump = clamp((v - 0.646 - 0.044 * fold) / 0.356, 0, 1)
      const slope = slump * slump * (3 - 2 * slump)
      const grit = 0.098 * Math.sin(31 * a + v * 5 + phase) + 0.076 * Math.cos(a * 19 + v)
      const spread = r * v * (1.008 + wash * v + (grit * 0.415 + 0.18) * slope)
      const plateau = 1.014 + v * v * (edge - 0.347) + 0.126 * Math.cos(a * 5 + phase + v * 4) * v
      const broken = clamp(plateau - (1.024 + grit) * slope - 1.42 * Math.pow(v, 26), -0.337, 1.12)
      const p = offset(base, u * 360, spread, 0, broken * h - 0.067)
      const col = tint('#a6ae82', 0.764 + 0.341 * broken + 0.52 * grit + 0.146 * (rand() - 0.5))
      return [p, col]
    },
    'moor',
  )
  const pos = mesh.geometry.attributes.position
  const top = (angle: number, t: number) => {
    const along = ((((angle / tau) % 1) + 1) % 1) * cols,
      out = clamp(t, 0, 0.997) * rows
    const i = Math.floor(along),
      j = Math.floor(out),
      U = along - i,
      V = out - j
    const n = j * (cols + 1) + i
    const coord = (d: number) =>
      (1 - Math.max(U, V)) * pos.array[3 * n + d] +
      Math.min(U, V) * pos.array[3 * (n + cols + 2) + d] +
      Math.abs(U - V) * pos.array[3 * (n + (U > V ? 1 : cols + 1)) + d]
    return place({ x: coord(0), y: coord(1), z: coord(2) }, 0, -0.021)
  }
  return { mesh, top }
}

/** A spray of woody stems carrying the purple florets of autumn heather. */
export function heather(bloom: boolean) {
  const flower = new Art('blade')
  const r = seeded(7172)
  for (let i = 0; i < 11; i++) {
    const a = 137.507 * i
    const radius = 0.49 * Math.sqrt(r()),
      height = (0.56 + 0.42 * r()) * (1 - 0.91 * radius)
    const q = (u: number, v: number, t = 0) =>
      offset({ x: 0, y: 0, z: 0 }, a, radius * (0.42 + 0.69 * v * v) + t, u, v * height)
    const leaf = tint('#737e35', 0.609 + r() * 0.478)
    const bud = bloom ? tint('#b35691', 0.624 + r() * 0.911) : tint('#a6b549', 0.74 + r() * 0.218)
    flower.quad(q(-0.063, -0.12), q(0.063, -0.12), q(0.031, 0.82), q(-0.031, 0.82), '#373b19', leaf)
    flower.quad(
      q(0, -0.12, -0.07),
      q(0, -0.12, 0.07),
      q(0, 0.82, 0.039),
      q(0, 0.82, -0.039),
      '#373b19',
      leaf,
    )
    for (const s of [-1, 1]) {
      flower.tri(q(-0.05, 0.637), q(0.05, 0.637), q(0.017 * s, 1.08, s * 0.051), leaf, bud, bud)
      flower.tri(q(-0.013, 0.573), q(0.142 * s, 0.787), q(0, 0.81, 0.062), leaf, bud, bud)
    }
  }
  return flower
}
