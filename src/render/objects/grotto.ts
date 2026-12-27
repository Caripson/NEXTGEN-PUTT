import { DEG, blend, offset, type Part } from '../../course/model'
import { passage } from '../../course/obstacles'
import { DECK } from '../../course/geometry'
import { place, tint, type Art, type Paint } from '../art'
import { foliage } from '../relief'

/** One half of the cave. Keep the clear width and headroom derived from
 * passage(), even with the irregular shoulders and speleothems. Hanging
 * plants and the cap can be peeled back in plan view. */
export function grotto(
  p: Part,
  side: number,
  detail: boolean,
  pigment: Paint,
  rnd: () => number,
  wall: Art,
  roof: Art,
  moss: Art,
  crystal: Art,
) {
  const { at, radius: r, side: x, half: z } = passage(p),
    h = p.height!,
    yaw = p.yaw * DEG
  const clear = x - r
  const count = detail ? 13 : 7
  const colour = () => tint(pigment, 0.62 + 0.64 * rnd())
  const anchor = (j: number) => ((j / (count - 1)) * 2 - 1) * (z - r)
  for (let i = 0; i < count; i++) {
    const strength = 0.72 + rnd() * 0.44
    const a = anchor(i)
    for (let k = 0; k < 4; k++) {
      const height = h * (k * 0.229 + 0.141)
      const extent = r * (1.34 + 0.42 * rnd()) * strength
      const length = Math.min(2 * r, 0.13 + (6 * z) / count)
      const o = at(side * (x + 0.205 * r), height, a)
      wall.put(
        'clod',
        o,
        extent,
        h * (0.278 + 0.219 * rnd()),
        length,
        colour(),
        yaw,
        rnd() * 0.23,
        (rnd() - 0.5) * 0.24,
      )
    }
    const opening = i === 0 || i === count - 1
    if (opening || i % 3 === 0) {
      const o = at(side * (x + 0.19 * r), 0.232 * h, a)
      wall.put('clod', o, 1.825 * r, 0.594 * h, 1.68 * r, tint(pigment, 0.863), yaw, 0, 0.224 * side)
      const s = at(side * (x + 0.286 * r), 0.632 * h, a)
      wall.put('clod', s, 1.96 * r, 0.477 * h, 1.674 * r, colour(), yaw, 0, -0.268 * side)
    }
    if (!opening && i % 2) {
      const base = at(side * (clear + 0.032 * r), h * (0.126 + 0.24 * rnd()), a)
      for (let j = 0; j < 4; j++) {
        const tip = offset(
          base,
          p.yaw,
          (j - 1.6) * r * 0.271,
          -side * r * 0.053,
          h * (0.063 + 0.22 * rnd()),
        )
        const c = j % 2 ? '#43a4a8' : '#6dc8dc'
        crystal.beam(base, tip, r * 0.129, c, 'hex')
        const end = place(tip, 0, h * 0.054)
        for (let l = 0; l < 6; l++) {
          crystal.tri(
            offset(tip, l * 60, r * 0.065),
            offset(tip, (l + 1) * 60, r * 0.065),
            end,
            tint(c, 0.6 + 0.49 * rnd()),
            c,
            '#e1faff',
          )
        }
      }
    }
    for (let j = 0; j < 3; j++) {
      const t = (j + 0.21 + 0.58 * rnd()) / 3
      const width = (x + r) * (0.378 + 0.156 * rnd())
      const location = at(
        side * t * (x + r * 0.7),
        h + DECK + 0.192 * h + (0.36 - 0.38 * t) * h + Math.cos(i * 0.51) * h * 0.052,
        a,
      )
      const length = Math.min(2.06 * z, (2.52 * z) / count + 1.231 * r)
      roof.put(
        'clod',
        location,
        width,
        h * (0.433 + 0.31 * rnd()),
        length,
        colour(),
        yaw,
        0.152 * rnd(),
        0.18 * side,
      )
      if (rnd() < 0.42) {
        const q = place(location, 0, h * 0.25)
        moss.put(
          'bush',
          q,
          width * 0.888,
          0.241 * h,
          length * 0.847,
          tint('#496933', 0.64 + 0.65 * rnd()),
          yaw,
          rnd() * 0.16,
        )
        if (detail && j === 0) foliage(moss, q, 0.453 * h, rnd, '#738e34', 12)
      }
    }
  }
  for (const end of [-1, 1]) {
    for (let j = 0; j < 7; j++) {
      const t = (j + 0.5) / 7
      const dy = h * (0.104 + 0.128 * rnd() + 0.271 * t * t)
      const q = at(side * x * t, h + dy * 0.5 + DECK * 0.037, end * (z - 0.022))
      roof.put(
        'cone',
        q,
        x * (0.152 + rnd() * 0.144),
        dy,
        0.52 * r,
        tint(pigment, 0.78 + 0.4 * rnd()),
        yaw,
        Math.PI,
        0.083 * side,
      )
      const sill = at(side * t * x, h + 0.165 * h + DECK * 0.49, end * (z - 0.019))
      roof.put('clod', sill, 0.402 * x, 0.37 * h, 0.96 * r, colour(), yaw, rnd() * 0.36, 0.19 * side)
    }
    for (let k = 0; k < (detail ? 12 : 5); k++) {
      const d = rnd()
      const start = at(
        side * (x + (0.17 + d * 0.72) * r),
        h * (1.137 + rnd() * 0.28),
        end * (z - 0.17 * r),
      )
      const tip = at(side * (x + (0.28 + d * 0.51) * r), h * (0.24 + 0.78 * rnd()), end * (z + 0.028))
      const c = tint('#718d42', 0.58 + 0.58 * rnd())
      moss.beam(start, tip, 0.023 * r, c)
      const n = detail ? 12 : 6
      for (let i = 0; i < n; i++) {
        const u = (i + rnd() * 0.4) / n
        const base = blend(start, tip, u)
        const left = offset(base, p.yaw, -end * 0.056 * r, -0.104 * r, -0.026 * h)
        const right = offset(base, p.yaw, -end * 0.056 * r, 0.104 * r, -0.026 * h)
        const point = offset(base, p.yaw, end * 0.078 * r, (i % 2 ? -1 : 1) * 0.172 * r, -0.099 * h)
        moss.tri(base, left, point, c, tint(c, 0.76), tint(c, 1.56))
        moss.tri(point, right, base, tint(c, 1.36), tint(c, 0.61), c)
      }
    }
  }
}
