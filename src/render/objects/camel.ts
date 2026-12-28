import { CatmullRomCurve3, Vector3 } from 'three'
import { blend, clamp, point, type Point } from '../../course/model'
import { Art, place, tint, type Paint } from '../art'

const brown = '#8c5433',
  dark = '#4c2b21',
  gold = '#deac63'
export const pace = 0.735
export const period = 1.94

/** Height 2.24 m, looking along local +X. An elliptical sweep preserves a
 * single smooth silhouette across the hips, hump and chest. */
export function camelBody(detail: boolean, blanket: Paint = '#b03d2a') {
  const art = new Art()
  function hide(rows: number[][], side: number, neck = false) {
    const spine = new CatmullRomCurve3(rows.map(([x, y, a]) => new Vector3(x, y, a)))
    const scale = new CatmullRomCurve3(rows.map(([, y, , b], i) => new Vector3(i, y, b)))
    const n = detail ? side : Math.floor(side * 0.68)
    const m = detail ? 14 : 7
    let last: { q: Point; c: ReturnType<typeof tint> }[] = []
    for (let j = 0; j <= n; j++) {
      const v = j / n
      const { x, y, z: r } = spine.getPoint(v)
      const w = scale.getPoint(v).z,
        tan = spine.getTangent(v)
      const turn = neck ? Math.atan2(tan.y, tan.x) : 0
      const ring = Array.from({ length: m }, (_, i) => {
        const a = (Math.PI * 2 * i) / m
        const dy = r * Math.cos(a)
        const q = point(x - Math.sin(turn) * dy, y + Math.cos(turn) * dy, Math.sin(a) * w)
        const hue = neck && v > 0.722 ? '#d89a64' : '#bc7d47'
        return { q, c: tint(hue, 0.8 + 0.257 * Math.cos(a) + 0.082 * Math.cos(i * 13.53 + v * 25)) }
      })
      if (j)
        for (let i = 0; i < m; i++) {
          const k = (i + 1) % m
          const a = last[i],
            b = last[k],
            c = ring[k],
            d = ring[i]
          art.tri(a.q, b.q, c.q, a.c, b.c, c.c)
          art.tri(a.q, c.q, d.q, a.c, c.c, d.c)
        }
      last = ring
    }
  }
  hide(
    [
      [-0.944, 1.336, 0.002, 0.002],
      [-0.83, 1.342, 0.233, 0.211],
      [-0.66, 1.361, 0.35, 0.302],
      [-0.477, 1.374, 0.432, 0.33],
      [-0.342, 1.469, 0.558, 0.362],
      [-0.169, 1.487, 0.622, 0.37],
      [0.017, 1.474, 0.551, 0.367],
      [0.221, 1.376, 0.445, 0.357],
      [0.474, 1.31, 0.397, 0.314],
      [0.63, 1.334, 0.318, 0.268],
      [0.724, 1.381, 0.15, 0.17],
    ],
    23,
  )
  hide(
    [
      [0.52, 1.303, 0.282, 0.242],
      [0.76, 1.283, 0.218, 0.193],
      [0.933, 1.374, 0.183, 0.16],
      [1.046, 1.566, 0.139, 0.129],
      [1.087, 1.787, 0.118, 0.105],
      [1.138, 1.971, 0.094, 0.093],
      [1.211, 2.035, 0.124, 0.119],
      [1.326, 2.026, 0.117, 0.099],
      [1.478, 1.976, 0.085, 0.081],
      [1.524, 1.978, 0.074, 0.068],
      [1.572, 1.965, 0.003, 0.003],
    ],
    22,
    true,
  )
  art.beam(point(-0.825, 1.45), point(-1.032, 0.897), 0.04, brown, 'taper')
  art.put('orb', point(-1.039, 0.823), 0.063, 0.252, 0.071, dark, 0, 0, -0.157)
  for (const s of [-1, 1]) {
    art.put('orb', point(1.284, 2.068, s * 0.105), 0.047, 0.042, 0.034, '#281918')
    art.put('orb', point(1.177, 2.146, s * 0.067), 0.061, 0.144, 0.069, brown, 0.08, 0, 0.331)
    art.put('orb', point(1.513, 2.011, s * 0.068), 0.035, 0.019, 0.016, '#41251c')
    art.put('orb', point(1.489, 1.96, s * 0.067), 0.122, 0.013, 0.024, '#6a402b')
    art.beam(point(1.435, 1.891, s * 0.058), point(1.47, 2.089, s * 0.061), 0.018, '#b04425')
    art.beam(point(1.441, 1.94, s * 0.079), point(1.15, 2.013, s * 0.122), 0.015, dark)
    // Saddle rug bends around the rib cage. The fringe hangs below the red bands.
    const border = (u: number, v: number) => {
      const x = -0.545 + 0.816 * u
      const y = 1.674 + 0.154 * Math.sin(Math.PI * u) - v * 0.654
      const z = 0.323 + 0.091 * Math.sin((v + 0.08) * Math.PI) + 0.009 * Math.sin(16 * u)
      return point(x, y, s * z)
    }
    for (let j = 0; j < 7; j++)
      for (let i = 0; i < 5; i++) {
        const left = i / 5,
          right = (i + 1) / 5,
          top = j / 7,
          bottom = (j + 1) / 7
        const c = j === 1 || j === 5 ? gold : j === 3 ? (i % 2 ? '#253848' : '#ffce94') : blanket
        art.quad(
          border(left, top),
          border(right, top),
          border(right, bottom),
          border(left, bottom),
          c,
          tint(c, 0.87),
        )
      }
    if (detail)
      for (let i = 0; i <= 10; i++) {
        const q = border(i * 0.1, 1)
        art.beam(q, place(q, -0.023, -0.081), 0.017, i % 2 ? blanket : gold)
      }
    // Continue the fabric up to the saddle instead of ending in midair.
    function folded(u: number, v: number) {
      const q = border(u, 0)
      const lift = 0.04 + 0.244 * Math.sin(Math.PI * u)
      return place(q, 0, v * lift, -q.z * (1 - Math.cos(v * Math.PI * 0.5)))
    }
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 10; i++) {
        const a = i / 10,
          b = (i + 1) / 10,
          u = j / 5,
          v = (j + 1) / 5
        art.quad(folded(a, u), folded(b, u), folded(b, v), folded(a, v), j === 1 ? gold : blanket)
      }
    for (const front of [true, false]) {
      const x = front ? 0.362 : -0.624
      const end = point(x, 1.777, 0.096 * s)
      art.beam(point(x, 1.345, 0.29 * s), end, 0.047, dark)
      art.beam(end, point(x, 1.795), 0.047, dark)
      art.put('orb', end, 0.06, 0.073, 0.063, gold)
    }
  }
  return art
}

