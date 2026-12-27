import { blend, offset } from '../../course/model'
import { place, tint, type Art } from '../art'
import { foliage } from '../relief'
import type { Model } from './kit'

export function deciduous(art: Art, m: Model) {
  const { at, rnd, h, p, detail, beam } = m
  const blossom = p.decor === 'sakura',
    birch = p.decor === 'birch'
  const wood = birch ? '#ede8d3' : blossom ? '#542f2b' : '#714428'
  const palette = p.color ?? (birch ? '#89a544' : blossom ? '#ff9bb5' : '#829039')
  const spread = birch ? 0.23 : blossom ? 0.49 : 0.66
  const ankle = at(0.028, 0.22, 0),
    fork = at(-0.032, birch ? 0.42 : 0.49, 0.04)
  const b = birch ? 0.035 : 0.078
  beam(art, at(0, -0.078, 0), ankle, b, wood, 'taper')
  beam(art, ankle, fork, b * 0.819, wood, 'taper')
  if (birch)
    for (let i = 0; i < 16; i++) {
      const q = blend(ankle, i < 8 ? at(0, 0, 0) : fork, (i % 8) * 0.121)
      art.put(
        'rod',
        q,
        b * h * (i < 8 ? 1.02 : 0.858),
        h * (0.003 + rnd() * 0.006),
        b * h * (i < 8 ? 1.01 : 0.85),
        '#61493f',
        0,
        rnd() * 0.29,
      )
    }
  const branches = detail ? 13 : 8
  for (let i = 0; i < branches; i++) {
    const u = i / branches,
      yaw = p.yaw + i * 137.5
    const root = i % 3 ? fork : blend(ankle, fork, 0.27 + u * 0.48)
    const reach = spread * h * (0.27 + 0.79 * Math.sqrt(1 - u)) * (0.81 + 0.21 * rnd())
    const tip = offset(
      at(0, (birch ? 0.46 : blossom ? 0.56 : 0.78) + (birch ? 0.48 : blossom ? 0.31 : 0.136) * u, 0),
      yaw,
      reach,
    )
    const joint = place(blend(root, tip, 0.61), 0, -h * (0.012 + rnd() * 0.076))
    beam(art, root, joint, b * (0.26 + 0.26 * rnd()), wood, 'taper')
    beam(art, joint, tip, b * 0.262, wood, 'taper')
    if (blossom) {
      m.sakura.tuft(
        place(tip, 0, -0.071 * h),
        h * (0.27 + 0.11 * rnd()),
        detail ? 7 : 4,
        p.color ?? 0xffdbe5,
      )
      continue
    }
    const count = detail ? 4 : 2
    for (let k = 0; k < count; k++) {
      const c = offset(tip, yaw + k * 110, spread * h * rnd() * 0.397, 0, h * rnd() * 0.058)
      const w = spread * h * (0.39 + rnd() * 0.36)
      const color = tint(palette, 0.6 + u * 0.382 + rnd() * 0.36)
      art.put('crown', c, w, h * (birch ? 0.19 : blossom ? 0.167 : 0.103), w * 0.88, color, k * 1.86)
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
    case 'fern': {
      for (let i = 0; i < (detail ? 16 : 9); i++) {
        const yaw = i * 137 + p.yaw
        const r = h * (0.51 + rnd() * 0.56)
        const frond = (t: number) => offset(p, yaw, t * r, 0, r * (2.18 * t - 1.83 * t * t))
        const c = tint(p.color ?? '#388a3c', 0.68 + rnd() * 0.65)
        for (let j = 0; j < 12; j++) {
          const t = j / 12,
            q = frond(t),
            b = frond(t + 0.083)
          green.tri(q, offset(q, yaw, 0, h * 0.014), b, c)
          if (j < 2) continue
          for (const side of [-1, 1]) {
            const tip = offset(frond(t + 0.13), yaw, 0, r * side * (0.14 - 0.09 * t), -0.02 * r)
            green.tri(q, b, tip, c, tint(c, 1.24), tint(c, 1.78))
          }
        }
      }
      break
    }
    case 'agave':
      foliage(green, p, h * 1.09, rnd, p.color ?? '#659e78', detail ? 41 : 22)
      break
    case 'hedge':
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
