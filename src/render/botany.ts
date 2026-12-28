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
      r = height * rnd() * 0.131
    // Keep roots in one tussock even on sloping beaches. The outward spread
    // comes from the curved blade rather than scattered vertical strips.
    const base = offset(p, a, r, 0, -height * 0.118)
    const h = height * (0.45 + 0.682 * rnd()),
      lean = 0.088 + 0.54 * rnd()
    const width = h * (0.005 + 0.0127 * rnd())
    const waist = offset(base, a, lean * h * 0.185, 0, h * 0.535)
    const crest = offset(base, a, lean * h * 0.627, h * 0.026, h * (0.902 - lean * 0.245))
    const tip = offset(base, a, lean * h, h * 0.071, h * (1.051 - lean * lean * 0.856))
    const b = tint(color, 0.16 + 0.39 * rnd()),
      m = tint(color, 0.639 + 0.47 * rnd()),
      t = tint(color, 1.67 + 0.73 * rnd())
    const edge = (q: Point, scale: number) => offset(q, a, 0, width * scale)
    art.quad(edge(base, -1), edge(base, 1), edge(waist, 0.86), edge(waist, -0.86), b, m)
    art.quad(edge(waist, -0.86), edge(waist, 0.86), edge(crest, 0.51), edge(crest, -0.51), m, t)
    art.tri(edge(crest, -0.51), edge(crest, 0.51), tip, t, t, tint(t, 1.22))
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

/** Broad, folded blades and flower bracts on the tropical islands. A tapered
 * central vein lifts each leaf, which then bends under its own weight. */
export function ginger(
  art: Art,
  root: Point,
  size: number,
  rnd: Random,
  flower: boolean,
  detailed: boolean,
) {
  const count = detailed ? 13 : 7
  const head = rnd() * 360
  const tone = rnd() > 0.61 ? '#9da63e' : '#367552'
  for (let i = 0; i < count; i++) {
    const a = head + i * 137.506
    const u = i / count
    const length = (0.57 + rnd() * 0.54) * size
    const outward = 0.92 - 0.624 * u
    const lift = 0.51 + u * 0.661
    const bend = 0.8 * (1 - u) + 0.28 * rnd()
    const twist = (rnd() - 0.5) * 0.51
    const width = length * (0.083 + rnd() * 0.107)
    const hue = tint(tone, 0.57 + u * 0.61 + rnd() * 0.49)
    const levels = detailed ? 7 : 4
    let l = root,
      r = root,
      m = root
    for (let k = 1; k <= levels; k++) {
      const v = k / levels
      const w = width * Math.sin((0.08 + 0.92 * v) * Math.PI) ** 0.69
      const axis = offset(
        root,
        a,
        length * outward * v ** 1.43,
        length * twist * v * v * 0.35,
        length * (lift * v + bend * v * (0.59 - v)),
      )
      const left = offset(axis, a, 0.19 * w, -w, (-0.323 + twist * v) * w)
      const right = offset(axis, a, 0.12 * w, w, (-0.31 - twist * v) * w)
      const shade = tint(hue, 0.24 + 0.69 * v + 0.286 * Math.sin(v * Math.PI))
      const vein = tint(shade, 1.35)
      if (k > 1) {
        art.tri(l, m, left, tint(shade, 0.86), vein, shade)
        art.tri(m, r, right, vein, tint(shade, 0.689), shade)
      }
      if (k < levels) {
        art.tri(left, m, axis, shade, vein, vein)
        art.tri(m, right, axis, vein, tint(shade, 0.784), vein)
      }
      l = left
      r = right
      m = axis
    }
  }
  if (!flower) return
  const spike = offset(root, head, 0.158 * size, 0, 0.92 * size)
  art.beam(root, spike, 0.012 * size, '#689c38')
  for (let i = 0; i < 8; i++) {
    const a = head + i * 163.1
    const base = blend(root, spike, 0.69 + 0.044 * i)
    const w = size * (1 - 0.056 * i)
    const tip = offset(base, a, 0.11 * w, 0, w * 0.122)
    const upper = offset(base, a, 0.067 * w, 0, 0.111 * w)
    const lower = offset(base, a, 0.079 * w, 0, 0.044 * w)
    for (const sign of [-1, 1]) {
      const flank = offset(base, a, 0.062 * w, 0.031 * sign * w, 0.063 * w)
      art.tri(base, flank, upper, '#c82912', '#ff6325', '#ffbd27')
      art.tri(base, lower, flank, '#711522', '#da1e18', '#ff5e16')
      art.tri(flank, tip, upper, '#ff4328', '#ffe265', '#ffb627')
      art.tri(lower, tip, flank, '#d82d12', '#ffd626', '#fc5217')
    }
  }
}
