import type { Point } from '../course/model'
import { blend, offset } from '../course/model'
import type { Foliage } from './foliage'
import { Art, tint, type Paint } from './art'

type Random = () => number

/** A receding crown of curved leaves. The two sides of each spear have
 * different normals. Colour at the base approximates the light lost to soil. */
export function clump(
  art: Art,
  p: Point,
  height: number,
  rnd: Random,
  color: Paint = '#508d51',
  n = 12,
) {
  const count = n * 4
  for (let i = 0; i < count; i++) {
    const a = 360 * rnd(),
      r = height * rnd() * 0.44
    const base = offset(p, a, r, 0, -height * 0.048)
    const h = height * (0.35 + 0.66 * rnd()),
      lean = 0.088 + 0.36 * rnd()
    const width = h * (0.007 + 0.017 * rnd())
    const waist = offset(base, a, lean * h * 0.37, 0, h * 0.68)
    const tip = offset(base, a, lean * h, 0, h * (1.025 - lean * 0.46))
    const b = tint(color, 0.26 + 0.36 * rnd()),
      m = tint(color, 0.74 + 0.58 * rnd()),
      t = tint(color, 1.57 + 0.56 * rnd())
    art.quad(
      offset(base, a, 0, -width),
      offset(base, a, 0, width),
      offset(waist, a, 0, width * 0.59),
      offset(waist, a, 0, -width * 0.59),
      b,
      m,
    )
    art.tri(offset(waist, a, 0, -width * 0.61), offset(waist, a, 0, width * 0.61), tip, m, m, t)
  }
}

export function palm(
  wood: Art,
  fronds: Foliage,
  p: Point,
  h: number,
  yaw: number,
  rnd: Random,
  detail: boolean,
) {
  const centre = (u: number) =>
    offset(p, yaw, h * (0.38 * u - 0.21 * u * u), h * 0.042 * Math.sin(u * 4), u * h)
  const rings = detail ? 39 : 19
  for (let i = 0; i < rings; i++) {
    const t = i / rings
    const a = centre(t),
      b = centre((i + 1.09) / rings)
    const width = h * (0.051 - 0.018 * t + 0.029 * Math.exp(-32 * t))
    wood.beam(a, b, width, tint(i % 3 ? '#8a6e57' : '#7a5e47', 0.76 + 0.49 * rnd()), 'rod')
    if (detail)
      wood.beam(a, blend(a, b, 0.17), width * 1.042, tint('#53443b', 0.73 + 0.6 * rnd()), 'rod')
  }
  for (let j = 0; j < (detail ? 12 : 5); j++) {
    const a = j * 137.508
    wood.beam(offset(p, a, 0.051 * h), centre(0.092), 0.023 * h, '#6a5036', 'taper')
  }
  for (let i = 0; i < 8; i++) {
    const a = offset(centre(1), i * 137, 0.038 * h, 0, -h * (0.025 + rnd() * 0.04))
    wood.put('orb', a, 0.034 * h, 0.046 * h, 0.038 * h, i % 3 ? '#8f893d' : '#967332', 0, 0, rnd())
  }
  fronds.coconut(centre(1), h, yaw, rnd, detail)
}
