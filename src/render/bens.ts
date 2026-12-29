import { clamp, offset, seeded, type Point } from '../course/model'
import { landscapeGrid } from './coast'
import { Art, place, tint } from './art'

const tau = Math.PI * 2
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
