import { offset } from '../../course/model'
import { place, tint } from '../art'
import { hullArt } from './longtail'
import type { Model } from './kit'

let hull: ReturnType<typeof hullArt> | undefined
const ivory = '#fff3d4'
export function seaside(m: Model) {
  const { at, rnd, h, box, beam, solid, p, wood, metal, green, cloth } = m
  switch (p.decor) {
    case 'parasol': {
      solid(wood, 'round', 0, 0.499, 0, 0.026, 1.02, 0.026, '#84472b')
      for (let j = 0; j < 12; j++) {
        const ring = (u: number, a: number, y: number) =>
          offset(p, p.yaw + 30 * (j + a), h * u, 0, h * y)
        const edge = (t: number) => ring(0.586, t, 0.788)
        const c = j % 2 ? ivory : (p.color ?? '#f15438')
        beam(metal, at(0, 0.969, 0), edge(0), 0.008, '#fff0c9')
        for (let i = 0; i < 5; i++) {
          const a = i / 5,
            b = (i + 1) / 5,
            side = (t: number) => ring(0.584, t, 0.765 - 0.04 * Math.sin(t * Math.PI))
          const half = (t: number) => ring(0.295, t, 0.939 + 0.013 * Math.sin(t * Math.PI))
          cloth.tri(at(0, 1.01, 0), half(a), half(b), tint(c, 0.87), c, c)
          cloth.quad(half(a), half(b), edge(b), edge(a), c, tint(c, 0.93))
          cloth.quad(edge(a), edge(b), side(b), side(a), c)
        }
      }
      solid(wood, 'orb', 0, 1.022, 0, 0.062, 0.047, 0.062, '#9b5626')
      break
    }
    case 'lounger': {
      for (const s of [-1, 1]) {
        const x = s * 0.502
        beam(wood, at(x, 0.334, -1.127), at(x, 0.334, 0.36), 0.065, '#a76436', 'box')
        beam(wood, at(x, 0.334, 0.34), at(x, 1.015, 0.907), 0.065, '#a76436', 'box')
        for (const z of [-0.862, 0.502]) {
          box(wood, x, 0.166, z, 0.068, 0.36, 0.076, '#8e4c33')
          beam(wood, at(x, 0, z), at(x, 0.332, z + 0.244), 0.041, '#7f482c')
        }
      }
      for (let j = 0; j < 10; j++)
        box(
          wood,
          0,
          0.323,
          -1.026 + j * 0.142,
          1.057,
          0.069,
          0.118,
          tint('#bb7c41', 0.76 + rnd() * 0.449),
        )
      for (let j = -4; j <= 4; j++) {
        const c = j % 2 ? ivory : (p.color ?? '#198891')
        box(cloth, j * 0.106, 0.396, -0.38, 0.106, 0.114, 1.46, c)
        box(cloth, j * 0.106, 0.719, 0.603, 0.106, 0.111, 0.864, c, 0.87)
      }
      solid(cloth, 'block', 0, 0.938, 0.692, 0.67, 0.204, 0.272, ivory, 0.83)
      break
    }
    case 'longtail':
      hull ??= hullArt(false)
      wood.stamp(hull, p, h * 0.692, m.a, !!p.mirror)
      break
    case 'dock':
      for (let j = 0; j < 16; j++) {
        const x = -1.426 + j * 0.19
        box(wood, x, 0.186, 0, 0.179, 0.116, 1.28, tint('#b77a48', 0.69 + rnd() * 0.57))
        for (const z of [-0.447, 0.447]) solid(metal, 'rod', x, 0.25, z, 0.023, 0.014, 0.023, '#553c36')
      }
      for (const z of [-0.45, 0.45]) {
        box(wood, 0, 0.056, z, 2.973, 0.145, 0.146, '#5d3525')
        for (const x of [-1.238, 1.238]) {
          solid(wood, 'round', x, 0.288, z, 0.152, 0.817, 0.152, '#64452c')
          for (let j = 0; j < 4; j++)
            solid(cloth, 'round', x, 0.533 + j * 0.037, z, 0.213, 0.033, 0.213, '#d7b179')
        }
      }
      break
    case 'lotus':
      for (let i = 0; i < 9; i++) {
        const q = offset(p, i * 137, h * (i + 1) * 0.142, 0, h * (0.021 + 0.042 * rnd()))
        green.put('round', q, h * 0.86, 0.021 * h, h * 0.72, tint('#478552', 0.69 + rnd() * 0.56), i)
        if (i % 3) continue
        for (let j = 0; j < (m.detail ? 21 : 10); j++) {
          const angle = p.yaw + j * 137.5
          const spine = offset(q, angle, 0.17 * h, 0, 0.23 * h)
          green.put(
            'orb',
            spine,
            0.16 * h,
            0.38 * h,
            0.11 * h,
            j < (m.detail ? 10 : 5) ? '#f5699b' : '#ffdce6',
            (angle * Math.PI) / 180,
            -0.6 + rnd() * 0.4,
          )
        }
        green.put('orb', place(q, 0, 0.35 * h), 0.24 * h, 0.18 * h, 0.24 * h, '#f1bc2c')
      }
      break
  }
}
