import { DEG, offset } from '../../course/model'
import { tint } from '../art'
import { pyramid } from './obstacles'
import { sphinx } from './sphinx'
import { cartouche } from './egypt'
import type { Model } from './kit'

export function architecture(m: Model) {
  const { at, rnd, h, a, box, beam, solid, p, painted, wood, stone, metal, cloth, glass, detail } = m
  const ivory = '#e9d39f',
    gold = '#efb94f',
    red = '#d53e26'
  switch (p.decor) {
    case 'sphinx':
      sphinx(m.limestone, metal, at, p.color ?? '#deaf71', detail)
      break
    case 'pyramid':
      pyramid(
        m.limestone,
        metal,
        (x, y, z) => offset(p, p.yaw, z, x, y),
        a,
        0,
        1.52 * h,
        1.52 * h,
        0.958 * h,
        p.color ?? '#ebbe78',
        detail ? 23 : 15,
      )
      break
    case 'obelisk': {
      box(m.limestone, 0, 0.044, 0, 0.34, 0.087, 0.34, '#a46143')
      box(m.limestone, 0, 0.112, 0, 0.276, 0.061, 0.276, '#d29665')
      for (let i = 0; i < 4; i++) {
        const angle = p.yaw + i * 90
        const face = (y: number, x: number) =>
          offset(p, angle, (0.104 - 0.037 * y) * h, x * (0.104 - 0.037 * y) * h, h * y)
        m.limestone.quad(
          face(0.14, -1),
          face(0.14, 1),
          face(0.91, 1),
          face(0.91, -1),
          p.color ?? '#dcac75',
        )
        metal.tri(face(0.91, -1), face(0.91, 1), at(0, 1, 0), gold)
        if (detail || i % 2 === 0) {
          cartouche(
            metal,
            (u, t, d) => {
              const y = 0.162 + t * 0.729
              const width = 0.104 - 0.037 * y
              return offset(p, angle, (width + d * 0.00084) * h, u * width * 0.858 * h, y * h)
            },
            detail,
          )
        }
      }
      break
    }
    case 'ruins': {
      for (let j = 0; j < 3; j++)
        box(stone, 0, j * 0.042, 0, 1.32 - 0.09 * j, 0.046, 0.73 - 0.09 * j, '#c8af87')
      for (let i = 0; i < 4; i++)
        for (const z of [-0.181, 0.181]) {
          const x = -0.443 + 0.294 * i,
            b = (i === 1 && z < 0) || (i === 3 && z > 0)
          const t = b ? 0.14 + 0.48 * rnd() : 0.689
          solid(stone, 'round', x, 0.138, z, 0.219, 0.056, 0.219, '#eed5a6')
          solid(stone, 'taper', x, 0.166 + t / 2, z, 0.165, t, 0.165, '#d1ac7f')
          if (detail)
            for (let k = 0; k < 11; k++) {
              const c = Math.cos((k * 6.283) / 11),
                s = Math.sin((k * 6.283) / 11)
              beam(
                stone,
                at(x + 0.076 * c, 0.168, z + 0.076 * s),
                at(x + 0.057 * c, 0.167 + t, z + 0.057 * s),
                0.018,
                ivory,
                'taper',
              )
            }
          if (!b) {
            solid(stone, 'round', x, 0.86, z, 0.201, 0.06, 0.201, '#dbbd8c')
            box(stone, x, 0.906, z, 0.242, 0.043, 0.245, ivory)
          }
        }
      box(stone, -0.141, 0.963, 0.181, 0.906, 0.103, 0.25, ivory)
      box(stone, 0.292, 0.963, -0.181, 0.598, 0.103, 0.25, '#c49765')
      break
    }
    case 'torii': {
      const lacquer = p.color ?? red
      for (const s of [-1, 1]) {
        const x = 0.305 * s
        solid(painted, 'round', x, 0.44, 0, 0.076, 0.88, 0.076, lacquer)
        solid(metal, 'round', x, 0.091, 0, 0.095, 0.189, 0.095, '#312631')
        solid(metal, 'round', x, 0.197, 0, 0.082, 0.026, 0.082, gold)
        box(wood, x, 0.838, 0, 0.131, 0.053, 0.141, '#762119')
        for (let i = 0; i < 8; i++) {
          const x = (i + 0.5) * 0.069 * s,
            y = 0.91 + 0.047 * (i / 7) ** 3
          box(painted, x, y, 0, 0.072, 0.077, 0.136, lacquer, 0, s * 0.035 * (i / 2.5) ** 1.92)
          box(metal, x, y + 0.038, 0, 0.078, 0.025, 0.173, '#2c2430', 0, s * 0.035 * (i / 2.5) ** 1.92)
        }
      }
      box(painted, 0, 0.719, 0, 0.895, 0.071, 0.068, lacquer)
      box(painted, 0, 0.813, 0, 0.064, 0.148, 0.05, lacquer)
      box(metal, 0, 0.811, -0.042, 0.131, 0.175, 0.028, gold)
      box(painted, 0, 0.811, -0.061, 0.109, 0.152, 0.014, '#221f2e')
      for (let j = 0; j < 18; j++) {
        const knot = (k: number) => at(k / 30 - 0.3, 0.549 + (k / 9 - 1) ** 2 * 0.057, 0)
        beam(wood, knot(j), knot(j + 1), 0.012, ivory)
        if (j % 3 === 0) box(cloth, j / 30 - 0.247, 0.524, 0, 0.021, 0.081, 0.013, '#fff6dc', 0, 0.19)
      }
      break
    }
    case 'pagoda': {
      const lacquer = p.color ?? '#b42d21'
      box(stone, 0, 0.036, 0, 0.525, 0.073, 0.525, '#887e70')
      for (let i = 0; i < 4; i++) {
        const y = 0.074 + 0.177 * i,
          w = 0.62 - i * 0.058
        box(wood, 0, y + 0.078, 0, w * 0.539, 0.162, w * 0.539, '#692525')
        box(wood, 0, y + 0.018, 0, w * 0.795, 0.025, w * 0.795, geometryColor(i))
        for (let j = 0; j < 4; j++) {
          const q = (x: number, z: number, up: number) =>
            offset(p, p.yaw + j * 90, h * w * z, h * w * x, h * (y + up))
          const tip = (x: number) => q(x, 0.5, 0.136 + 0.077 * x * x)
          const eave = (x: number) => q(x * 0.49, 0.245, 0.178 + 0.04 * x * x)
          const rafters = detail ? 8 : 3
          for (let k = 0; k < rafters; k++) {
            const u = k / rafters - 0.5,
              v = (k + 1) / rafters - 0.5
            metal.quad(tip(u), tip(v), eave(v), eave(u), '#243744', '#425061')
            if (detail) beam(metal, tip(u), eave(u), 0.004, '#7a8481')
            beam(wood, tip(u), tip(v), 0.014, '#a12e21', 'box')
          }
          for (const x of detail ? [-0.32, -0.13, 0.13, 0.32] : [-0.32, 0.32])
            beam(painted, q(x, 0.32, 0.024), q(x, 0.32, 0.143), 0.021, lacquer, 'box')
          if (detail)
            beam(painted, q(-0.385, 0.37, 0.075), q(0.385, 0.37, 0.075), 0.012, lacquer, 'box')
          if (!detail) {
            cloth.quad(
              q(-0.214, 0.274, 0.038),
              q(0.214, 0.274, 0.038),
              q(0.214, 0.274, 0.137),
              q(-0.214, 0.274, 0.137),
              ivory,
            )
            continue
          }
          for (let k = -2; k <= 2; k++) {
            const x = k * 0.096
            cloth.quad(
              q(x - 0.038, 0.274, 0.038),
              q(x + 0.038, 0.274, 0.038),
              q(x + 0.038, 0.274, 0.137),
              q(x - 0.038, 0.274, 0.137),
              ivory,
            )
          }
        }
      }
      solid(painted, 'cone', 0, 0.819, 0, 0.226, 0.103, 0.226, '#443440')
      solid(metal, 'rod', 0, 0.908, 0, 0.014, 0.225, 0.014, gold)
      for (let j = 0; j < 7; j++)
        solid(metal, 'round', 0, 0.862 + 0.018 * j, 0, 0.07 - 0.007 * j, 0.01, 0.07 - 0.007 * j, gold)
      break
    }
    case 'castle': {
      const stoneTone = p.color ?? '#b3a08d'
      box(stone, 0, 0.276, 0, 1.035, 0.566, 0.643, stoneTone)
      box(stone, 0, 0.442, 0.057, 0.612, 0.883, 0.484, '#c8baab')
      box(wood, 0, 0.18, -0.331, 0.216, 0.36, 0.027, '#63342b')
      solid(wood, 'round', 0, 0.36, -0.332, 0.217, 0.024, 0.217, '#63342b', Math.PI / 2)
      for (const x of [-0.5, 0.5])
        for (const z of [-0.31, 0.31]) {
          solid(stone, 'round', x, 0.356, z, 0.34, 0.712, 0.34, stoneTone)
          solid(stone, 'round', x, 0.681, z, 0.375, 0.051, 0.375, '#decbb0')
          solid(painted, 'cone', x, 0.828, z, 0.39, 0.295, 0.39, '#543642')
          solid(metal, 'orb', x, 0.974, z, 0.044, 0.044, 0.044, gold)
          for (let i = 0; i < 6; i++)
            stone.put(
              'box',
              offset(at(x, 0.471, z), p.yaw + i * 60, 0.171 * h),
              0.039 * h,
              0.149 * h,
              0.013 * h,
              '#352932',
              a + i * 60 * DEG,
            )
        }
      for (let j = -2; j < 3; j++) {
        box(stone, j * 0.125, 0.91, 0.057, 0.069, 0.061, 0.482, stoneTone)
        box(glass, j * 0.119, 0.716, -0.189, 0.048, 0.101, 0.017, '#624958')
        for (const z of [-0.28, 0.28]) box(stone, j * 0.137, 0.593, z, 0.081, 0.085, 0.081, '#ccc0af')
      }
      break
    }
    case 'hut': {
      box(wood, 0, 0.14, 0, 1.018, 0.061, 0.86, '#88502e')
      box(wood, 0, 0.397, 0.106, 0.844, 0.472, 0.568, p.color ?? '#b07d44')
      for (const x of [-0.458, 0.458])
        for (const z of [-0.351, 0.351]) {
          solid(wood, 'rod', x, 0.308, z, 0.054, 0.825, 0.054, '#6a3922')
        }
      box(wood, 0, 0.362, -0.189, 0.224, 0.377, 0.021, '#36242b')
      for (const x of [-0.29, 0.29]) {
        box(wood, x, 0.425, -0.201, 0.202, 0.227, 0.03, '#764124')
        box(glass, x, 0.425, -0.222, 0.162, 0.178, 0.018, '#367486')
      }
      for (let i = 0; i < 4; i++) {
        const side = (x: number, y: number, d: number) => offset(p, p.yaw + i * 90, h * d, x * h, y * h)
        const edge = (x: number) => side(x, 0.599, 0.583)
        const peak = at(0, 1, 0)
        cloth.tri(edge(-0.585), edge(0.585), peak, '#9b682d', '#cc9348', '#c19454')
        for (let k = -16; k <= 16; k += detail ? 1 : 3)
          beam(
            wood,
            side(k * 0.037, 0.59 - 0.034 * rnd(), 0.6),
            peak,
            0.017,
            tint('#dbad68', 0.65 + 0.54 * rnd()),
            'taper',
          )
      }
      break
    }
    case 'skyscraper': {
      for (const [x, z, height, w] of [
        [-0.065, 0.048, 0.818, 0.203],
        [0.07, -0.044, 0.924, 0.232],
      ]) {
        box(m.skyline, x, height / 2, z, w, height, w, p.color ?? '#365b78')
        for (let i = 1; i <= 5; i++) {
          const y = (height * i) / 5
          box(metal, x, y, z, w * 1.04, 0.006, w * 1.04, i === 5 ? '#fb9257' : '#6a8692')
        }
        for (const dx of [-1, 1])
          for (const dz of [-1, 1])
            box(
              metal,
              x + dx * w * 0.495,
              height * 0.5,
              z + dz * w * 0.495,
              0.01,
              height,
              0.01,
              '#8fa6ab',
            )
      }
      solid(metal, 'rod', 0.07, 0.965, -0.04, 0.005, 0.112, 0.005, '#616674')
      solid(painted, 'orb', 0.07, 1.022, -0.04, 0.017, 0.017, 0.017, '#ff4328')
      break
    }
  }
}
function geometryColor(i: number) {
  return i % 2 ? '#864028' : '#7a3226'
}
