import type { Model } from './kit'
import { tint, type Art } from '../art'

/** Four tapering piers curve into the broadcast mast. The crossed ties
 * and the two public observation decks follow the same profile. */
export function tower(m: Model, light: Art) {
  const { p, at, beam, box, metal, detail } = m
  const red = p.color ?? '#fc492c',
    white = '#ffead8',
    amber = '#ff9f3c'
  const levels = [
    [0, 0.151],
    [0.107, 0.097],
    [0.185, 0.064],
    [0.289, 0.044],
    [0.383, 0.035],
    [0.466, 0.029],
    [0.54, 0.025],
    [0.638, 0.019],
    [0.719, 0.012],
    [0.779, 0.009],
  ]
  const section = (i: number, side: number, s: number) => {
    const [y, r] = levels[i]
    return side < 2 ? at((side * 2 - 1) * r, y, s * r) : at(s * r, y, (side * 2 - 5) * r)
  }
  for (let i = 1; i < levels.length; i++) {
    const paint = i === 4 || i === 7 ? white : red,
      w = i > 5 ? 0.004 : 0.0075
    for (let side = 0; side < 4; side++) {
      const lo = section(i - 1, side, -1),
        hi = section(i, side, 1)
      if (side < 2)
        for (const d of [-1, 1]) {
          beam(metal, section(i - 1, side, d), section(i, side, d), w * 2, paint, 'box')
          beam(light, section(i - 1, side, d), section(i, side, d), w * 0.84, amber, 'box')
          if (detail || i < 5) {
            const a = section(i - 1, side, d),
              b = section(i, side, d)
            beam(
              light,
              { ...a, x: a.x + (side * 2 - 1) * w },
              { ...b, x: b.x + (side * 2 - 1) * w },
              w * 0.43,
              i === 7 ? white : amber,
              'box',
            )
          }
        }
      beam(metal, section(i, side, -1), hi, w, paint, 'box')
      beam(light, lo, hi, w * 0.51, i === 7 ? white : '#ff6d36', 'box')
      beam(metal, section(i - 1, side, 1), section(i, side, -1), w * 0.57, paint, 'box')
    }
  }
  for (const [y, w] of [
    [0.452, 0.116],
    [0.737, 0.066],
  ]) {
    box(metal, 0, y, 0, w, 0.039, w, red)
    box(light, 0, y, 0, w + 0.002, 0.017, w + 0.002, '#ffecb6')
    box(metal, 0, y + 0.023, 0, w + 0.014, 0.012, w + 0.014, white)
    if (detail)
      for (const side of [-1, 1])
        for (let i = -5; i <= 5; i++) {
          box(metal, side * 0.51 * w, y, (i * w) / 11, 0.004, 0.017, 0.002, '#7c4132')
          box(metal, (i * w) / 11, y, side * 0.51 * w, 0.002, 0.017, 0.004, '#7c4132')
        }
  }
  for (let i = 0; i < 8; i++) {
    const r = 0.019 - 0.002 * i
    box(i % 2 ? light : metal, 0, 0.788 + i * 0.027, 0, r, 0.028, r, i % 2 ? red : white)
  }
  m.solid(light, 'orb', 0, 0.994, 0, 0.012, 0.011, 0.012, '#ffedd5')
}

