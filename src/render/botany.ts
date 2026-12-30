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

/** Overlapping sheaths leave angled scars along the trunk. Join the full
 * circumference between scars so there are no cracks at oblique angles. */
function palmBark(
  wood: Art,
  h: number,
  yaw: number,
  centre: (u: number) => Point,
  rnd: Random,
  detail: boolean,
) {
  const n = detail ? 39 : 19,
    sides = detail ? 16 : 8
  const loop = (t: number, swell: number, step: number) => {
    const at = centre(t)
    const radius = h * (0.0243 - 0.0084 * t + 0.017 * Math.exp(-32 * t) + 0.0027 * t ** 8)
    return Array.from({ length: sides }, (_, i) => {
      const theta = (i * 2 * Math.PI) / sides
      const lift = 0.0028 * Math.sin(theta + step * 1.853) + 0.0015 * Math.sin(2 * theta + step * 0.505)
      const contour =
        1 + 0.048 * Math.sin(theta * 4 + step * 0.118) + 0.031 * Math.sin(theta * 7 + step * 2.7)
      return offset(at, yaw + (i * 360) / sides, radius * contour * swell, 0, h * lift)
    })
  }
  let last = loop(-0.006, 1.08, -1)
  for (let i = 1; i <= n; i++) {
    const t = i / n
    const light = 0.71 + 0.532 * rnd()
    const irregular = detail ? (rnd() - 0.5) * 0.24 : Math.sin(i * 3.87) * 0.12
    const scuff = loop(t + irregular / n, 1.059, i)
    const edge = loop(t + (0.178 + irregular) / n, 0.974, i)
    const base = i > n * 0.87 ? '#826234' : '#9a8169'
    for (let j = 0; j < sides; j++) {
      const k = (j + 1) % sides
      const shade =
        light * (0.92 + 0.137 * Math.sin(j * 3.928 + i * 0.591) + 0.061 * Math.cos(i * 3.1 + j))
      const top = tint(base, shade * 1.18)
      const scar = tint('#63442f', shade * 0.84)
      wood.quad(last[j], last[k], scuff[k], scuff[j], tint(base, shade * 0.72), top)
      wood.quad(scuff[j], scuff[k], edge[k], edge[j], tint(base, shade * 0.92), scar)
      if (i === n) {
        wood.tri(edge[j], edge[k], centre(1.02), scar)
        const foot = offset(edge[j], yaw + (j * 360) / sides, h * 0.028, 0, h * 0.031)
        wood.tri(foot, last[j], edge[k], tint('#948745', shade), scar, top)
      }
    }
    last = edge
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
  stem?: Art,
) {
  const centre = (u: number) =>
    offset(p, yaw, h * (0.38 * u - 0.21 * u * u), h * 0.042 * Math.sin(u * 4), u * h)
  if (stem) palmBark(stem, h, yaw, centre, rnd, detail)
  else {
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

/** A notched, crinkled pad with radiating ribs and two ranks of petals.
 * Shared by the natural pond and the scaled flower clusters in Studio. */
export function lotus(art: Art, p: Point, radius: number, yaw: number, flower: boolean, fine: boolean) {
  const count = fine ? 22 : 12
  const edge = (i: number, t: number) => {
    const a = yaw + 9 + (342 * i) / count
    const lift = 0.043 + 0.028 * Math.cos(i * 1.53 + yaw) + 0.043 * Math.sin(i * 2.7)
    const span = 1 + 0.051 * Math.sin(i * 5.13) - 0.21 * Math.cos((i * 6.28) / count)
    return offset(p, a, t * radius * span, 0, t * t * radius * lift)
  }
  const leaf = tint('#518648', 0.87 + 0.28 * Math.sin(yaw))
  for (let j = 0; j < count; j++) {
    const a = edge(j, 1)
    const b = edge(j + 1, 1)
    const rim = tint(leaf, 1.44 + 0.2 * Math.cos(j * 2.58))
    art.tri(p, a, b, tint(leaf, 0.49), rim, rim)
    if (fine && j % 2 === 0) {
      const along = blend(p, a, 0.805)
      const mid = offset(
        p,
        yaw + 15 + (342 * j) / count,
        radius * 0.055,
        radius * 0.009,
        radius * 0.012,
      )
      art.tri(p, mid, along, '#6a8e3c', '#b3c470', '#96be74')
    }
  }
  if (!flower) return
  const n = fine ? 19 : 10
  for (let j = 0; j < n; j++) {
    const outer = j < n * 0.59
    const a = yaw + j * 137.506
    const l = radius * (outer ? 0.71 : 0.41)
    const h = radius * (outer ? 0.48 : 0.76) * (1 + 0.15 * Math.sin(j * 4.3))
    const w = radius * (outer ? 0.184 : 0.139)
    const foot = offset(p, a, radius * 0.07, 0, radius * 0.022)
    const tip = offset(p, a, l, 0, h)
    const waist = offset(p, a, l * 0.549, 0, h * 0.314)
    const middle = outer ? '#ffeae3' : '#fff1c3'
    if (fine) {
      // The centre fold rises more slowly than the two curled lips.
      // Short inner petals enclose the ring of stamens.
      const blade = (i: number, side: number) => {
        const t = i / 5,
          spread = Math.sin(t * Math.PI) ** 0.72
        const run = 0.07 * radius * (1 - t) + l * t
        const lift = 0.022 * radius * (1 - t) + h * (t ** 1.8 + 0.122 * spread * side * side)
        return offset(p, a, run, w * spread * (side + 0.13 * Math.cos(j + t * 4)), lift)
      }
      const cream = tint(middle),
        edge = tint(outer ? '#f5699b' : '#faae8f')
      const colour = (i: number, side: number) =>
        cream.clone().lerp(edge, Math.min(1, 0.52 * Math.abs(side) + Math.abs(i - 2) * 0.24))
      for (const sign of [-1, 1])
        for (let i = 0; i < 5; i++) {
          const next = i + 1
          if (i > 0)
            art.tri(
              blade(i, 0),
              blade(i, sign),
              blade(next, 0),
              colour(i, 0),
              colour(i, sign),
              colour(next, 0),
            )
          if (next < 5)
            art.tri(
              blade(next, 0),
              blade(i, sign),
              blade(next, sign),
              colour(next, 0),
              colour(i, sign),
              colour(next, sign),
            )
        }
      const stamen = offset(p, a, 0.116 * radius, 0, 0.312 * radius)
      art.tri(
        stamen,
        offset(stamen, a, 0, 0.023 * radius),
        offset(stamen, a, 0.093 * radius, 0, 0.23 * radius),
        '#c46e18',
        '#e48123',
        '#ffeb69',
      )
      continue
    }
    for (const sign of [-1, 1]) {
      const side = offset(waist, a, 0.02 * l, w * sign, 0.122 * h)
      art.tri(foot, waist, side, '#c7446a', middle, '#f993b1')
      art.tri(waist, tip, side, middle, outer ? '#f55a85' : '#ffb3bb', '#ffdce4')
    }
  }
  art.put(
    'orb',
    offset(p, 0, 0, 0, radius * 0.31),
    radius * 0.39,
    radius * 0.42,
    radius * 0.39,
    '#f9b329',
  )
}
