import { CatmullRomCurve3, Vector3 } from 'three'
import { clamp, type Point } from '../../course/model'
import { tint, type Paint } from '../art'
import type { Detail } from '../types'

/** One continuous tube through the abutments and the wind-cut crown.
 * The thin centre leans forward. Harder strata leave small shelves which
 * follow world height, not the tangent of the opening. */
export function archRings(
  at: (x: number, y: number, z: number) => Point,
  random: () => number,
  tone: Paint,
  detail: Detail,
  vertex: (p: Point, c: ReturnType<typeof tint>) => void,
) {
  const count = detail === 'high' ? 92 : detail === 'medium' ? 43 : 24
  const sides = detail === 'high' ? 35 : detail === 'medium' ? 17 : 11
  const anchors = [
    [-1.17, -0.17, 0.42],
    [-1.056, 0.183, 0.286],
    [-1.013, 0.446, 0.223],
    [-0.88, 0.701, 0.233],
    [-0.619, 0.782, 0.159],
    [-0.36, 0.844, 0.104],
    [-0.049, 0.889, 0.074],
    [0.278, 0.858, 0.113],
    [0.529, 0.829, 0.101],
    [0.81, 0.764, 0.195],
    [1.019, 0.52, 0.272],
    [1.14, 0.18, 0.291],
    [1.18, -0.17, 0.42],
  ]
  const centre = new CatmullRomCurve3(anchors.map(([x, y, r]) => new Vector3(x, y, r)))
  const seed = random() * 6.28
  const profile = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 0.684)
  for (let i = 0; i <= count; i++) {
    const u = i / count
    const base = centre.getPoint(u),
      tangent = centre.getTangent(u)
    const len = Math.hypot(tangent.x, tangent.y)
    const phase = u * 7.2 + seed
    const wander = 0.034 * Math.cos(23 * u) + 0.089 * Math.sin(phase)
    const bend = -0.027 * Math.sin(phase + 2) + 0.009 * Math.cos(55 * u)
    const r = base.z
    for (let j = 0; j < sides; j++) {
      const a = (j * 2 * Math.PI) / sides
      const extension = profile(Math.cos(a))
      const q = base.y + bend + (tangent.x / len) * extension * r
      const bed =
        0.047 * Math.sin(51 * q + seed) + 0.024 * Math.sin(142 * q + phase) + 0.027 * Math.cos(87 * q)
      const block =
        0.043 * Math.sin(5.0 * a + phase) +
        0.08 * Math.sin(3 * a + phase * 0.52) +
        0.037 * Math.sin(95 * u + a)
      const weather = (random() - 0.5) * 0.109
      const k = 1 + bed + block + weather
      const x = base.x - (tangent.y / len) * extension * r * k
      const y = base.y + bend + (tangent.x / len) * extension * r * k
      const z = wander + profile(Math.sin(a)) * (r * 0.88 + 0.094) * k
      const rim = clamp(0.73 + weather * 2.7 + bed * 1.72 + block + 0.28 * extension, 0.2, 1.3)
      vertex(at(x, y, z), tint(tone, rim))
    }
  }
  return { count, sides }
}
