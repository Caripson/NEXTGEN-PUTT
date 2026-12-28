import { offset } from '../../course/model'
import { tint, place } from '../art'
import { clump } from '../botany'
import { foliage } from '../relief'
import type { Model } from './kit'

export function terrain(m: Model) {
  const { at, rnd, h, solid, p, green, land, stone, sand, glass, fall, detail } = m
  switch (p.decor) {
    case 'stoneArch':
      m.canyon.arch(at, rnd, p.color ?? '#d78557')
      break
    case 'cliff':
    case 'mesa':
    case 'islet': {
      const type = p.decor === 'mesa' ? 'mesa' : p.decor === 'islet' ? 'islet' : 'karst'
      const foliage = type === 'mesa' ? 0 : detail ? 0.42 : 0.16
      const ridge = type === 'mesa' ? m.canyon : land
      ridge.peak(
        type,
        place(p, 0, -0.106 * h),
        h * (type === 'islet' ? 0.886 : 0.493),
        1.1 * h,
        rnd,
        foliage,
        !detail,
      )
      break
    }
    case 'basalt': {
      for (let i = 0; i < 19; i++) {
        const n = i < 7 ? i - 1 : i - 7
        const ring = i === 0 ? 0 : i < 7 ? 1 : 2
        const r = ring === 0 ? 0 : ring === 1 ? 0.222 : n % 2 ? 0.385 : 0.444
        const a = p.yaw + n * (ring === 1 ? 60 : 30)
        const y = 1 - r * 1.04 - 0.37 * rnd()
        const q = offset(p, a, r * h, 0, (y * 0.5 - 0.043) * h)
        const w = 0.249 * h
        stone.put(
          'hex',
          q,
          w,
          (y + 0.09) * h,
          w,
          tint('#434852', 0.59 + 0.42 * rnd()),
          (p.yaw * Math.PI) / 180 + 0.524,
        )
        stone.put(
          'hex',
          place(q, 0, (y * 0.5 + 0.047) * h),
          w * 0.962,
          0.012 * h,
          w * 0.963,
          '#798284',
          (p.yaw * Math.PI) / 180 + 0.524,
        )
      }
      break
    }
    case 'geode': {
      for (let i = 0; i < 13; i++) {
        const a = i * 137 + p.yaw
        const r = h * i * 0.034,
          l = h * (1 - i * 0.061)
        const b = offset(p, a, 0.53 * r),
          t = offset(b, a, r * 0.612, 0, l * 0.85)
        const c = tint(p.color ?? (i % 3 ? '#5fe0f0' : '#b298f8'), 0.72 + 0.425 * rnd())
        glass.beam(b, t, 0.174 * h, c, 'hex')
        const tip = offset(t, a, r * 0.096, 0, 0.146 * h)
        for (let j = 0; j < 6; j++) {
          const q = (j: number) => offset(t, j * 60, 0.087 * h)
          glass.tri(q(j), q(j + 1), tip, c, tint(c, 0.74), tint(c, 1.64))
        }
      }
      break
    }
    case 'dune': {
      const point = (v: number, a: number) => {
        const r = v * 1.76 * (0.93 + 0.107 * Math.sin(a * 3 + v) + 0.038 * Math.cos(a * 5 + v))
        const spine = Math.cos(a - 1.11)
        const drift =
          0.276 * v * spine + 0.098 * v * (Math.sin(4 * a + v) - 0.471 * Math.cos(3 * a - v))
        return at(
          Math.cos(a) * r - 0.255 * (1 - v * v),
          1 - v ** 1.47 * (1.35 + drift) + 0.041 * Math.sin(6 * a) * v,
          Math.sin(a) * r * 0.714,
        )
      }
      const layers = detail ? 24 : 6,
        slices = detail ? 55 : 16
      for (let j = 0; j < layers; j++)
        for (let i = 0; i < slices; i++) {
          const u = j / layers,
            v = (j + 1) / layers,
            a = (i * Math.PI * 2) / slices,
            b = ((i + 1) * Math.PI * 2) / slices
          sand.quad(
            point(u, a),
            point(u, b),
            point(v, b),
            point(v, a),
            tint('#f7cf8e', 1 - 0.105 * v - 0.053 * Math.sin(a * 4.52 + u * 7.12)),
          )
        }
      for (let i = 0; i < (detail ? 8 : 4); i++)
        clump(
          green,
          point(0.45 + rnd() * 0.4, i * 2.399),
          (0.16 + 0.27 * rnd()) * h,
          rnd,
          '#9b9f4b',
          detail ? 7 : 4,
        )
      break
    }
    case 'waterfall': {
      solid(stone, 'block', 0, 0.396, 0.156, 0.9, 0.98, 0.478, '#5d6163')
      solid(stone, 'clod', 0, 0.76, 0.053, 0.823, 0.38, 0.44, '#64625f')
      for (const s of [-1, 1])
        for (let i = 0; i < 7; i += detail ? 1 : 2) {
          const q = at(s * (0.339 + 0.075 * rnd()), i * 0.112, 0.064 - 0.335 * rnd())
          stone.put('clod', q, 0.354 * h, 0.413 * h, 0.445 * h, tint('#605f58', 0.7 + 0.42 * rnd()), i)
          foliage(
            green,
            place(q, 0, 0.166 * h),
            h * (0.06 + rnd() * 0.13),
            rnd,
            '#488043',
            detail ? 10 : 4,
          )
        }
      for (let j = 0; j < (detail ? 33 : 15); j++) {
        const x = 0.524 * (rnd() - 0.5),
          k = rnd() * 0.091,
          width = 0.021 + rnd() * 0.064
        const edge = (u: number, b: number) =>
          at(x + width * b, 0.914 - u * 0.924, -0.195 - k - 0.18 * Math.sqrt(u))
        const c = tint('#77c9d1', 0.84 + 0.39 * rnd())
        const steps = detail ? 11 : 5
        for (let i = 0; i < steps; i++) {
          const t = i / steps,
            v = t + 1 / steps
          fall.quad(edge(t, 0), edge(t, 1), edge(v, 1), edge(v, 0), c, tint(c, 0.92 + t * 0.53))
        }
        solid(
          fall,
          'orb',
          x,
          0.023,
          -0.418 - rnd() * 0.109,
          0.136,
          rnd() * 0.113 + 0.038,
          0.155,
          '#e1fafa',
        )
      }
      break
    }
  }
}
