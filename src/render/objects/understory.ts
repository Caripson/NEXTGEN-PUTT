import { blend, offset, type Point } from '../../course/model'
import { place, tint, type Art, type Paint } from '../art'
import type { Model } from './kit'

/** Rigid, concave blades in a spiral rosette. Older outer leaves lean
 * outward and dry at the end. Young central shoots stay almost upright. */
export function agave({ leaves, p, h, rnd, detail }: Model) {
  const count = detail ? 38 : 19
  const steps = detail ? 11 : 5
  const hue = p.color ?? '#659e78'
  const root = place(p, 0, -0.041 * h)
  for (let i = 0; i < count; i++) {
    const u = i / count
    const a = p.yaw + (p.mirror ? -1 : 1) * i * 137.506 + 7 * rnd()
    const l = h * (0.814 + 0.219 * rnd())
    const reach = l * (0.792 - 0.737 * u ** 1.67)
    const rise = l * (0.177 + 0.861 * u)
    const roll = rnd() - 0.5
    const width = l * (0.056 + 0.047 * rnd()) * (1 - 0.41 * u)
    const spring = h * (1 - u) * (0.167 + 0.144 * rnd())
    const paint = tint(hue, 0.377 + 0.78 * u + rnd() * 0.43)
    const edge = tint('#e2d17c', 0.452 + 0.33 * u + 0.25 * rnd())
    const along = (t: number) =>
      offset(
        root,
        a,
        reach * t ** 1.334,
        roll * 0.18 * t * t * h,
        rise * t + spring * Math.sin(Math.PI * t) * 0.79,
      )
    for (const s of [-1, 1]) {
      let m = root,
        r = root,
        margin = root
      for (let j = 1; j <= steps; j++) {
        const t = j / steps
        const base = along(t)
        const w = width * Math.sin((0.174 + 0.826 * t) * Math.PI) ** 0.8
        const out = offset(base, a, w * 0.119, s * w, w * (0.43 + roll * s * t))
        const rim = blend(out, base, 0.056)
        const c = tint(paint, 0.372 + 0.92 * t + 0.16 * Math.sin(Math.PI * t))
        const vein = tint(c, s > 0 ? 0.67 : 0.84)
        if (j > 1) leaves.tri(m, r, rim, vein, c, c)
        if (j < steps) leaves.tri(m, rim, base, vein, c, vein)
        if (detail) {
          leaves.quad(r, margin, out, rim, edge)
          if (j > 2 && j < steps)
            leaves.tri(
              margin,
              out,
              offset(out, a, 0.008 * h, s * 0.009 * h, 0.005 * h),
              edge,
              edge,
              '#ab5933',
            )
        }
        m = base
        r = rim
        margin = out
      }
    }
    if (!detail) continue
    leaves.tri(
      offset(along(0.952), a, 0, h * 0.004),
      along(1.039),
      offset(along(0.95), a, 0, -h * 0.004),
      edge,
      '#71351e',
      '#9f672b',
    )
  }
}

/** A bent rachis with paired lanceolate leaflets on alternate sides. */
export function fernFronds(
  art: Art,
  p: Point,
  yaw: number,
  h: number,
  tone: Paint,
  rnd: () => number,
  detail: boolean,
  mirror = false,
) {
  const count = detail ? 17 : 10,
    n = detail ? 17 : 9
  for (let i = 0; i < count; i++) {
    const angle = yaw + (mirror ? -1 : 1) * 137.508 * i
    const curve = (rnd() - 0.5) * 0.51
    const u = i / count,
      scale = h * (0.728 + 0.261 * rnd())
    const run = scale * (0.966 - 0.537 * u)
    const bend = 1.95 - u * 0.411
    const lift = bend + 0.119 + 0.576 * u + 0.051 * rnd()
    const blade = tint(tone, 0.621 + rnd() * 0.59 + u * 0.16)
    const mid = (t: number) =>
      offset(p, angle, t * run, run * curve * t * t, scale * (lift * t - bend * t * t - 0.014))
    for (let j = 0; j < n; j++) {
      const v = j / n,
        t = (j + 1) / n
      const a = mid(v),
        b = mid(t)
      const w = scale * (0.012 - 0.009 * v)
      const c = tint(blade, 0.56 + 0.42 * v),
        vein = tint(c, 1.591)
      art.quad(
        offset(a, angle, 0, -w),
        offset(a, angle, 0, w),
        offset(b, angle, 0, w),
        offset(b, angle, 0, -w),
        vein,
      )
      if (j / n < 0.125) continue
      for (const s of [-1, 1]) {
        const k = v + (0.29 / n) * (s + 1)
        const base = mid(k)
        const width = scale * 0.162 * Math.sin(Math.PI * (0.054 + 0.932 * k)) ** 0.61
        const outer = offset(
          mid(Math.min(k + 0.102, 1)),
          angle,
          0.037 * scale,
          width * s,
          -0.79 * width,
        )
        const rise = place(blend(base, outer, 0.51), 0, 0.323 * width)
        const f = offset(rise, angle, scale * 0.023, 0, 0.022 * scale * (1 - 2 * v))
        const back = offset(rise, angle, -scale * 0.024, 0, -0.027 * scale * (1 - 2 * v))
        const light = tint(c, 1.63 + 0.2 * rnd())
        if (detail) {
          art.tri(base, back, rise, c, tint(c, 0.73), light)
          art.tri(base, rise, f, c, light, c)
          art.tri(rise, back, outer, light, c, light)
          art.tri(f, rise, outer, c, light, light)
        } else {
          art.tri(base, back, outer, c, c, light)
          art.tri(base, outer, f, c, light, tint(c, 1.2))
        }
      }
    }
  }
}

export function shoots({ at, p, h, leaves, rnd, detail }: Model) {
  if (!detail) return
  // Small boxwood leaves break up the clipped faces and catch the rim light.
  for (let j = 0; j < 485; j++) {
    const end = j % 6 === 0
    const top = j % 5 === 1
    const s = (end ? j / 6 : j) % 2 ? 1 : -1
    const x = end ? 0.944 * s : (rnd() - 0.5) * 1.951
    const y = top ? 0.926 + rnd() * 0.037 : 0.163 + 0.778 * rnd()
    const z = top || end ? (rnd() - 0.5) * 0.546 : s * (0.234 + rnd() * 0.036)
    const axis = p.yaw + rnd() * 108 - 54 + (end ? 90 : 0) + (s < 0 ? 180 : 0)
    const a = at(x, y, z),
      c = tint(p.color ?? '#417c44', 0.35 + 0.68 * y + 0.73 * rnd())
    const b = offset(a, axis, 0.073 * h, 0, (0.063 + 0.047 * rnd()) * h)
    const tip = tint(c, 1.631)
    for (const side of [-1, 1]) {
      const flank = offset(blend(a, b, 0.494), axis, 0.013 * h, side * 0.039 * h, 0.016 * h)
      leaves.tri(a, b, flank, c, tip, tint(c, 1.35))
    }
  }
}
