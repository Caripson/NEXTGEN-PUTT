import { blend, offset, seeded } from '../../course/model'
import { place, tint, type Art } from '../art'
import { agave, fernFronds, shoots } from './understory'
import type { Model } from './kit'
import { floweringSpur } from './sakura'

export function deciduous(art: Art, m: Model) {
  const { at, rnd, h, p, detail, boughs } = m
  const blossom = p.decor === 'sakura',
    birch = p.decor === 'birch'
  const wood = birch ? '#ede8d3' : blossom ? '#643e31' : '#714428'
  const palette = p.color ?? (birch ? '#89a544' : blossom ? '#ff9bb5' : '#829039')
  const spread = birch ? 0.23 : blossom ? 0.49 : 0.66
  const b = h * (birch ? 0.035 : 0.078)
  const lean = (rnd() - 0.5) * (birch ? 0.07 : 0.15)
  const trunk = boughs.grow(
    [
      [at(0, -0.078, 0), b * 1.72],
      [at(0, 0.053, 0), b * 1.05],
      [at(0.014 + lean * 0.46, 0.24, -0.01), b * 0.86],
      [at(lean, 0.37, 0.02), b * 0.78],
      [at(lean - 0.025, 0.51, 0.04), b * 0.53],
      [at(0.047, birch ? 0.83 : 0.71, 0.023), b * 0.08],
    ],
    wood,
    detail ? 11 : 7,
    birch ? (detail ? 9 : 4) : detail ? 3 : 2,
    birch,
  )
  if (detail && !birch)
    for (let i = 0; i < 5; i++) {
      const yaw = p.yaw + i * 137.5
      boughs.grow(
        [
          [trunk(0.28), b * 0.54],
          [offset(p, yaw, b * 0.62, 0, b * 0.16), b * 0.39],
          [offset(p, yaw, b * 1.48, b * 0.12, -b * 0.16), b * 0.085],
        ],
        wood,
        5,
        2,
      )
    }
  // Derive the blossom pattern from the same tree seed even when moved in Studio.
  const blooms = seeded(Math.round(lean * 1e7))
  const branches = detail ? 13 : 8
  for (let i = 0; i < branches; i++) {
    const u = i / branches,
      yaw = p.yaw + i * 137.5
    const root = trunk(0.48 + 0.39 * u + 0.034 * rnd())
    const reach = spread * h * (0.27 + 0.79 * Math.sqrt(1 - u)) * (0.81 + 0.21 * rnd())
    const tip = offset(
      at(0, (birch ? 0.46 : blossom ? 0.56 : 0.78) + (birch ? 0.48 : blossom ? 0.31 : 0.136) * u, 0),
      yaw,
      reach,
    )
    const joint = offset(
      blend(root, tip, 0.59),
      yaw,
      0,
      h * (rnd() - 0.5) * 0.074,
      -h * (0.012 + rnd() * 0.056),
    )
    const w = b * (0.48 - 0.28 * u) * (0.85 + 0.28 * rnd())
    const limb = boughs.grow(
      [
        [root, w * 1.18],
        [place(blend(root, joint, 0.45), 0, 0.021 * h), w * 0.74],
        [joint, w * 0.51],
        [tip, w * 0.095],
      ],
      wood,
      detail ? 6 : 5,
      detail ? 2 : 1,
    )
    if (detail && i % 3 !== 2) {
      const turn = yaw + (i % 2 ? 49 : -57)
      const end = offset(joint, turn, reach * 0.46, 0, (rnd() * 0.154 - 0.022) * h)
      boughs.grow(
        [
          [limb(0.55), w * 0.32],
          [offset(blend(joint, end, 0.42), turn, 0, 0.015 * h, -0.012 * h), w * 0.196],
          [end, w * 0.034],
        ],
        wood,
        4,
        2,
      )
      if (blossom) {
        m.sakura.tuft(place(end, 0, -0.029 * h), 0.136 * h, 3, p.color ?? 0xffc7ce)
        if (h > 3 && i < 5) {
          const spur = offset(end, turn + 37, 0.31 + blooms() * 0.21, 0, -0.05 - blooms() * 0.24)
          floweringSpur(m, end, spur, 0.043, blooms, p.color)
        }
      } else m.broadleaf.crown(end, turn, h * 0.126, 2, palette)
    }
    if (blossom) {
      if (detail && h > 3 && i < 3) {
        const spur = offset(tip, yaw - 51, 0.32 + blooms() * 0.22, 0, -0.13 - blooms() * 0.2)
        floweringSpur(m, limb(0.86), spur, 0.046, blooms, p.color)
      }
      m.sakura.tuft(
        place(tip, 0, -0.029 * h),
        h * (0.247 + 0.116 * rnd()),
        detail ? 6 : 4,
        p.color ?? 0xffdbe5,
      )
      continue
    }
    const count = detail ? 4 : 2
    for (let k = 0; k < count; k++) {
      const c = offset(tip, yaw + k * 110, spread * h * rnd() * 0.397, 0, h * rnd() * 0.058)
      const w = spread * h * (0.39 + rnd() * 0.36)
      const color = tint(palette, 0.6 + u * 0.382 + rnd() * 0.36)
      art.put('crown', c, w * 0.933, h * (birch ? 0.16 : 0.094), w * 0.854, color, k * 1.86)
      if (detail) {
        const reach = birch ? 0.263 : 0.19
        const hue = tint(color, 2.1).lerp(tint(birch ? '#cef6c4' : '#e5e8a4'), 0.48)
        for (let l = 0; l < 3; l++) {
          const angle = yaw + k * 110 + l * 125
          const root = offset(c, angle, 0.373 * w, 0, (0.046 * rnd() - 0.025) * h)
          m.broadleaf.crown(root, angle, reach * h * (0.53 + 0.258 * rnd()), 2, hue)
        }
      }
    }
  }
}
export function plant(m: Model) {
  const { p, at, h, rnd, detail, green, solid, beam, painted } = m
  switch (p.decor) {
    case 'sakura':
    case 'birch':
    case 'acacia':
      deciduous(green, m)
      break
    case 'cactus': {
      const c = p.color ?? '#49845f'
      for (const [x, y, t, w] of [
        [0, 0, 1, 0.145],
        [0.196, 0.29, 0.45, 0.096],
        [-0.194, 0.47, 0.38, 0.115],
      ]) {
        const from = at(x, y, 0),
          top = at(x, y + t - 0.042, 0)
        if (x) {
          beam(painted, at(0, y + 0.045, 0), at(x * 0.79, y + 0.045, 0), w, c, 'round')
          beam(painted, at(x * 0.79, y + 0.045, 0), at(x, y + 0.135, 0), w, c, 'round')
        }
        const base = x ? at(x, y + 0.11, 0) : from
        beam(painted, base, top, w, c, 'round')
        painted.put('orb', top, w * h, h * w, w * h, c)
        for (let i = 0; i < (detail ? 12 : 6); i++) {
          const loc = (i * 360) / (detail ? 12 : 6),
            f = (q: typeof p | typeof top) => offset(q, loc, w * h * 0.496)
          beam(painted, f(base), f(top), 0.011, tint(c, 0.73 + (i % 3) * 0.235))
          if (detail && i % 2 === 0)
            for (let k = 1; k <= 8; k++) {
              const q = blend(f(base), f(top), k / 9)
              beam(painted, q, offset(q, loc, h * 0.023, 0, h * 0.014), 0.0025, '#edd48f')
            }
        }
        if (x)
          for (let k = 0; k < 8; k++)
            green.put(
              'leaf',
              offset(top, k * 45, 0.021 * h, 0, w * h * 0.52),
              h * 0.03,
              h * 0.041,
              h * 0.029,
              k % 2 ? '#fb9644' : '#e85032',
            )
      }
      break
    }
    case 'fern':
      fernFronds(m.leaves, p, p.yaw, h, p.color ?? '#388a3c', rnd, detail, p.mirror)
      break
    case 'agave':
      agave(m)
      break
    case 'hedge':
      shoots(m)
      for (let i = 0; i < 7; i++) {
        solid(
          green,
          'block',
          -0.81 + i * 0.27,
          0.51,
          0,
          0.4,
          0.94,
          0.58,
          tint(p.color ?? '#417c44', 0.86 + rnd() * 0.26),
        )
        solid(green, 'taper', -0.81 + i * 0.27, 0.15, 0, 0.058, 0.32, 0.058, '#4e331f')
      }
      break
  }
}
