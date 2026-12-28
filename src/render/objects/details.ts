import { blend, DEG, offset } from '../../course/model'
import { spotlight } from './spotlight'
import { tint } from '../art'
import type { Model } from './kit'

export function props(m: Model) {
  const { at, rnd, h, box, beam, solid, p, painted, wood, metal, cloth, stone } = m
  const plank = p.color ?? '#b1733e'
  switch (p.decor) {
    case 'spotlight':
      spotlight(m)
      break
    case 'rope':
      for (const x of [-1.26, 0, 1.26]) {
        solid(wood, 'round', x, 0.491, 0, 0.128, 0.987, 0.128, '#854b31')
        solid(metal, 'round', x, 0.988, 0, 0.15, 0.046, 0.15, '#c99857')
      }
      for (const x of [-1.26, 0])
        for (const y of [0.415, 0.874]) {
          const knot = (t: number) => at(x + t * 1.26, y - 0.173 * Math.sin(t * Math.PI), 0)
          const n = m.detail ? 16 : 7
          for (let i = 0; i < n; i++) {
            const a = knot(i / n),
              b = knot((i + 1) / n)
            beam(cloth, a, b, 0.039, '#b8885e')
            if (m.detail) beam(cloth, a, blend(a, b, 0.39), 0.041, '#e3bf8a')
          }
        }
      break
    case 'bench': {
      for (let j = 0; j < 4; j++)
        box(wood, 0, 0.457, -0.262 + j * 0.139, 1.859, 0.056, 0.127, tint(plank, 0.92 + j * 0.054))
      for (let j = 0; j < 3; j++)
        box(wood, 0, 0.648 + j * 0.14, 0.249 + j * 0.03, 1.848, 0.115, 0.051, plank, 0.229)
      for (const s of [-1, 1]) {
        const x = s * 0.669
        for (const z of [-0.205, 0.162]) box(metal, x, 0.207, z, 0.066, 0.401, 0.064, '#274143')
        box(metal, x, 0.387, -0.06, 0.074, 0.079, 0.586, '#254149')
        beam(metal, at(x, 0.383, 0.166), at(x, 0.995, 0.37), 0.064, '#254149', 'box')
        for (let j = 0; j < 3; j++)
          solid(metal, 'orb', x, 0.641 + j * 0.14, 0.222 + j * 0.03, 0.027, 0.027, 0.016, '#432f23')
      }
      break
    }
    case 'gardenLight': {
      for (const [y, w, t] of [
        [0.055, 0.44, 0.115],
        [0.147, 0.29, 0.085],
        [0.337, 0.147, 0.372],
        [0.552, 0.46, 0.093],
        [0.843, 0.585, 0.06],
      ])
        solid(stone, 'round', 0, y, 0, w, t, w, '#958d80')
      solid(stone, 'cone', 0, 0.908, 0, 0.572, 0.146, 0.572, '#636d69')
      solid(stone, 'orb', 0, 0.999, 0, 0.091, 0.119, 0.091, '#545753')
      for (const x of [-0.123, 0.123])
        for (const z of [-0.123, 0.123]) box(stone, x, 0.7, z, 0.058, 0.263, 0.058, '#90847a')
      break
    }
    case 'barrel': {
      for (let j = 0; j < 18; j++) {
        const a = j * 20
        const base = offset(p, p.yaw + a, 0.304 * h),
          center = offset(p, p.yaw + a, 0.366 * h, 0, 0.5 * h)
        const top = offset(base, 0, 0, 0, h)
        const color = tint(plank, 0.71 + 0.53 * rnd())
        for (const q of [base, top]) wood.beam(q, center, 0.119 * h, color, 'box', 0.086 * h)
      }
      for (const y of [0.084, 0.234, 0.765, 0.916]) {
        const w = 0.76 + Math.min(y, 1 - y) * 0.327
        solid(metal, 'round', 0, y, 0, w, 0.061, w, '#423435')
      }
      solid(wood, 'round', 0, 0.506, 0, 0.612, 0.974, 0.612, tint(plank, 0.71))
      solid(wood, 'round', 0.134, 1, 0, 0.106, 0.034, 0.106, '#714632')
      break
    }
    case 'crate': {
      box(wood, 0, 0.491, 0, 0.897, 0.883, 0.897, tint(plank, 0.53))
      for (let j = 0; j < 4; j++) {
        const q = (x: number, y: number, d = 0.464) => offset(p, p.yaw + j * 90, h * d, h * x, h * y)
        for (let k = 0; k < 6; k++) {
          const c = tint(plank, 0.69 + 0.26 * rnd())
          wood.put(
            'box',
            q(0, 0.132 + k * 0.145),
            h * 0.912,
            h * 0.138,
            h * 0.021,
            c,
            (p.yaw + j * 90) * DEG,
          )
        }
        for (const x of [-0.436, 0.436]) {
          beam(wood, q(x, 0.048, 0.5), q(x, 0.957, 0.5), 0.101, plank, 'box')
          beam(wood, q(-0.47, x + 0.5, 0.493), q(0.47, x + 0.5, 0.493), 0.098, plank, 'box')
          for (const y of [0.066, 0.936])
            metal.put('orb', q(x, y, 0.556), 0.025 * h, 0.025 * h, 0.025 * h, '#4e4540')
        }
        beam(wood, q(-0.422, 0.085, 0.496), q(0.427, 0.911, 0.496), 0.082, tint(plank, 1.24), 'box')
      }
      for (let j = 0; j < 6; j++)
        box(wood, 0, 0.956, j * 0.146 - 0.364, 0.866, 0.067, 0.137, tint(plank, 0.86 + rnd() * 0.27))
      break
    }
    case 'sign': {
      solid(wood, 'rod', 0, 0.472, 0, 0.066, 0.975, 0.066, '#714723')
      box(wood, -0.072, 0.838, 0, 0.682, 0.242, 0.077, '#814a2b')
      for (const z of [-0.035, 0.035]) {
        const c = p.color ?? '#e65a39'
        painted.tri(at(0.22, 0.642, z), at(0.487, 0.838, z), at(0.22, 1.034, z), c)
        box(painted, -0.079, 0.838, z, 0.636, 0.203, 0.022, c)
        box(painted, -0.114, 0.836, z * 1.38, 0.432, 0.035, 0.01, '#fff5d8')
        painted.tri(
          at(0.071, 0.928, z * 1.39),
          at(0.178, 0.838, z * 1.39),
          at(0.071, 0.75, z * 1.39),
          '#fff5d8',
        )
      }
      break
    }
    case 'fire': {
      const { hearth } = m
      solid(hearth, 'round', 0, 0.044, 0, 1.132, 0.093, 1.132, '#180d0b')
      for (let i = 0; i < 18; i++) {
        const heading = i * 20
        const base = offset(p, heading, (0.568 + rnd() * 0.037) * h, 0, 0.082 * h)
        hearth.put(
          'clod',
          base,
          (0.281 + rnd() * 0.068) * h,
          (0.206 + rnd() * 0.086) * h,
          (0.235 + rnd() * 0.088) * h,
          tint('#71584e', 0.7 + 0.66 * rnd()),
          heading * DEG + Math.PI,
          rnd() * 0.22,
          rnd() * 0.41,
        )
        if (i % 2 === 0)
          beam(
            hearth,
            offset(p, i * 137, 0.44 * h, 0, 0.113 * h),
            offset(p, i * 137, -0.147 * h, 0, (0.204 + 0.144 * rnd()) * h),
            0.094 + 0.04 * rnd(),
            '#482a21',
          )
        const v = offset(p, i * 137, (0.193 + rnd() * 0.204) * h, 0, 0.113 * h)
        hearth.put('stone', v, 0.161 * h, 0.081 * h, 0.128 * h, i % 2 ? '#b74611' : '#ed740e', i)
      }
      break
    }
    case 'gong': {
      for (const x of [-0.416, 0.416]) {
        box(wood, x, 0.476, 0, 0.057, 0.952, 0.062, '#652e28')
        box(wood, x, 0.044, 0, 0.16, 0.09, 0.323, '#653027')
        beam(wood, at(x * 0.55, 0.685, 0), at(x * 0.55, 0.97, 0), 0.014, '#702e21')
      }
      box(wood, 0, 0.949, 0, 1.079, 0.098, 0.098, '#813431')
      for (const [z, w, t, c] of [
        [0, 0.669, 0.069, '#8e622a'],
        [-0.036, 0.607, 0.043, '#e1a34b'],
        [-0.063, 0.412, 0.018, '#bf792d'],
        [-0.085, 0.171, 0.09, '#fbd582'],
      ] as const)
        solid(metal, 'round', 0, 0.494, z, w, t, w, c, Math.PI / 2)
    }
  }
}
