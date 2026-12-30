import { tint, type Art, type Paint } from '../art'
import type { Model } from './kit'

const tau = Math.PI * 2
/** The gilded bell is turned on a lathe, including a flared lip, the
 * receding courses of the neck and the umbrella above the lotus bud. */
export function stupa(m: Model, light: Art) {
  const { p, at, solid, box, ashlar, metal, detail, stone } = m
  const brick = p.color ?? '#c56b39',
    gold = '#ffbe38'
  for (let i = 0; i < 4; i++) {
    const width = 0.66 - i * 0.058
    box(ashlar, 0, 0.023 + i * 0.045, 0, width, 0.048, width, tint(brick, 0.79 + 0.07 * i))
    box(ashlar, 0, 0.042 + i * 0.045, 0, width + 0.01, 0.012, width + 0.01, '#f3a05e')
  }
  box(ashlar, 0, 0.25, 0, 0.447, 0.152, 0.447, brick)
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2,
      c = Math.cos(a),
      s = Math.sin(a)
    const v = (x: number, y: number, d: number) => at(c * x + s * d, y, c * d - s * x)
    box(ashlar, 0.224 * s, 0.222, 0.224 * c, 0.145, 0.156, 0.126, '#cb6d39', 0, 0, a)
    for (const side of [-1, 1]) {
      const f = side * 0.052
      box(stone, 0.281 * s + f * c, 0.21, 0.281 * c - f * s, 0.016, 0.119, 0.035, '#f9b46b', 0, 0, a)
      if (detail)
        box(
          stone,
          0.41 * f * c + 0.287 * s,
          0.2,
          0.287 * c - 0.41 * f * s,
          0.004,
          0.097,
          0.009,
          gold,
          0,
          0,
          a,
        )
    }
    for (const [w, y, d, color] of [
      [0.106, 0.388, 0.289, '#fca049'],
      [0.081, 0.362, 0.292, '#914123'],
      [0.065, 0.335, 0.293, '#f4af51'],
      [0.044, 0.305, 0.294, '#391e24'],
    ] as const) {
      ashlar.tri(v(-w, 0.252, d), v(w, 0.252, d), v(0, y, d), color)
    }
    box(stone, 0.29 * s, 0.2, 0.29 * c, 0.082, 0.109, 0.009, '#321f24', 0, 0, a)
    if (detail) {
      for (let j = 0; j < 5; j++)
        box(
          ashlar,
          s * (0.37 - j * 0.019),
          0.015 * j + 0.105,
          c * (0.37 - j * 0.019),
          // Keep the steps inside the doorposts, whose outside edges
          // used to coincide with the side walls of the staircase.
          0.088,
          0.02,
          0.03,
          '#e2945b',
          0,
          0,
          a,
        )
      solid(light, 'orb', 0.298 * s, 0.198, 0.298 * c, 0.017, 0.031, 0.017, '#ffb43d')
    }
    const x = 0.192 * (c + s),
      z = 0.192 * (c - s)
    solid(ashlar, 'taper', x, 0.36, z, 0.083, 0.086, 0.083, brick)
    solid(metal, 'cone', x, 0.461, z, 0.078, 0.14, 0.078, gold)
  }
  for (let i = 0; i < 3; i++) {
    const w = 0.493 - i * 0.046
    box(ashlar, 0, 0.322 + 0.035 * i, 0, w, 0.038, w, tint(brick, 1.22 - i * 0.14))
    if (detail) box(metal, 0, 0.334 + 0.035 * i, 0, w + 0.007, 0.007, w + 0.007, gold)
  }
  const rings = [
    [0.399, 0.204],
    [0.436, 0.204],
    [0.449, 0.174],
    [0.465, 0.192],
    [0.478, 0.157],
    [0.497, 0.15],
    [0.525, 0.126],
    [0.571, 0.117],
    [0.615, 0.095],
    [0.645, 0.064],
    [0.657, 0.082],
    [0.672, 0.068],
    [0.69, 0.076],
    [0.798, 0.022],
    [0.852, 0.01],
    [0.876, 0.036],
    [0.901, 0.01],
    [0.909, 0.025],
    [0.945, 0.006],
    [1, 0],
  ]
  const n = detail ? 32 : 14
  const q = (j: number, i: number) =>
    at(Math.sin((i * tau) / n) * rings[j][1], rings[j][0], Math.cos((i * tau) / n) * rings[j][1])
  for (let j = 1; j < rings.length; j++) {
    const paint = j < 4 ? tint(brick, 1.12) : tint(gold, j === 6 || j === 11 || j === 16 ? 0.68 : 1.04)
    for (let i = 0; i < n; i++)
      (j < 4 ? ashlar : metal).quad(
        q(j - 1, i),
        q(j - 1, i + 1),
        q(j, i + 1),
        q(j, i),
        paint,
        tint(paint, 1.18),
      )
  }
  if (detail)
    for (let i = 0; i < 8; i++) {
      const r = 0.151 - 0.014 * i
      solid(metal, 'round', 0, 0.692 + 0.015 * i, 0, r, 0.006, r, '#ffd56c')
    }
  solid(light, 'orb', 0, 0.97, 0, 0.012, 0.023, 0.012, '#ffe086')
}

