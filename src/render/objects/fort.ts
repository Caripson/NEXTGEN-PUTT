import { DEG, offset, type Point } from '../../course/model'
import { tint, type Art } from '../art'
import type { Model } from './kit'

type At = (x: number, y: number, d: number) => Point
const chalk = '#d3c5a5',
  midnight = '#103665',
  gold = '#ecb74a',
  wrought = '#363132'
/** A small enamel shield and a hand-cut thistle, laid over the centre stone.
 * z always faces out from the wall, so the shield can curve with a tower. */
function arms(art: Art, q: At) {
  const shape = [
    [-0.42, 0.5],
    [0.42, 0.5],
    [0.397, -0.095],
    [0.319, -0.273],
    [0.163, -0.413],
    [0, -0.52],
    [-0.163, -0.413],
    [-0.319, -0.273],
    [-0.397, -0.095],
  ]
  for (const [s, k, d] of [
    [1, gold, 0],
    [0.861, midnight, 0.011],
  ] as const) {
    for (let i = 0; i < shape.length; i++) {
      const vertex = (j: number) => q(shape[j][0] * s, shape[j][1] * s, d)
      art.tri(vertex(i), vertex((i + 1) % shape.length), q(0, 0, d + 0.014), k)
    }
  }
  const face = (x: number, y: number) => q(x, y, 0.032)
  for (const s of [-1, 1]) {
    art.tri(face(0, -0.29), face(0, 0.154), face(0.04 * s, -0.11), gold)
    for (const y of [-0.23, -0.111]) {
      art.tri(face(0, y), face(0.138 * s, y + 0.089), face(0.242 * s, y + 0.218), gold)
      art.tri(face(0.143 * s, y + 0.093), face(0.047 * s, y + 0.036), face(0.092 * s, y + 0.172), gold)
    }
    art.tri(face(0, 0.061), face(0.111 * s, 0.15), face(0, 0.341), '#ffd577')
    art.tri(face(0, 0.084), face(0.171 * s, 0.239), face(0.116 * s, 0.071), gold)
  }
}

/** Fold a segmented, slate-covered roof over a round turret. Lower edges
 * overlap the next band and leave a continuous shadow under the eaves. */
function spire(m: Model, x: number, z: number, r: number, y: number, h: number) {
  const { painted: slate, metal, solid, at, detail } = m
  if (!detail) {
    solid(slate, 'cone', x, y + h * 0.5, z, 2 * r, h, 2 * r, '#434657')
    return
  }
  const n = 20
  for (let j = 0; j < 8; j++) {
    const ring = (i: number, u: number) => {
      const d = (1 - u) * r * (0.887 + 0.139 * (1 - u) ** 5) + 0.003
      const a = (i * 2 * Math.PI) / n
      return at(x + d * Math.cos(a), y + h * u, z + d * Math.sin(a))
    }
    for (let k = 0; k < n; k++) {
      const v = j / 8
      const c = tint('#4a5465', 0.62 + 0.51 * m.rnd())
      slate.quad(
        ring(k, v),
        ring(k + 1, v),
        ring(k + 1, v + 0.144),
        ring(k, v + 0.144),
        tint(c, 1.26),
        tint(c, 0.516),
      )
    }
  }
  solid(metal, 'rod', x, y + h + 0.006, z, 0.007, 0.08, 0.007, wrought)
  solid(metal, 'orb', x, y + h + 0.019, z, 0.025, 0.025, 0.025, gold)
}