// Hand-drawn stroke paths for 東京. No font or canvas dependency in the model.
const kanji = [
  [
    [-5, 4, 5, 4],
    [-3.4, 2.4, 3.4, 2.4],
    [3.4, 2.4, 3.4, -1.7],
    [3.4, -1.7, -3.4, -1.7],
    [-3.4, -1.7, -3.4, 2.4],
    [-3.4, 0.42, 3.4, 0.42],
    [0, 5.6, 0, -5.4],
    [0, -1.7, -4.7, -5],
    [0, -1.7, 4.7, -5],
  ],
  [
    [-4.9, 3.5, 4.9, 3.5],
    [0, 5.2, 0, 3.5],
    [-3.1, 1.9, 3.1, 1.9],
    [3.1, 1.9, 3.1, -1.1],
    [3.1, -1.1, -3.1, -1.1],
    [-3.1, -1.1, -3.1, 1.9],
    [0, -1.1, 0, -5.3],
    [0, -5.3, -1.7, -5.3],
    [-2.2, -2.49, -4.7, -4.6],
    [2.2, -2.49, 4.7, -4.6],
  ],
]
export function neonSign(m: Model, light: Art) {
  const { p, at, box, metal, beam } = m
  const paint = p.color ?? '#ff3376'
  box(metal, 0, 0.465, 0, 0.078, 0.93, 0.078, '#34445c')
  box(metal, 0, 0.598, 0, 0.337, 0.802, 0.073, '#381e36')
  for (const s of [-1, 1]) {
    box(light, 0.154 * s, 0.598, 0, 0.009, 0.762, 0.082, paint)
    box(light, 0, 0.598 + 0.38 * s, 0, 0.311, 0.009, 0.082, paint)
    for (const [j, glyph] of kanji.entries()) {
      const point = (x: number, y: number) =>
        at(s * x * 0.0216, 0.823 - 0.287 * j + y * 0.0216, -0.047 * s)
      for (const [x, y, a, b] of glyph)
        beam(light, point(x, y), point(a, b), 0.015, j === 0 ? '#fff5de' : tint(paint, 1.7), 'box')
    }
    for (let i = -2; i <= 2; i++) box(light, i * 0.05, 0.312, 0, 0.024, 0.042, 0.082, tint(paint, 1.43))
  }
}

export function train(m: Model, light: Art) {
  const { at, p, box, beam, metal, painted, detail } = m
  const accent = p.color ?? '#15b6b5'
  box(metal, 0, 0.178, 0, 2.87, 0.213, 0.679, '#17192a')
  box(painted, 0, 0.541, 0, 3.076, 0.699, 0.794, '#f3efe0')
  box(metal, 0, 0.933, 0, 3, 0.104, 0.725, '#828699')
  for (const s of [-1, 1]) {
    box(light, 0, 0.381, s * 0.401, 3.065, 0.063, 0.017, accent)
    box(painted, 0, 0.68, s * 0.403, 3.068, 0.322, 0.02, '#142234')
    for (let i = 0; i < 11; i++) {
      const door = i % 4 === 1,
        x = (i - 5) * 0.271
      box(
        light,
        x,
        0.682,
        s * 0.416,
        door ? 0.16 : 0.227,
        0.19,
        0.013,
        i % 3 === 0 ? '#ffe6b4' : '#fffad9',
      )
      if (door) {
        box(metal, x, 0.513, s * 0.428, 0.019, 0.606, 0.015, '#455165')
        if (detail)
          for (const j of [-1, 1])
            box(metal, x + j * 0.118, 0.513, s * 0.428, 0.012, 0.605, 0.015, '#455165')
      }
    }
    box(metal, 1.548 * s, 0.628, 0, 0.043, 0.493, 0.741, '#162b41')
    box(light, 1.573 * s, 0.788, 0, 0.017, 0.076, 0.342, accent)
    for (const j of [-1, 1]) {
      box(light, 1.571 * s, 0.406, 0.265 * j, 0.035, 0.084, 0.115, s === 1 ? '#ffffdd' : '#ff163a')
      if (detail)
        beam(metal, at(1.165 * s, 0.108, 0.35 * j), at(1.165 * s, 0.108, 0.411 * j), 0.216, '#282d38')
    }
  }
}

export function cableCar(m: Model, light: Art) {
  const { at, p, box, beam, metal, glass, painted } = m
  const paint = p.color ?? '#ffac1d'
  box(painted, 0, 0.135, 0, 0.86, 0.244, 0.59, paint)
  box(metal, 0, 0.06, 0, 0.891, 0.036, 0.617, '#25344a')
  box(glass, 0, 0.401, 0, 0.828, 0.37, 0.549, '#28637b')
  box(painted, 0, 0.61, 0, 0.889, 0.072, 0.626, paint)
  box(light, 0, 0.557, 0, 0.841, 0.016, 0.561, '#fff6c2')
  for (const side of [-1, 1]) {
    for (let i = -2; i <= 2; i++)
      box(metal, i * 0.207, 0.409, 0.28 * side, 0.026, 0.377, 0.023, '#2a2a3a')
    beam(metal, at(0.26 * side, 0.651, 0), at(0.06 * side, 0.911, 0), 0.04, '#253249')
    beam(metal, at(0.17 * side, 0.945, -0.058), at(0.17 * side, 0.945, 0.058), 0.109, '#333a41')
  }
  box(metal, 0, 0.917, 0, 0.41, 0.048, 0.073, '#282d33')
}
