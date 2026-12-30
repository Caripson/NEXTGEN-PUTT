import { geraniumLeaf, pelargonium } from './pelargonium'
import { DEG, offset, seeded, type Point } from '../../course/model'
import { tint, type Art, type Paint } from '../art'
import type { Batches } from './kit'
import { lifebuoy } from './lifebuoy'

type Finishes = Pick<Batches, 'tile' | 'pane' | 'siding' | 'green' | 'metal' | 'wood'>

/** The same shed is available to authors, by the Stockholm jetty and as
 * smaller silhouettes at the far end of the Dutch canal. */
export function house(
  art: Art,
  p: Point,
  size: number,
  yaw = 0,
  color: Paint = '#b7382a',
  finishes?: Finishes,
  mirror = false,
) {
  const flip = mirror ? -1 : 1
  const at = (x: number, y: number, z: number) => offset(p, yaw, z * size, x * size * flip, y * size)
  const box = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    c: Paint,
    rz = 0,
    batch = art,
  ) => batch.put('box', at(x, y, z), w * size, h * size, l * size, c, yaw * DEG, 0, rz * flip)
  const pipe = (a: Point, b: Point, diameter: number, paint: Paint) =>
    (finishes?.metal ?? art).beam(a, b, diameter * size, paint)
  const trim = '#fff4da'
  const rnd = seeded(73421)
  const roof = finishes ? '#914531' : '#514341'
  box(0, 0.349, 0, 1, 0.702, 1.42, color, 0, finishes?.siding)
  for (const s of [-1, 1]) {
    const gable = s * 0.71
    // Gables and the ventilated eaves. Extend the red wall under both
    // roof planes so daylight can't get into the loft from below.
    art.tri(at(-0.5, 0.699, gable), at(0.5, 0.699, gable), at(0, 1.04, gable), color)
    box(s * 0.277, 0.848, 0, 0.678, 0.058, 1.594, '#392c28', -s * 0.598)
    if (finishes) {
      for (let i = 0; i < 7; i++) {
        const t = i * 0.081
        box(
          s * (t + 0.041),
          1.047 - 0.681 * t,
          0,
          0.105,
          0.03,
          1.606,
          tint(roof, 0.83 + rnd() * 0.39),
          -s * 0.641,
          finishes.tile,
        )
      }
      for (let j = -11; j <= 11; j++) {
        const z = j * 0.0598
        const base = 0.014 + 0.008 * rnd()
        const h = 0.658 - base
        box(
          0.502 * s,
          base + h / 2,
          z,
          0.012,
          h,
          0.0561,
          tint(color, 0.85 + rnd() * 0.26),
          0,
          finishes.siding,
        )
        if (j % 2 === 0) box(0.51 * s, 0.343, z, 0.011, 0.645, 0.011, tint(color, 0.78))
        if (Math.abs(j) >= 8) continue
        const y = 0.984 - Math.abs(z) * 0.674
        const start = Math.abs(j) < 5 ? 0.59 : 0.024
        box(
          z,
          (start + y) / 2,
          s * 0.711,
          0.0563,
          y - start,
          0.014,
          tint(color, 0.84 + rnd() * 0.27),
          0,
          finishes.siding,
        )
      }
      // Copper gutter, downpipe, elbow and straps.
      pipe(at(s * 0.565, 0.643, -0.794), at(s * 0.565, 0.643, 0.794), 0.039, '#584432')
      pipe(at(s * 0.565, 0.648, 0.652), at(s * 0.54, 0.58, 0.652), 0.032, '#665448')
      pipe(at(s * 0.54, 0.59, 0.652), at(s * 0.54, 0.061, 0.652), 0.031, '#6d5647')
      pipe(at(s * 0.54, 0.061, 0.652), at(s * 0.588, 0.032, 0.652), 0.032, '#675341')
      for (const y of [0.132, 0.507])
        box(s * 0.535, y, 0.652, 0.047, 0.012, 0.036, '#342f28', 0, finishes.metal)
      box(0.507 * s, 0.618, 0, 0.032, 0.041, 1.414, '#392721')
      // Shiplapped double doors and rubbed brass handles.
      for (let j = -4; j < 4; j++)
        box(
          (j + 0.5) * 0.058,
          0.264,
          s * 0.752,
          0.055,
          0.523,
          0.019,
          tint('#643022', 0.76 + rnd() * 0.44),
          0,
          finishes.siding,
        )
      for (const k of [-1, 1]) {
        for (const y of [0.087, 0.451]) {
          box(k * 0.124, y, s * 0.766, 0.209, 0.044, 0.016, '#86412d', 0, finishes.wood)
          box(k * 0.197, y, s * 0.779, 0.122, 0.015, 0.012, '#36383a', 0, finishes.metal)
          for (const u of [0.171, 0.222])
            finishes.metal.put(
              'leaf',
              at(k * u, y, s * 0.786),
              size * 0.011,
              size * 0.011,
              size * 0.007,
              '#cf9a43',
            )
        }
        pipe(at(k * 0.037, 0.224, s * 0.794), at(k * 0.037, 0.296, s * 0.794), 0.011, '#e8b44d')
      }
      lifebuoy(
        art,
        (x, y) => at(-s * 0.36 + x / size, y / size + 0.342, s * 0.748),
        0.082 * size,
        false,
      )
      box(0, 0.765, s * 0.723, 0.227, 0.147, 0.021, trim)
      box(0, 0.763, s * 0.74, 0.185, 0.11, 0.017, '#29384a', 0, finishes.pane)
      for (const q of [-1, 1]) box(q * 0.032, 0.763, s * 0.752, 0.011, 0.113, 0.009, trim)
      box(0, 0.699, s * 0.74, 0.242, 0.014, 0.056, trim)
    }
    for (const z of [-0.805, 0.805]) box(s * 0.277, 0.852, z, 0.684, 0.065, 0.034, trim, -s * 0.598)
    for (const z of [-0.701, 0.701]) box(0.481 * s, 0.344, z, 0.074, 0.71, 0.081, trim)
    box(0, 0.291, gable, 0.541, 0.581, 0.062, trim)
    box(0, 0.266, s * 0.737, 0.467, 0.529, 0.026, '#472423')
    for (const k of [-1, 1]) {
      box(k * 0.124, 0.27, s * 0.77, 0.032, 0.395, 0.016, '#a95837', -k * 0.458, finishes?.wood)
      box(0.037 * k, 0.257, s * 0.773, 0.021, 0.079, 0.022, '#392b25', 0, finishes?.metal)
    }
    for (let j = 0; j < 3; j++) {
      const z = (j - 1) * 0.443
      box(0.52 * s, 0.42, z, 0.02, 0.276, 0.251, trim)
      if (finishes) {
        box(0.532 * s, 0.42, z, 0.006, 0.243, 0.211, '#44352a')
        for (const k of [-1, 1]) {
          box(0.544 * s, 0.42 + k * 0.119, z, 0.023, 0.013, 0.222, trim)
          box(0.542 * s, 0.42, z + k * 0.0995, 0.019, 0.231, 0.008, '#c7bba1')
        }
      }
      box(0.535 * s, 0.42, z, 0.008, 0.224, 0.195, '#22313c', 0, finishes?.pane)
      box(0.548 * s, 0.42, z, 0.021, 0.229, 0.009, trim)
      for (const y of [0.382, 0.458]) box(0.546 * s, y, z, 0.018, 0.009, 0.198, trim)
      box(0.548 * s, 0.289, z, 0.079, 0.022, 0.28, trim)
      if (!finishes) continue
      box(0.534 * s, 0.56, z, 0.06, 0.016, 0.27, trim, -s * 0.094)
      for (const k of [-1, 1]) {
        box(0.535 * s, 0.421, z + k * 0.104, 0.027, 0.241, 0.015, trim)
        box(0.544 * s, 0.268, z + k * 0.094, 0.029, 0.034, 0.022, '#fff3d4')
        box(0.568 * s, 0.18, z + k * 0.093, 0.101, 0.015, 0.013, '#382b26', 0, finishes.metal)
      }
      // Cascading pelargoniums on the sill.
      box(0.574 * s, 0.22, z, 0.079, 0.074, 0.253, '#724431', 0, finishes.wood)
      box(0.574 * s, 0.249, z, 0.086, 0.013, 0.263, '#955d3f', 0, finishes.wood)
      for (let n = 0; n < 21; n++) {
        const v = -0.119 + n * 0.012
        const length = 0.017 + rnd() * 0.034
        const level = 0.267 + 0.039 * rnd()
        const leaf = (x: number, y: number, a: number) =>
          geraniumLeaf(
            finishes.green,
            at(x * s, y, z + v),
            yaw + s * flip * 90 + rnd() * 112 - 56,
            a - 0.17,
            length * size,
            0.036 * size,
            tint('#70a143', 0.37 + 0.9 * rnd()),
          )
        leaf(0.582 + rnd() * 0.037, level, rnd() * 0.72)
        leaf(0.614 + rnd() * 0.019, level - 0.027, -rnd() * 1.2)
        if (n % 3) continue
        const paint = (n / 3 + j) % 4 === 1 ? '#fff8cd' : j % 2 ? '#fb2949' : '#ff3729'
        pelargonium(
          finishes.green,
          at(s * 0.587, 0.251, z + v),
          at(s * (0.596 + 0.038 * rnd()), level + 0.023, z + v),
          size,
          paint,
          rnd() * 360,
        )
      }
    }
  }
  box(0.23, 1, 0.26, 0.12, 0.43, 0.13, '#883f34')
  box(0.23, 1.213, 0.26, 0.159, 0.052, 0.171, '#695754')
  box(0.23, 1.244, 0.26, 0.128, 0.018, 0.137, '#463635')
  box(0, 1.07, 0, 0.071, 0.058, 1.63, roof)
}