function oakDoor(m: Model, z: number) {
  const { ashlar, metal, wood, box, solid, detail } = m
  const r = 0.103,
    y = 0.192
  box(wood, 0, y / 2, z, 0.206, y, 0.018, '#5e3120')
  solid(wood, 'round', 0, y, z, 0.206, 0.018, 0.206, '#5e3120', Math.PI / 2)
  if (!detail) return
  for (let j = -5; j <= 5; j++) {
    const x = j * 0.0183
    const h = y + Math.sqrt(r * r - x * x)
    box(wood, x, h / 2, z - 0.009, 0.0179, h, 0.008, tint('#72422c', 0.84 + 0.31 * m.rnd()))
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      box(
        ashlar,
        s * 0.122,
        ((i + 0.5) * y) / 4,
        z,
        0.037,
        y / 4 - 0.001,
        0.052,
        tint(chalk, 0.76 + 0.227 * m.rnd()),
      )
    }
    for (const t of [0.038, 0.134, 0.226]) {
      box(metal, s * 0.063, t, z - 0.016, 0.088, 0.011, 0.006, wrought)
      for (const x of [0.028, 0.056, 0.084])
        solid(metal, 'orb', x * s, t, z - 0.021, 0.005, 0.005, 0.005, gold)
    }
    solid(metal, 'orb', s * 0.017, 0.099, z - 0.021, 0.012, 0.013, 0.012, gold)
    solid(metal, 'rod', s * 0.155, 0.164, z - 0.031, 0.009, 0.069, 0.009, wrought)
    solid(m.filament, 'round', s * 0.155, 0.215, z - 0.031, 0.022, 0.042, 0.022, '#f77d2b')
    solid(metal, 'cone', s * 0.155, 0.241, z - 0.031, 0.041, 0.016, 0.041, wrought)
  }
  for (let i = 0; i < 15; i++) {
    const a = ((i + 0.5) / 15) * Math.PI
    box(
      ashlar,
      0.122 * Math.cos(a),
      y + 0.122 * Math.sin(a),
      z,
      0.041,
      i === 7 ? 0.034 : 0.024,
      0.05,
      tint(chalk, 0.82 + 0.26 * m.rnd()),
      0,
      a,
    )
  }
}

export function fortress(m: Model) {
  const { p, at, box, ashlar: stone, chamber, detail, metal, solid } = m
  const c = p.color ?? '#b3a08d'
  const light = tint(c, 1.347)
  box(stone, 0, 0.187, 0, 1.017, 0.384, 0.589, c)
  box(stone, 0, 0.388, 0, 0.569, 0.778, 0.407, tint(c, 1.156))
  for (const s of [-1, 1]) {
    // A parapet along the outside edge, with a walk behind it.
    box(stone, 0, 0.393, s * 0.285, 0.961, 0.036, 0.064, light)
    for (let k = -3; k <= 3; k++) {
      box(stone, k * 0.112, 0.428, s * 0.286, 0.069, 0.037, 0.058, c)
      if (detail) box(stone, k * 0.112, 0.453, s * 0.286, 0.076, 0.012, 0.065, light)
    }
    box(stone, 0, 0.711, s * 0.204, 0.597, 0.034, 0.044, light)
    for (let j = -2; j <= 2; j++) {
      const x = j * 0.112
      box(chamber, x, 0.588, s * 0.207, 0.047, 0.125, 0.012, '#221c22')
      if (detail) {
        solid(chamber, 'round', x, 0.649, s * 0.207, 0.047, 0.012, 0.047, '#221c22', Math.PI / 2)
        box(stone, x, 0.518, s * 0.214, 0.084, 0.013, 0.024, light)
        box(metal, x, 0.591, s * 0.218, 0.007, 0.142, 0.006, wrought)
        box(metal, x, 0.609, s * 0.218, 0.057, 0.006, 0.006, wrought)
      }
      box(stone, x, 0.803, s * 0.184, 0.066, 0.059, 0.053, c)
      if (detail) box(stone, x, 0.839, s * 0.184, 0.074, 0.013, 0.061, light)
    }
    for (const z of [-0.266, 0.266]) {
      const x = s * 0.48,
        h = z < 0 ? 0.508 : 0.634
      solid(stone, 'round', x, h * 0.5 - 0.005, z, 0.333, h + 0.011, 0.333, c)
      solid(stone, 'round', x, h - 0.043, z, 0.363, 0.03, 0.363, light)
      if (detail) {
        solid(stone, 'round', x, 0.046, z, 0.37, 0.11, 0.37, tint(c, 0.756))
        solid(stone, 'round', x, 0.104, z, 0.38, 0.016, 0.38, light)
        solid(stone, 'round', x, h - 0.012, z, 0.367, 0.014, 0.367, tint(c, 0.77))
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6
          const end = (r: number) => [x + r * Math.sin(a), z + r * Math.cos(a)] as const
          const [u, v] = end(0.166)
          box(stone, u, h - 0.074, v, 0.021, 0.036, 0.024, light, 0, 0, a)
          if (i % 2 !== 0) continue
          box(chamber, u, h - 0.185, v, 0.028, 0.113, 0.008, '#201e2a', 0, 0, a)
          const [w, t] = end(0.168)
          box(stone, w, h - 0.245, t, 0.047, 0.013, 0.012, light, 0, 0, a)
          for (const d of [-1, 1]) {
            box(
              stone,
              w + 0.021 * d * Math.cos(a),
              h - 0.185,
              t - 0.021 * d * Math.sin(a),
              0.011,
              0.111,
              0.013,
              light,
              0,
              0,
              a,
            )
          }
          box(metal, w, h - 0.192, t, 0.037, 0.007, 0.011, wrought, 0, 0, a)
        }
      }
      spire(m, x, z, 0.195, h, z < 0 ? 0.227 : 0.272)
    }
    if (detail) {
      for (const j of [-1, 0, 1]) box(stone, s * 0.271, 0.804, j * 0.091, 0.052, 0.059, 0.056, c)
      for (const x of [0.261, 0.327]) box(stone, s * x, 0.144, -0.31, 0.046, 0.289, 0.076, light)
      for (let j = 0; j < 5; j++)
        box(stone, s * 0.271, 0.633, j * 0.078 - 0.156, 0.043, 0.039, 0.037, light)
    }
  }
  oakDoor(m, -0.303)
  if (detail) {
    arms(metal, (x, y, d) => at(0.149 * x, 0.592 + 0.163 * y, -0.237 - d * 0.13))
    solid(metal, 'rod', 0, 0.872, 0, 0.009, 0.278, 0.009, wrought)
    solid(metal, 'orb', 0, 1.006, 0, 0.019, 0.019, 0.019, gold)
    m.pennants.add(at(0, 0.948, 0), m.h * 0.134)
  }
}

