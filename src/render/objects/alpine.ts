import { tint, type Art } from '../art'
import type { Model } from './kit'

/** A small nave and an octagonal bell roof inspired by the Julian Alps. */
export function chapel(m: Model, light: Art) {
  const { p, at, detail, box, beam, solid, ashlar, metal, tile, stone, painted } = m
  const plaster = '#fff1ce',
    cornice = '#daaa6e',
    roof = p.color ?? '#db7140'
  box(stone, 0, 0.041, 0, 0.383, 0.082, 0.611, '#928068')
  box(ashlar, 0, 0.182, -0.028, 0.318, 0.297, 0.488, plaster)
  solid(ashlar, 'round', 0, 0.171, -0.241, 0.243, 0.277, 0.232, plaster)
  solid(tile, 'cone', 0, 0.38, -0.241, 0.295, 0.173, 0.29, roof)
  for (const s of [-1, 1]) {
    const z = 0.244 * s - 0.028
    ashlar.tri(at(-0.159, 0.324, z), at(0.159, 0.324, z), at(0, 0.489, z), cornice)
    box(tile, 0.092 * s, 0.404, -0.03, 0.267, 0.024, 0.552, roof, 0, -0.753 * s)
    box(ashlar, 0.158 * s, 0.301, -0.031, 0.021, 0.018, 0.497, cornice)
    for (let i = 0; i < 4; i++) {
      const d = -0.221 + 0.12 * i
      box(ashlar, 0.162 * s, 0.186, d - 0.023, 0.018, 0.213, 0.014, cornice)
      box(painted, 0.163 * s, 0.198, d + 0.034, 0.012, 0.094, 0.043, '#434552')
      solid(
        painted,
        'round',
        0.163 * s,
        0.244,
        d + 0.034,
        0.043,
        0.012,
        0.043,
        '#434552',
        0,
        Math.PI * 0.5,
      )
      if (detail) box(light, 0.171 * s, 0.206, d + 0.034, 0.005, 0.079, 0.022, '#f8b85b')
    }
  }
  const front = 0.218
  box(ashlar, 0, 0.352, front, 0.168, 0.592, 0.168, plaster)
  for (const y of [0.104, 0.42, 0.499, 0.635, 0.664])
    box(ashlar, 0, y, front, 0.195, 0.021, 0.195, cornice)
  for (const s of [-1, 1]) {
    box(painted, 0, 0.566, front + s * 0.086, 0.053, 0.089, 0.005, '#282033')
    box(painted, s * 0.086, 0.566, front, 0.005, 0.089, 0.053, '#282033')
    for (const dir of [-1, 1])
      box(ashlar, s * 0.074, 0.354, front + dir * 0.074, 0.032, 0.571, 0.032, '#f1cb88')
    if (detail) {
      solid(painted, 'round', 0, 0.462, front + s * 0.086, 0.064, 0.006, 0.064, '#403334', Math.PI / 2)
      beam(metal, at(0, 0.462, front + s * 0.092), at(-0.02, 0.47, front + s * 0.092), 0.005, '#ffc554')
      beam(
        metal,
        at(0, 0.462, front + s * 0.092),
        at(0.016, 0.481, front + s * 0.092),
        0.005,
        '#ffc554',
      )
    }
  }
  box(m.wood, 0, 0.16, 0.304, 0.079, 0.154, 0.01, '#663127')
  const copper = '#2b5354'
  solid(metal, 'cone', 0, 0.732, front, 0.274, 0.14, 0.274, copper)
  solid(metal, 'sphere', 0, 0.78, front, 0.128, 0.13, 0.128, copper)
  solid(metal, 'cone', 0, 0.857, front, 0.086, 0.172, 0.086, copper)
  solid(metal, 'orb', 0, 0.934, front, 0.026, 0.031, 0.026, '#e69023')
  box(metal, 0, 0.961, front, 0.006, 0.078, 0.006, '#835629')
  box(metal, 0, 0.977, front, 0.043, 0.006, 0.006, '#835629')
}

// Flared branches share the existing spruce atlas and deform with
// the local wind. Three shorter whorls break up the tree's silhouette.
export function larch(m: Model) {
  const { p, at, autumn, h, rnd, detail, stem } = m
  const hue = p.color ?? '#ec9224'
  autumn.fir(stem, p, h, !detail, hue)
  if (detail)
    for (let i = 0; i < 3; i++) {
      const angle = i * 2.399
      const base = at(0.049 * Math.sin(angle), 0.17 + 0.122 * i, 0.049 * Math.cos(angle))
      autumn.fir(stem, base, h * (0.486 + 0.056 * rnd()), true, tint(hue, 0.62 + 0.24 * i))
    }
}

/** A timber rorbu sits above the tide line, with a snow cornice, dark
 * roof underlay, muntins, an eave light and a landing for the catch. */
export function rorbu(m: Model, light: Art) {
  const { at, p, wood, box, beam, siding, detail, painted } = m
  const red = p.color ?? '#c13325',
    trim = '#fff8e4'
  box(wood, 0, 0.178, 0, 0.924, 0.063, 1.26, '#694738')
  box(siding, 0, 0.423, 0, 0.767, 0.461, 0.96, red)
  for (const side of [-1, 1]) {
    const end = side * 0.48
    for (const z of [-0.544, 0, 0.544])
      box(wood, side * 0.389, -0.124, z, 0.056, 0.591, 0.056, '#453126')
    if (detail) beam(wood, at(-0.385, -0.201, end), at(0.385, 0.164, end), 0.031, '#674630', 'box')
    siding.tri(at(-0.383, 0.651, end), at(0.383, 0.651, end), at(0, 0.923, end), red)
    box(wood, 0.213 * side, 0.77, 0, 0.566, 0.054, 1.061, '#342931', 0, -0.609 * side)
    box(painted, 0.213 * side, 0.807, 0, 0.565, 0.058, 1.083, '#e3efff', 0, -0.609 * side)
    box(wood, 0, 0.6, end, 0.769, 0.029, 0.021, trim)
    box(wood, 0, 0.716, end, 0.116, 0.122, 0.038, trim)
    box(light, 0, 0.716, end + 0.024 * side, 0.087, 0.092, 0.009, '#ffd06c')
    box(wood, -0.154, 0.359, end, 0.181, 0.316, 0.039, trim)
    box(siding, -0.154, 0.351, end + side * 0.021, 0.147, 0.288, 0.008, '#35505a')
    box(wood, 0.168, 0.42, end, 0.182, 0.196, 0.038, trim)
    box(light, 0.168, 0.42, end + side * 0.024, 0.151, 0.161, 0.009, '#ffb03f')
    for (const z of [-0.26, 0.068, 0.291]) {
      box(wood, side * 0.383, 0.429, z, 0.049, 0.168, 0.135, trim)
      box(light, side * 0.412, 0.429, z, 0.008, 0.135, 0.109, '#ffc462')
      if (detail) {
        box(wood, side * 0.419, 0.429, z, 0.008, 0.132, 0.009, trim)
        box(wood, side * 0.42, 0.446, z, 0.008, 0.009, 0.111, trim)
      }
    }
    for (const s of [-1, 1]) box(wood, s * 0.373, 0.415, end, 0.04, 0.435, 0.03, trim)
    if (detail) {
      box(wood, 0.168, 0.42, end + side * 0.031, 0.012, 0.16, 0.012, trim)
      box(wood, 0.168, 0.45, end + side * 0.03, 0.154, 0.012, 0.012, trim)
    }
  }
  box(m.stone, 0.17, 0.876, -0.223, 0.079, 0.231, 0.11, '#484550')
}
