/** A single continuous camera move, measured from the incoming camera, never
 * from the tee. Sampling the same time twice gives exactly the same framing. */
import * as T from 'three'
import { cellAt, contains, DECK, nearestOnWall, planeY, type Course } from '../course/geometry'
import { DEG, clamp, distance, mix, point, type Point } from '../course/model'
import { afterglow } from '../replay/flight'

const sweep = 54 * DEG
const axis = (p: Point, a: number, r: number, y: number) =>
  point(p.x + Math.sin(a) * r, p.y + y, p.z + Math.cos(a) * r)
function headroom(c: Course) {
  let clear = Infinity
  const p = c.cup
  for (const f of cellAt(c, p.x, p.z)?.faces ?? []) {
    if (!contains(f, p.x, p.z)) continue
    const h = planeY(f, p.x, p.z) - p.y - DECK
    if (h > 0.1) clear = Math.min(clear, h - 0.05)
  }
  return clamp(clear / 3.2, 0.085, 1)
}

// Prefer the side of the green with an unobstructed view. This is evaluated
// once per finish. A rare custom cup below a bridge gets its own smaller show.
function obstruction(c: Course, start: number, rotation: number, scale: number) {
  let cost = 0
  for (let j = 1; j <= 6; j++) {
    const a = start + (rotation * j) / 6
    for (let i = 1; i <= 19; i++) {
      const radius = 0.28 * i * scale
      const p = axis(c.cup, a, radius, 0.52 * radius)
      const cell = cellAt(c, p.x, p.z)
      if (!cell) continue
      for (const f of cell.faces) {
        if (!contains(f, p.x, p.z)) continue
        const rise = planeY(f, p.x, p.z) - p.y
        if (rise > -0.05 && rise < 1.6 * scale) cost += 2
      }
      for (const w of cell.walls) {
        const q = nearestOnWall(w, p.x, p.z)
        if (distance(p, q) < w.radius + 0.14 && q.y < p.y + 0.38 && q.y + w.height > p.y - 0.09)
          cost += 1 + Math.min(w.height, 2)
      }
    }
  }
  return cost
}

export class CupOrbit {
  private start: T.Vector3
  private facing: T.Quaternion
  private shift: T.Vector2
  private fov: number
  private angle: number
  private turn: number
  private radius: number
  readonly fireAngle: number
  readonly scale: number
  constructor(
    readonly course: Course,
    cam: T.PerspectiveCamera,
    shift: T.Vector2,
  ) {
    const p = course.cup
    this.start = cam.position.clone()
    this.facing = cam.quaternion.clone()
    this.shift = shift.clone()
    this.fov = cam.fov
    this.radius = distance(p, this.start)
    // Looking straight down has no reliable horizontal offset. Use the
    // horizontal projection of the camera's right vector in that case.
    const side = new T.Vector3(1, 0, 0).applyQuaternion(cam.quaternion)
    const a = (this.angle =
      this.radius > 0.03
        ? Math.atan2(this.start.x - p.x, this.start.z - p.z)
        : Math.atan2(-side.z, side.x))
    const size = (this.scale = headroom(course))
    this.turn =
      obstruction(course, a, sweep, size) <= obstruction(course, a, -sweep, size) ? sweep : -sweep
    this.fireAngle = a + this.turn * 0.39
  }
  update(
    cam: T.PerspectiveCamera,
    focus: T.Vector3,
    shift: T.Vector2,
    w: number,
    h: number,
    seconds: number,
    ceiling: (c: Course, focus: Point, eye: Point) => number,
  ) {
    const p = this.course.cup,
      scale = this.scale
    const t = clamp(seconds, 0, afterglow),
      u = t / afterglow
    // A damped crane clears the first burst. Give the azimuth a longer
    // ease so it is still changing when the last embers descend.
    const rise = 1 - (1 + 4.72 * t) * Math.exp(-4.72 * t)
    const pan = u - Math.sin(2 * Math.PI * u) * 0.073
    const angle = this.angle + this.turn * pan
    const aspect = w / h
    const fov = aspect < 1 ? 57 : 48
    const radius = scale * (Math.max(4.62, 3.55 / Math.max(0.32, aspect)) + 0.6 * u)
    const up = scale * (2.18 + 0.34 * u) + 0.145 * radius
    const at = axis(p, angle, mix(this.radius, radius, rise), mix(this.start.y - p.y, up, rise))
    const cap = ceiling(this.course, p, at)
    if (cap < at.y) at.y = mix(at.y, cap, rise)
    cam.position.set(at.x, at.y, at.z)
    focus.set(p.x, p.y + scale * 1.04 * rise, p.z)
    cam.lookAt(focus)
    const settle = clamp(t / 0.24, 0, 1)
    cam.quaternion.slerp(this.facing, 1 - settle * settle * (3 - 2 * settle))
    cam.fov = mix(this.fov, fov, rise)
    cam.near = 0.022
    cam.far = Math.max(265, cam.position.distanceTo(focus) * 3)
    cam.aspect = aspect
    shift.copy(this.shift).multiplyScalar(1 - rise)
    cam.setViewOffset(w, h, shift.x * w, shift.y * h, w, h)
    cam.updateMatrixWorld()
  }
}
