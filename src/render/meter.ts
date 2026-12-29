import { PerspectiveCamera, Vector3 } from 'three'
import { R } from '../course/geometry'
import { clamp, type Point } from '../course/model'
import type { guideline } from '../input/guide'

export interface MeterView {
  camera: PerspectiveCamera
  height: number
  grip: boolean
}

export interface Segment {
  p: Point
  x: number
  y: number
  radius: number
  bounce: boolean
  after: boolean
}

/** Space the directional marks in screen pixels, with the original 3D surface and
 * the ordinary depth test. Near and distant segments should be equally
 * easy to count. The bar is a gauge, not a prediction of stopping range. */
export function meterSegments(
  ball: Point,
  path: ReturnType<typeof guideline>,
  view: MeterView,
): Segment[] {
  const { camera, height, grip } = view
  const { marks, bounce } = path
  const screen = new Vector3()
  const halfH = height * 0.5
  const halfW = camera.aspect * halfH
  function project(p: Point) {
    screen.set(p.x, p.y, p.z).applyMatrix4(camera.matrixWorldInverse)
    const depth = -screen.z
    screen.applyMatrix4(camera.projectionMatrix)
    return { p, depth, x: screen.x * halfW, y: screen.y * halfH, d: 0 }
  }
  const start = project(ball)
  const radius = (R * camera.projectionMatrix.elements[5] * halfH) / start.depth
  const inset = (grip ? Math.max(21, radius + 6) * 1.14 : Math.max(11, radius)) + 4
  const points = [start]
  for (const p of marks) {
    const q = project(p)
    if (q.depth < camera.near || Math.abs(q.x) > halfW - 4 || Math.abs(q.y) > halfH - 4) break
    const a = points[points.length - 1]
    q.d = a.d + Math.hypot(q.x - a.x, q.y - a.y)
    points.push(q)
  }
  const span = points[points.length - 1].d - inset
  if (span < 4) return []
  // An entire hole can fit in a very small overview. Preserve several
  // steps there, keeping the meter inside the physical guide.
  const step = Math.min(clamp(height / 48, 10, 18), Math.max(5.6, span / 7))
  const count = clamp(Math.round(span / step), 1, 28)
  const pitch = span / count
  const bank = bounce >= 0 ? points[bounce + 1] : undefined
  const ring = bank && bank.d > inset ? clamp(Math.floor((bank.d - inset) / pitch), 0, count - 1) : -1
  const result: Segment[] = []
  let j = 1
  for (let i = 0; i < count; i++) {
    const d = inset + pitch * (i + 0.5)
    while (j < points.length - 1 && points[j].d < d) j++
    const a = points[j - 1],
      b = points[j]
    const len = b.d - a.d
    if (len < 1e-6) continue
    // A linear fraction on the screen is not linear in camera space.
    const u = (d - a.d) / len,
      t = (u * a.depth) / ((1 - u) * b.depth + u * a.depth)
    result.push({
      p:
        i === ring && bank
          ? bank.p
          : {
              x: a.p.x + (b.p.x - a.p.x) * t,
              y: a.p.y + (b.p.y - a.p.y) * t,
              z: a.p.z + (b.p.z - a.p.z) * t,
            },
      x: (b.x - a.x) / len,
      y: (b.y - a.y) / len,
      radius: clamp(pitch * 0.49, 2.85, 6),
      bounce: i === ring,
      after: !!bank && i > ring && d > bank.d,
    })
  }
  return result
}