/** Each fabric gore bows outward between two continuous seams. */
export function balloon(m: Model, light: Art) {
  const { p, at, cloth, box, beam, wood, metal, detail } = m
  const panels = detail ? 20 : 16,
    folds = detail ? 4 : 2,
    n = panels * folds
  const red = p.color ?? '#db4325'
  const sections = [
    [0.143, 0.062],
    [0.189, 0.079],
    [0.258, 0.14],
    [0.382, 0.23],
    [0.511, 0.306],
    [0.63, 0.336],
    [0.724, 0.333],
    [0.825, 0.301],
    [0.908, 0.239],
    [0.966, 0.151],
    [0.992, 0.082],
    [1, 0],
  ]
  const fabric = (s: number, i: number) => {
    const [y, r] = sections[s],
      a = (tau * i) / n
    const radius = r * (0.963 + 0.037 * Math.sin((Math.PI * (i % folds)) / folds))
    return at(Math.cos(a) * radius, y, Math.sin(a) * radius)
  }
  for (let i = 0; i < n; i++) {
    const panel = Math.floor(i / folds)
    for (let j = 1; j < sections.length; j++) {
      const colour: Paint =
        j < 2
          ? '#492928'
          : (j === 4 || j === 5) && panel % 2 === 0
            ? '#ffd990'
            : panel % 4 === 0
              ? '#ffe9b8'
              : panel % 4 === 1
                ? tint(red, 0.59)
                : red
      cloth.quad(
        fabric(j - 1, i),
        fabric(j - 1, i + 1),
        fabric(j, i + 1),
        fabric(j, i),
        tint(colour, j === 2 ? 1.73 : 0.91),
        colour,
      )
    }
    if (i % folds === 0 && panel % 2 === 0)
      beam(
        metal,
        fabric(0, i),
        at(0.033 * Math.cos((tau * i) / n), 0.06, 0.03 * Math.sin((tau * i) / n)),
        0.0029,
        '#432322',
      )
  }
  box(wood, 0, 0.035, 0, 0.077, 0.059, 0.068, '#996136')
  box(wood, 0, 0.063, 0, 0.087, 0.012, 0.074, '#562e22')
  box(metal, 0, 0.109, 0, 0.042, 0.016, 0.04, '#3b3835')
  m.solid(light, 'cone', 0, 0.144, 0, 0.033, 0.062, 0.033, '#ffb731')
  if (detail)
    for (const side of [-1, 1])
      for (const dir of [-1, 1])
        beam(
          metal,
          at(0.037 * side, 0.058, 0.031 * dir),
          at(0.017 * side, 0.11, 0.017 * dir),
          0.004,
          '#49302a',
        )
}
