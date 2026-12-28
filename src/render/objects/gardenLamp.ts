import { DEG, offset } from '../../course/model'
import { tint, type Art } from '../art'
import type { Model } from './kit'
import type { Lantern } from './lamps'

/** Carved stone lantern. Radii, heights and offsets are fractions of the
 * overall height. The light, the halo and the playable-deck light atlas
 * share the centre of the actual open lantern chamber. */
export function gardenLamp(model: Model, paper: Art): Lantern {
  const { p, at, h, detail, court: stone } = model
  const body = p.color ?? '#968d80'
  const grey = (n: number) => tint(body, n)
  const base = (y: number, r: number, a: number) => offset(p, p.yaw + a, r * h, 0, y * h)
  // Connect continuous sections around the axis. Increasing angles go
  // clockwise as seen from above. Wind the faces towards the outside.
  const turn = (rows: number[][], n: number) => {
    for (let i = 1; i < rows.length; i++) {
      const [y0, r0, t0] = rows[i - 1],
        [y1, r1, t1] = rows[i]
      for (let j = 0; j < n; j++) {
        const a = (j * 360) / n + 30,
          b = ((j + 1) * 360) / n + 30
        const light = 0.973 + 0.042 * Math.cos(j * 2.7 + i)
        const c = grey(t0 * light),
          d = grey(t1 * light)
        if (!r0) stone.tri(base(y0, r0, a), base(y1, r1, a), base(y1, r1, b), c, d, d)
        else if (!r1) stone.tri(base(y0, r0, b), base(y0, r0, a), base(y1, r1, a), c, c, d)
        else stone.quad(base(y0, r0, b), base(y0, r0, a), base(y1, r1, a), base(y1, r1, b), c, d)
      }
    }
  }
  turn(
    [
      [-0.016, 0, 0.39],
      [-0.016, 0.226, 0.59],
      [0.04, 0.226, 0.88],
      [0.069, 0.191, 1.12],
      [0.073, 0.164, 0.839],
      [0.118, 0.123, 0.943],
      [0.119, 0, 0.82],
    ],
    6,
  )
  turn(
    [
      [0.116, 0.114, 0.83],
      [0.145, 0.116, 0.828],
      [0.16, 0.087, 0.691],
      [0.192, 0.078, 1.022],
      [0.432, 0.063, 0.87],
      [0.463, 0.086, 0.619],
      [0.479, 0.119, 0.8],
      [0.518, 0.135, 0.58],
    ],
    detail ? 18 : 8,
  )
  if (detail) {
    for (const y of [0.209, 0.391])
      turn(
        [
          [y - 0.008, 0.067, 0.88],
          [y, 0.081, 1.05],
          [y + 0.008, 0.075, 0.88],
        ],
        18,
      )
  }
  turn(
    [
      [0.492, 0.071, 0.524],
      [0.516, 0.134, 0.659],
      [0.529, 0.177, 0.736],
      [0.553, 0.206, 0.87],
      [0.574, 0.206, 0.912],
      [0.59, 0.186, 1.08],
      [0.6, 0.141, 0.71],
      [0.6, 0, 0.799],
    ],
    6,
  )
  // Six real openings. An interior bevel reveals their thickness from
  // oblique angles. Two round windows alternate with lattice panels.
  const apothem = 0.143 * Math.cos(Math.PI / 6)
  for (let f = 0; f < 6; f++) {
    const a = f * 60 + p.yaw
    const face = (x: number, y: number, d = apothem) => offset(p, a, d * h, x * h, y * h)
    const circle = f % 3 === 0,
      n = circle && detail ? 24 : 8
    const ring = (j: number) => {
      const theta = (j / n) * Math.PI * 2
      const x = Math.cos(theta),
        y = Math.sin(theta)
      const k = 1 / Math.max(Math.abs(x), Math.abs(y))
      const half = circle ? 0.052 : 0.047 * k,
        height = circle ? 0.052 : 0.072 * k
      return {
        outside: face(0.0715 * x * k, 0.698 + 0.099 * y * k),
        lip: face(half * x, 0.698 + height * y),
        inset: face(half * x * 0.938, 0.698 + height * y * 0.945, apothem - 0.021),
      }
    }
    let prev = ring(0)
    for (let j = 1; j <= n; j++) {
      const b = ring(j)
      stone.quad(prev.outside, prev.lip, b.lip, b.outside, grey(0.88))
      stone.quad(prev.lip, prev.inset, b.inset, b.lip, grey(0.63), grey(0.88))
      prev = b
    }
    if (!circle && detail)
      for (const q of [-1, 1]) {
        const x = 0.017 * q
        stone.put(
          'box',
          face(x, 0.697, apothem - 0.009),
          h * 0.008,
          h * 0.152,
          h * 0.013,
          grey(0.39),
          a * DEG,
        )
      }
  }
  const center = at(0, 0.698, 0)
  paper.put('round', center, h * 0.205, h * 0.199, h * 0.205, '#ffe4a0')
  // Stone umbrella. Each of the six hips lifts at the tip, with a much
  // thinner rim than the central ridge. The cap seals against the finial.
  turn(
    [
      [0.795, 0, 0.49],
      [0.795, 0.142, 0.491],
      [0.815, 0.179, 0.78],
      [0.83, 0.178, 0.69],
    ],
    6,
  )
  const roof = [
    [0.83, 0.169, 0, 0.51],
    [0.792, 0.282, 0.025, 0.6],
    [0.81, 0.291, 0.029, 0.827],
    [0.838, 0.252, 0.017, 1.167],
    [0.868, 0.137, 0.004, 0.946],
    [0.914, 0.062, 0, 1.15],
  ]
  for (let f = 0; f < 6; f++) {
    const a = f * 60 - 30
    const m = detail ? 6 : 2
    const section = (i: number, j: number) => {
      const [y, r, lift] = roof[i]
      const s = j / m
      const depth = r * Math.cos(30 * DEG)
      const right = (s - 0.5) * r
      const rise = y + lift * (s * 2 - 1) ** 4
      return offset(p, p.yaw + a + 30, depth * h, right * h, rise * h)
    }
    for (let i = 1; i < roof.length; i++)
      for (let j = 0; j < m; j++)
        stone.quad(
          section(i - 1, j + 1),
          section(i - 1, j),
          section(i, j),
          section(i, j + 1),
          grey(roof[i - 1][3]),
          grey(roof[i][3]),
        )
  }
  turn(
    [
      [0.903, 0.066, 0.671],
      [0.919, 0.064, 1.1],
      [0.926, 0.036, 0.634],
      [0.946, 0.042, 0.877],
      [0.963, 0.036, 1.09],
      [0.986, 0.013, 1.162],
      [1, 0, 0.84],
    ],
    detail ? 14 : 7,
  )
  return { center, size: 1.55 * h }
}