export type Limb = (a: Point, b: Point, width: number, tone: Paint) => void

/** A walking dromedary brings the two legs on one side forward almost
 * together. During stance a foot's local velocity cancels root travel. */
export function gait(phase: number, front: boolean, side: number) {
  const u = (phase + (front ? 0 : 0.119) + (side > 0 ? 0 : 0.5)) % 1
  const stance = 0.613
  const stride = period * pace * stance
  const v = clamp((u - stance) / (1 - stance), 0, 1)
  const t = v * v * (3 - 2 * v)
  return { x: stride * (0.5 - Math.min(1, u / stance) + t), lift: Math.sin(Math.PI * v) ** 1.42 }
}

export function legs(
  emit: Limb,
  phase?: number,
  floor: (x: number, z: number) => number = () => 0,
  contact?: (sole: Point, lift: number) => void,
) {
  for (const s of [-1, 1])
    for (const front of [true, false]) {
      const swing =
        phase !== undefined ? gait(phase, front, s) : { x: s * (front ? 0.123 : 0.183), lift: 0 }
      const z = s * 0.169
      const x = (front ? 0.58 : -0.642) + swing.x
      const surface = point(x, floor(x, z), z)
      contact?.(surface, swing.lift)
      const foot = place(surface, 0, 0.045 + 0.18 * swing.lift)
      const hip = point(front ? 0.464 : -0.58, 1.353, z)
      const elbow = point(
        hip.x + (front ? -0.025 : 0.14) + 0.23 * swing.x,
        0.961 + swing.lift * 0.041,
        z,
      )
      const ankle = place(foot, -0.041, 0.103)
      // Keep the bend of the carpus opposite the rear hock.
      const delta = place(ankle, -elbow.x, -elbow.y)
      const len = Math.max(0.16, Math.hypot(delta.x, delta.y))
      // Forelegs bear weight almost straight. Fold the carpus on lift
      // and let the thigh reach ahead of the rear hock.
      const bend = front ? 0.024 + 0.192 * swing.lift : -0.116 - 0.091 * swing.lift
      const joint = place(blend(elbow, ankle, 0.5), (-delta.y * bend) / len, (delta.x * bend) / len)
      emit(hip, elbow, front ? 0.219 : 0.276, '#ab6e41')
      emit(elbow, joint, front ? 0.132 : 0.145, '#bd8455')
      emit(place(joint, 0, 0.019), ankle, 0.092, brown)
      emit(place(ankle, 0, 0.022), foot, 0.086, brown)
      emit(place(foot, -0.06, -0.003), place(foot, 0.145, -0.009), 0.105, dark)
    }
}

/** The still version uses the same dimensions and anatomy as the walkers. */
export function restingCamel(
  art: Art,
  p: Point,
  yaw: number,
  height: number,
  detail: boolean,
  flip: boolean,
  colour?: Paint,
) {
  const figure = camelBody(detail, colour)
  legs((a, b, r, c) => figure.beam(a, b, r, c, 'taper'))
  art.stamp(figure, p, height / 2.24, yaw, flip)
}
