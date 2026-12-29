import { tint, type Art, type Paint } from '../art'
import type { Model } from './kit'

/** Layered flowstone grows in rings, with the same vertical grooves
 * running all the way from a wide wet base to the rounded tip. */
export function speleothems(m: Model) {
  const { p, at, flowstone, rnd, detail } = m
  const hue = p.color ?? '#7f909c'
  const columns = [
    [0.06, 0.12, 1, 0.165],
    [-0.179, -0.05, 0.734, 0.138],
    [0.215, -0.164, 0.478, 0.154],
    [-0.042, -0.204, 0.298, 0.1],
    [0.28, 0.094, 0.332, 0.085],
  ]
  for (const [x, z, height, radius] of columns.slice(0, detail ? 5 : 3)) {
    const n = detail ? 16 : 9
    const groove = Array.from({ length: n }, () => 1 - rnd() * 0.32)
    let prev = Array.from({ length: n }, (_, i) =>
      at(
        x + radius * groove[i] * Math.cos((i * 6.283) / n) * 1.24,
        -0.04,
        z + radius * groove[i] * Math.sin((i * 6.283) / n) * 1.24,
      ),
    )
    for (const [y, r] of [
      [0.08, 1.08],
      [0.25, 0.89],
      [0.37, 0.69],
      [0.67, 0.52],
      [0.81, 0.34],
      [0.868, 0.367],
      [0.963, 0.26],
      [1, 0],
    ]) {
      const next = groove.map((g, i) =>
        at(
          x + r * radius * g * Math.cos((i * 6.283) / n) + 0.029 * y,
          (y + (rnd() - 0.5) * 0.091 * r) * height,
          z + r * radius * g * Math.sin((i * 6.283) / n),
        ),
      )
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n,
          tone = tint(hue, groove[i] * (y + 0.35))
        flowstone.quad(prev[i], prev[j], next[j], next[i], tone, tint(tone, 1.31))
      }
      prev = next
    }
  }
}

export function glowArch(m: Model, light: Art) {
  const { at, p, beam, solid, detail, rnd } = m
  const hue = p.color ?? '#48f3ff'
  const segments = detail ? 28 : 16
  const rib = (i: number, r: number, z: number) => {
    const a = (i / segments) * Math.PI
    return at(Math.cos(a) * (0.59 + r), Math.sin(a) * (0.885 + r), z)
  }
  for (let i = 0; i < segments; i++) {
    const a = rib(i, 0, 0),
      b = rib(i + 1, 0, 0)
    beam(m.flowstone, a, b, 0.26, '#446078', 'hex')
    const radius = 0.12 + rnd() * 0.14
    m.flowstone.put(
      'clod',
      a,
      m.h * radius,
      m.h * (0.255 + rnd() * 0.12),
      m.h * (0.221 + rnd() * 0.18),
      tint('#4a6374', 0.79 + 0.42 * rnd()),
      rnd() * 3,
      0,
      -0.67 * Math.cos((i * Math.PI) / segments),
    )
    if (i < segments * 0.18 || i > segments * 0.82) continue
    for (let j = 0; j < (detail ? 6 : 3); j++) {
      const depth = rnd() * 0.314 - 0.157
      const root = rib(i + rnd(), -0.13, depth)
      const lower = { ...root, y: root.y - m.h * (0.036 + rnd() * 0.188) }
      if (j === 0) beam(m.flowstone, root, lower, 0.045, '#5b7085', 'taper')
      else {
        beam(m.filament, root, lower, 0.0016, '#68bbc5')
        light.put('orb', lower, m.h * 0.008, m.h * 0.013, m.h * 0.008, tint(hue, 1.2 + rnd()))
      }
    }
  }
  for (const side of [-1, 1])
    solid(m.flowstone, 'stone', 0.58 * side, 0.085, 0, 0.42, 0.36, 0.56, '#465874')
}

/** Interrupted blue fracture bands wrap around a pitched, snow-capped slab. */
export function iceberg(m: Model) {
  const { at, p, rnd, detail, stone, crystal } = m
  const ice = p.color ?? '#91ddff'
  const n = detail ? 15 : 9
  const rims = Array.from({ length: n }, (_, i) => {
    const a = (i * 2 * Math.PI) / n,
      r = 0.61 + rnd() * 0.23
    const x = r * Math.cos(a),
      z = r * Math.sin(a) * 0.81
    const y = 0.29 + 0.22 * Math.cos(a + 1) + 0.075 * rnd()
    return [
      at(x * 0.82, -0.27, z * 0.9),
      at(x, y * 0.44, z),
      at(x * 0.956, y * 0.89, z * 0.974),
      at(0.9 * x, y, 0.9 * z),
      at(x * 0.46 + 0.16, y * 0.69 + 0.36, z * 0.49),
    ]
  })
  const crest = at(0.23, 1, -0.154)
  for (const [i, ring] of rims.entries()) {
    const b = rims[(i + 1) % n]
    const paints: Paint[] = [tint(ice, 0.2), ice, '#defafa', '#e4faff']
    for (let j = 0; j < 4; j++)
      (j < 2 ? crystal : stone).quad(
        ring[j],
        b[j],
        b[j + 1],
        ring[j + 1],
        tint(paints[j], 0.84 + 0.19 * rnd()),
        tint(paints[j], 1.22),
      )
    stone.tri(ring[4], b[4], crest, '#def6ff', '#a3e6f4', '#fffef9')
  }
}