export function bastion(
  piers: Art,
  cap: Art,
  trim: Art,
  lit: Art,
  p: Point,
  yaw: number,
  r: number,
  height: number,
  color: string,
  detail: boolean,
) {
  const top = (h: number) => offset(p, yaw, 0, 0, h)
  const w = r * 2
  // The battered courses sit inside the jamb radius below the lintel.
  const ledge = height + 0.487 * r
  cap.put('round', top(height + 0.244 * r), w, 0.49 * r, w, color)
  cap.put('round', top(ledge), 2.106 * r, 0.103 * r, 2.106 * r, tint(color, 1.29))
  for (let k = 0; k < 10; k++) {
    const turn = yaw + k * 36
    cap.put(
      'box',
      offset(top(ledge + 0.239 * r), turn, 0.91 * r),
      0.348 * r,
      0.38 * r,
      0.251 * r,
      color,
      turn * DEG,
    )
    if (detail) {
      cap.put(
        'box',
        offset(top(ledge + 0.444 * r), turn, 0.91 * r),
        0.369 * r,
        0.037 * r,
        0.273 * r,
        tint(color, 1.28),
        turn * DEG,
      )
      cap.put(
        'box',
        offset(top(ledge - 0.161 * r), turn, 0.982 * r),
        0.146 * r,
        0.25 * r,
        0.098 * r,
        tint(color, 1.116),
        turn * DEG,
      )
    }
  }
  if (!detail) return
  for (const h of [0.044, 0.168, 0.806])
    piers.put('round', top(h * height), 2.007 * r, 0.073 * r, 2.007 * r, chalk)
  for (const a of [-54, 0, 54]) {
    const facing = yaw + a
    const q = (x: number, y: number, d: number) =>
      offset(top(0.675 * height), facing, r * (0.997 + d), r * x, r * y)
    lit.put('box', q(0, 0, 0), 0.204 * r, 0.682 * r, 0.029 * r, '#2a232c', facing * DEG)
    trim.put('box', q(0, 0.076, 0.022), 0.216 * r, 0.031 * r, 0.018 * r, wrought, facing * DEG)
    for (const s of [-1, 1]) {
      piers.put('box', q(s * 0.145, 0, -0.007), 0.084 * r, 0.694 * r, 0.073 * r, chalk, facing * DEG)
      piers.put('box', q(0, s * 0.394, 0.003), 0.406 * r, 0.101 * r, 0.106 * r, chalk, facing * DEG)
    }
  }
  arms(trim, (x, y, d) =>
    offset(top(0.354 * height), yaw, r * (1.013 + d), r * x * 0.686, r * y * 0.877),
  )
}
