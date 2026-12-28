import type { Point } from '../../course/model'
import { tint, type Art, type Paint } from '../art'

type At = (x: number, y: number, z: number) => Point
type Ring = [number, number, number, number] // centreline, centre height, width radius, height radius

/** A recumbent lion carved out of one piece of stone. The long axis is
 * local Z, with the forepaws facing the viewer on a default tee. */
export function sphinx(stone: Art, inlay: Art, at: At, face: Paint, fine: boolean) {
  const under = tint(face, 0.703),
    dark = tint(face, 0.382)
  const gold = '#e6aa46',
    blue = '#254556',
    black = '#362520'
  const m = fine ? 18 : 8
  function loft(shape: Ring[], vertical = false, dx = 0, paint: Paint = face, n = m, power = 0.86) {
    const signed = (x: number) => Math.sign(x) * Math.abs(x) ** power
    const rim = ([z, y, w, r]: Ring, j: number) => {
      const a = (j * 2 * Math.PI) / n,
        t = r * signed(Math.cos(a))
      return at(dx + w * signed(Math.sin(a)), y + (vertical ? 0 : t), z + (vertical ? -t : 0))
    }
    let prev = Array.from({ length: n }, (_, i) => rim(shape[0], i))
    for (let i = 1; i < shape.length; i++) {
      const row = Array.from({ length: n }, (_, j) => rim(shape[i], j))
      const c = tint(paint, 0.871 + 0.129 * Math.min(1, i * 0.58))
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n
        const hue = tint(c, 0.86 + 0.158 * Math.cos((j * 2 * Math.PI) / n))
        stone.quad(prev[j], prev[k], row[k], row[j], hue)
      }
      prev = row
    }
  }
  // Bevels on all four sides of the base, including the line of shadow at the foot.
  const pad = (y: number, x: number, z: number) => [
    at(-x, y, -z),
    at(x, y, -z),
    at(x, y, z),
    at(-x, y, z),
  ]
  let next = pad(-0.052, 0.343, 0.882)
  for (const [y, x, z] of [
    [0.031, 0.343, 0.882],
    [0.056, 0.325, 0.863],
    [0.109, 0.325, 0.863],
    [0.127, 0.312, 0.843],
  ]) {
    const a = next
    next = pad(y, x, z)
    for (let j = 0; j < 4; j++)
      stone.quad(a[j], a[(j + 1) % 4], next[(j + 1) % 4], next[j], y < 0.04 ? dark : under, face)
  }
  stone.quad(next[0], next[1], next[2], next[3], under)
  loft([
    [-0.524, 0.323, 0, 0],
    [-0.475, 0.341, 0.144, 0.195],
    [-0.342, 0.351, 0.218, 0.242],
    [-0.17, 0.323, 0.224, 0.193],
    [0.132, 0.293, 0.177, 0.168],
    [0.419, 0.305, 0.217, 0.21],
    [0.565, 0.306, 0.214, 0.209],
    [0.701, 0.294, 0.169, 0.158],
    [0.769, 0.239, 0.102, 0.107],
    [0.779, 0.211, 0, 0],
  ])
  loft(
    [
      [-0.318, 0.282, 0.197, 0.159],
      [-0.326, 0.409, 0.215, 0.165],
      [-0.319, 0.578, 0.163, 0.147],
      [-0.318, 0.698, 0.123, 0.114],
      [-0.332, 0.813, 0.128, 0.137],
    ],
    true,
  )
  const foot = (side: number) => {
    const x = side * 0.153
    loft(
      [
        [-0.814, 0.158, 0, 0],
        [-0.797, 0.169, 0.072, 0.054],
        [-0.732, 0.186, 0.099, 0.085],
        [-0.624, 0.193, 0.085, 0.082],
        [-0.426, 0.209, 0.081, 0.102],
        [-0.328, 0.273, 0.099, 0.151],
        [-0.213, 0.327, 0.072, 0.179],
        [-0.107, 0.285, 0.041, 0.105],
      ],
      false,
      x,
      face,
      fine ? 12 : 6,
    )
    if (fine)
      for (let j = -1; j < 3; j++)
        loft(
          [
            [-0.834, 0.162, 0, 0],
            [-0.822, 0.167, 0.021, 0.036],
            [-0.795, 0.171, 0.025, 0.049],
            [-0.756, 0.18, 0.024, 0.054],
          ],
          false,
          x + (j - 0.5) * 0.043,
          face,
          8,
        )
    loft(
      [
        [0.053, 0.145, 0, 0],
        [0.086, 0.164, 0.062, 0.047],
        [0.246, 0.173, 0.069, 0.075],
        [0.287, 0.218, 0.073, 0.118],
        [0.435, 0.273, 0.111, 0.169],
        [0.577, 0.243, 0.095, 0.135],
        [0.671, 0.218, 0.057, 0.092],
        [0.703, 0.191, 0, 0],
      ],
      false,
      x * 1.078,
      face,
      fine ? 13 : 6,
    )
  }
  // Profile includes a squared jaw, a shallow eye socket and a brow ridge.
  loft(
    [
      [-0.383, 0.628, 0.021, 0.043],
      [-0.396, 0.648, 0.071, 0.072],
      [-0.373, 0.694, 0.102, 0.099],
      [-0.363, 0.739, 0.117, 0.11],
      [-0.357, 0.779, 0.124, 0.108],
      [-0.362, 0.812, 0.126, 0.118],
      [-0.34, 0.88, 0.132, 0.131],
      [-0.32, 0.932, 0.112, 0.094],
      [-0.319, 0.951, 0, 0],
    ],
    true,
    0,
    face,
    fine ? 24 : 10,
    0.733,
  )
  loft(
    [
      [-0.468, 0.715, 0, 0],
      [-0.473, 0.729, 0.029, 0.035],
      [-0.473, 0.749, 0.023, 0.04],
      [-0.465, 0.805, 0.013, 0.012],
    ],
    true,
    0,
    face,
    8,
  )
  // The headcloth flares out over the ears and folds back across the chest.
  for (const s of [-1, 1]) {
    foot(s)
    const hood = (u: number, v: number, back: boolean) => {
      const h = 1 - v
      const x = 0.179 + 0.054 * Math.sin(2.59 * Math.PI * v + 0.537) - 0.097 * h ** 11 + 0.055 * v ** 3
      const left = 0.119 - 0.053 * h ** 5 - 0.038 * v ** 2
      const y =
        0.995 -
        0.531 * v -
        0.089 * u * h ** 4 +
        0.027 * u * Math.sin(2 * Math.PI * v) -
        0.074 * u ** 2 * v ** 6
      const z = back ? -0.123 + 0.085 * Math.sin(Math.PI * v) : -0.456 + 0.139 * u ** 2 - 0.092 * v ** 3
      return at((left + (x - left) * u) * s, y, z)
    }
    const rows = fine ? 24 : 9,
      cols = fine ? 5 : 1
    for (let j = 0; j < rows; j++) {
      const v = j / rows,
        w = (j + 1) / rows
      for (let i = 0; i < cols; i++) {
        const a = i / cols,
          b = (i + 1) / cols
        for (const back of [false, true]) {
          const color = j % 2 ? blue : gold
          const art = back ? stone : inlay
          art.quad(
            hood(a, v, back),
            hood(b, v, back),
            hood(b, w, back),
            hood(a, w, back),
            back ? face : color,
          )
        }
        for (const t of j === 0 ? [0] : j === rows - 1 ? [1] : [])
          stone.quad(hood(a, t, false), hood(b, t, false), hood(b, t, true), hood(a, t, true), under)
      }
      for (const u of [0, 1])
        stone.quad(
          hood(u, v, false),
          hood(u, w, false),
          hood(u, w, true),
          hood(u, v, true),
          under,
          face,
        )
    }
    const outer = at(s * 0.092, 0.781, -0.451),
      inner = at(s * 0.022, 0.774, -0.471)
    const upper = at(s * 0.056, 0.792, -0.477),
      lower = at(s * 0.049, 0.769, -0.471)
    inlay.quad(inner, upper, outer, lower, black)
    if (fine) {
      inlay.tri(
        at(s * 0.022, 0.803, -0.48),
        at(s * 0.103, 0.819, -0.454),
        at(s * 0.06, 0.819, -0.476),
        dark,
      )
      inlay.tri(
        at(s * 0.094, 0.78, -0.451),
        at(s * 0.071, 0.784, -0.463),
        at(s * 0.113, 0.803, -0.432),
        black,
      )
      stone.tri(at(s * 0.024, 0.77, -0.471), lower, at(s * 0.085, 0.751, -0.458), under)
    }
    stone.tri(at(0, 0.698, -0.484), at(s * 0.047, 0.693, -0.47), at(0, 0.688, -0.48), dark)
    stone.tri(at(0, 0.684, -0.482), at(s * 0.047, 0.693, -0.47), at(0, 0.676, -0.474), under)
  }
  loft(
    [
      [-0.294, 0.829, 0.106, 0.114],
      [-0.298, 0.882, 0.157, 0.171],
      [-0.328, 0.932, 0.148, 0.135],
      [-0.303, 0.984, 0.102, 0.128],
      [-0.317, 1, 0, 0],
    ],
    true,
    0,
    under,
    m,
    0.85,
  )
  for (let i = 0; i < 6; i++) {
    const a = (i - 3) / 3,
      b = (i - 2) / 3
    const band = (k: number, t: number) =>
      at(0.139 * k, 0.877 + 0.032 * t - 0.016 * k * k, -0.476 + 0.065 * k * k)
    inlay.quad(band(a, 0), band(b, 0), band(b, 1), band(a, 1), gold)
  }
  inlay.tri(at(-0.03, 0.921, -0.477), at(0.03, 0.921, -0.477), at(0, 0.841, -0.485), gold)
  inlay.tri(at(-0.023, 0.918, -0.48), at(0.023, 0.918, -0.48), at(0, 0.958, -0.457), blue)
  // A short curled tail along the haunches.
  if (fine) {
    let v = at(0.024, 0.23, 0.724)
    for (let i = 0; i <= 16; i++) {
      const a = i * 0.143
      const q = at(
        0.041 + 0.246 * Math.sin(a),
        0.177 + 0.047 * Math.cos(a * 1.45),
        0.582 + 0.198 * Math.cos(a),
      )
      stone.quad(
        at(0.03 + 0.246 * Math.sin(a), 0.131, 0.587 + 0.198 * Math.cos(a)),
        q,
        v,
        at(0.03 + 0.246 * Math.sin(a - 0.143), 0.131, 0.587 + 0.198 * Math.cos(a - 0.143)),
        under,
      )
      v = q
    }
  }
}
