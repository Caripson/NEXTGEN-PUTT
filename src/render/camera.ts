import * as T from 'three'
import { visitDecoration } from '../course/objects'
import {
  DECK,
  R,
  cellAt,
  contains,
  floorAt,
  planeY,
  visitCells,
  nearestOnWall,
  type Course,
} from '../course/geometry'
import {
  DEG,
  clamp,
  direction,
  distance,
  normalAngle,
  offset,
  point,
  type Point,
} from '../course/model'
import { WATER_LAYER, WORLD_LAYER, DECOR_LAYER } from './types'
import type { Handle } from '../input/pull'
import type { PlayableArea } from './framing'
import { v3 } from './art'
import { CupOrbit } from './cup-orbit'
import { Chase } from './chase'
import type { Motion } from '../replay/flight'

// At the size limit (130 m on each axis) a phone may need to back away
// several hundred metres to fit the course between the panels.
export const MAX_CAMERA_RANGE = 1200
export const baseFov = (w: number, h: number) => (h > w ? 61 : 52)
export const studioAngle = (inspect: boolean, pitch = 0) =>
  inspect ? clamp(0.84 + pitch, 0.23, 1.54) : Math.PI / 2 - 0.00001

// Keep the first centimetres of the frustum for genuine close-ups. Using a
// 22 mm near plane at all ranges quantises a 24-bit depth buffer to almost
// 7 mm at 50 m, more than the relief of the inlays on a distant green.
function nearPlane(eye: T.Vector3, focus: Point, highest: number) {
  const clearance = Math.hypot(eye.x - focus.x, eye.y - focus.y, eye.z - focus.z)
  return clamp(Math.min(clearance * 0.16, Math.max(0.12, (eye.y - highest - 3) * 0.1)), 0.022, 16)
}

export type CameraMode = 'menu' | 'preview' | 'shot' | 'overview' | 'top' | 'cup' | 'edit' | 'inspect'
export interface CameraState {
  mode: CameraMode
  yaw: number
  zoom: number
  pitch: number
  focus: Point
  locked: boolean
  reduced: boolean
  seconds: number
  /** The builder shows the tee within a smaller window of the main canvas. */
  shotHeight?: number
  offsetX?: number
  offsetY?: number
  range?: number
  fly?: number
  area?: PlayableArea
  menuTop?: number
  chase?: Motion
}
export function cupView(active: boolean, remaining: number, speed: number) {
  return active ? remaining < 2.1 : remaining < 1.38 && speed < 3.05
}
export function midPoint(c: Course) {
  const bb = c.bounds
  return point((bb.maxX + bb.minX) / 2, (bb.minY + bb.maxY) / 2, (bb.maxZ + bb.minZ) / 2)
}
export function frameDistance(c: Course, aspect: number) {
  const b = c.bounds
  return Math.max(4.5, (b.maxZ - b.minZ) * 1.24, ((b.maxX - b.minX) / Math.max(0.25, aspect)) * 1.25)
}
// Fit the real course vertices inside the region left free by the HUD.
// Perspective foreshortening matters near the player, especially in portrait.
export function fitCourse(
  c: Course,
  origin: Point,
  yaw: number,
  angle: number,
  fov: number,
  aspect: number,
  safeX: number,
  safeY: number,
  includeDecorations = false,
) {
  const frame = fitPoints(origin, yaw, angle, fov, aspect, safeX, safeY)
  const { visit } = frame
  for (const f of c.faces) {
    visit(f.a)
    visit(f.b)
    visit(f.c)
  }
  if (includeDecorations)
    for (const p of c.hole.parts) if (p.kind === 'decor') visitDecoration(p, visit)
  visit(point(c.cup.x, c.cup.y + 1.97, c.cup.z))
  return frame.distance()
}
/** Fit auxiliary editing points with the same perspective and off-centre
 * projection as the course. Margins are fractions of the entire canvas. */
export function fitPoints(
  origin: Point,
  yaw: number,
  angle: number,
  fov: number,
  aspect: number,
  safeX: number,
  safeY: number,
  minimum = 3,
) {
  const u = Math.sin(yaw * DEG),
    v = Math.cos(yaw * DEG),
    sin = Math.sin(angle),
    cos = Math.cos(angle)
  const half = Math.tan((fov * DEG) / 2)
  let d = minimum
  const visit = (p: Point) => {
    const x = p.x - origin.x,
      y = p.y - origin.y,
      z = p.z - origin.z
    const f = u * x - v * z
    const depth = cos * f - sin * y
    d = Math.max(
      d,
      Math.abs(v * x + u * z) / (half * aspect * safeX) - depth,
      Math.abs(sin * f + cos * y) / (half * safeY) - depth,
    )
  }
  return { visit, distance: () => d }
}
/** Raise and shorten the boom when the sightline crosses a railing or tunnel wall. */
function boom(c: Course, focus: Point, yaw: number, back: number, height: number) {
  // Below the last playable layer the edge we just crossed is a floor,
  // not a tunnel roof. Keep the camera above it as the ball drops away.
  const drop = Math.max(0, c.bounds.minY - focus.y)
  let h = drop ? Math.max(height, 0.48 + drop + Math.min(0.63, 1.86 * drop)) : height,
    limit = Infinity,
    bed = drop ? c.bounds.minY : focus.y - R
  const samples = Math.max(16, Math.ceil(back / 0.11))
  for (let i = 1; i <= samples; i++) {
    const t = i / samples
    const p = offset(focus, yaw, -back * t)
    const cell = cellAt(c, p.x, p.z)
    if (!cell) continue
    let floor = -Infinity
    for (const f of cell.faces) {
      if (!contains(f, p.x, p.z)) continue
      const surface = planeY(f, p.x, p.z)
      // Follow the connected bed back up a slope. Treat a separate layer as
      // overhead even when it is a playable bridge rather than a tunnel roof.
      if (!f.roof && surface <= bed + 0.18 + back / samples) {
        floor = Math.max(floor, surface)
        if (surface > focus.y - 0.03) h = Math.max(h, (surface + 0.061 - focus.y) / t)
      } else {
        const ceiling = surface - DECK - 0.09
        if (ceiling > focus.y + 0.08) limit = Math.min(limit, (ceiling - focus.y) / t)
      }
    }
    if (Number.isFinite(floor)) bed = floor
    for (const w of cell.walls) {
      const q = nearestOnWall(w, p.x, p.z)
      if (
        distance(p, q) > w.radius + back / 26 ||
        q.y > focus.y + 0.56 ||
        q.y + w.height < focus.y - 0.12
      )
        continue
      const required = (q.y + w.height + 0.09 - focus.y) / t
      if (required > back * 2.7 && w.height > 0.42)
        return offset(focus, yaw, -Math.max(0.18, back * (t - 0.1)), 0, 0.28)
      h = Math.max(h, Math.min(back * 2.2, required))
    }
  }
  if (drop && h > 2.65 + drop && back > 0.12) return boom(c, focus, yaw, back * 0.55, height * 0.73)
  if (limit < h && back > 0.51) return boom(c, focus, yaw, back * 0.72, Math.min(h * 0.72, limit))
  return offset(focus, yaw, -back, 0, Math.min(h, limit))
}
/**
 * The desired boom can be clear while the damped camera cuts the inside
 * of a turn. Clip the *actual* horizontal sightline against each overhead
 * or receding face in barycentric space. A plane is affine, so the two ends of the
 * clipped segment bound the entire sightline, including very thin roofs.
 */
export function ceilingHeight(c: Course, focus: Point, eye: Point) {
  return sightHeight(c, focus, eye, false)
}
function sightHeight(c: Course, focus: Point, eye: Point, fall: boolean) {
  let limit = eye.y
  const dx = eye.x - focus.x,
    dz = eye.z - focus.z
  const clearance = 0.052
  visitCells(c, focus, eye, (cell) => {
    for (const f of cell.faces) {
      // A playable deck on another level is also a ceiling. Never duck
      // below the current playing surface when backing up a ramp.
      if (fall) {
        if (f.roof || Math.min(f.a.y, f.b.y, f.c.y) > c.bounds.minY + 0.2) continue
      } else if (!f.roof && Math.max(f.a.y, f.b.y, f.c.y) < focus.y + DECK + 0.18) continue
      const x = focus.x - f.a.x,
        z = focus.z - f.a.z
      const u = x * f.ux + z * f.uz,
        v = x * f.vx + z * f.vz
      const du = dx * f.ux + dz * f.uz,
        dv = dx * f.vx + dz * f.vz
      let min = 0,
        max = 1
      // u,v,1-u-v must all remain nonnegative.
      for (let i = 0; i < 3; i++) {
        const start = i === 0 ? u : i === 1 ? v : 1 - u - v
        const rate = i === 0 ? du : i === 1 ? dv : -du - dv
        if (rate > 1e-10) min = Math.max(min, -start / rate)
        else if (rate < -1e-10) max = Math.min(max, -start / rate)
        else if (start < 0) {
          max = -1
          break
        }
      }
      if (max < min || max <= 1e-6) continue
      const rise = dx * f.dx + dz * f.dz
      if (fall) {
        // Keep the entire radius visible above the last edge. Only an
        // edge between the ball and eye matters, never one over the ball.
        if (min > 1e-6) {
          const top = planeY(f, focus.x, focus.z) - focus.y + R + 0.017
          limit = Math.max(limit, focus.y + rise + top / (top >= 0 ? min : max))
        }
        continue
      }
      const ceiling = planeY(f, focus.x, focus.z) - DECK - focus.y
      // Seen from above at its nearest edge, this is the approach to a
      // downhill putt, not a ceiling. Preserve the boom over the crest.
      const entry = ceiling + (rise - (eye.y - focus.y)) * min
      if (!f.roof && entry < -DECK + 0.012) continue
      if (ceiling + rise * min < (f.roof ? 0.087 : 0.18)) continue
      const allowed =
        focus.y + rise + (ceiling - clearance) / (ceiling >= clearance ? max : Math.max(min, 1e-6))
      if (allowed > focus.y + 0.07) limit = Math.min(limit, allowed)
    }
  })
  return limit
}
export class Rig {
  camera = new T.PerspectiveCamera(52, 1, 0.022, 265)
  private desired = new T.PerspectiveCamera()
  private shifted = new T.Vector2()
  private previous: CameraMode | null = null
  private snap = true
  finale?: CupOrbit
  private glide = 0
  private travel = new Chase()
  private arrival = 0
  private focus = new T.Vector3()
  constructor() {
    this.camera.layers.enable(WORLD_LAYER)
    this.camera.layers.enable(WATER_LAYER)
    this.camera.layers.enable(DECOR_LAYER)
  }
  reset() {
    this.travel.reset()
    this.finale = undefined
    this.snap = true
  }
  ballHandle(
    ball: Point,
    aim: number,
    width: number,
    height: number,
    course?: Course,
  ): Handle | undefined {
    const p = v3(ball).project(this.camera)
    if (p.z < 0 || p.z >= 1 || Math.abs(p.x) >= 1 || Math.abs(p.y) >= 1) return
    const floor = course && floorAt(course, ball.x, ball.z, ball.y)
    // A tangent vector has homogeneous w = 0, so camera translation never
    // changes it. Differentiate the perspective divide at the actual ball,
    // including the view offset, zoom and partial camera transitions.
    const tangent = (x: number, y: number, z: number) => {
      const v = new T.Vector4(x, y, z, 0)
        .applyMatrix4(this.camera.matrixWorldInverse)
        .applyMatrix4(this.camera.projectionMatrix)
      return { x: v.x - p.x * v.w, y: ((p.y * v.w - v.y) * height) / width }
    }
    const east = tangent(1, floor?.dx ?? 0, 0),
      north = tangent(0, -(floor?.dz ?? 0), -1)
    const sin = Math.sin(aim * DEG),
      cos = Math.cos(aim * DEG)
    const dx = -(east.x * sin + north.x * cos)
    const dy = -(east.y * sin + north.y * cos)
    const n = Math.hypot(dx, dy)
    const z = -v3(ball).applyMatrix4(this.camera.matrixWorldInverse).z
    return {
      x: (1 + p.x) * width * 0.5,
      y: (1 - p.y) * height * 0.5,
      radius: (R * height * this.camera.projectionMatrix.elements[5]) / (2 * z),
      basis: { east, north, yaw: aim, radial: this.previous === 'top' || this.previous === 'overview' },
      back: n > 0.00001 ? { x: dx / n, y: dy / n } : { x: 0, y: 1 },
      width,
      height,
    }
  }
  cupSide(c: Course, ball: Point, yaw: number) {
    const p = v3(c.cup).project(this.camera)
    if (p.z >= 0 && p.z <= 1) {
      if (Math.abs(p.x) < 0.985) return 0
      return p.x > 0 ? 1 : -1
    }
    return normalAngle(direction(ball, c.cup) - yaw) > 0 ? 1 : -1
  }
  update(c: Course, frame: CameraState, dt: number, w: number, h: number, finish?: number) {
    const cam = this.camera,
      mode = frame.mode
    if (
      finish !== undefined &&
      !frame.reduced &&
      !this.snap &&
      (!this.finale || this.previous === mode)
    ) {
      if (!this.finale || this.finale.course !== c) this.finale = new CupOrbit(c, cam, this.shifted)
      this.finale.update(cam, this.focus, this.shifted, w, h, finish, ceilingHeight)
      this.previous = mode
      return this.focus
    }
    this.finale = undefined
    if (frame.locked && !this.snap) return this.focus
    const chase = this.travel.sample(
      mode === 'shot' && !frame.reduced && !frame.fly && !frame.shotHeight ? frame.chase : undefined,
    )
    const vertical = h > w,
      aspect = w / h
    let yaw = frame.yaw,
      fov = baseFov(w, h)
    let start: Point, look: Point
    let shiftX = 0,
      shiftY = 0
    const area = frame.area?.width === w && frame.area?.height === h ? frame.area : undefined
    const ball = frame.focus
    const zoom = frame.zoom
    const t = frame.reduced ? 0 : frame.seconds
    if (this.previous === 'menu' && mode === 'shot') this.glide = 0.78
    this.glide = Math.max(0, this.glide - dt)
    switch (mode) {
      case 'menu': {
        yaw = c.tee.yaw + (vertical ? -0.5 : 9.3) + Math.sin(t * 0.16) * (vertical ? 0.54 : 1.65)
        const short = h < 510 && !vertical
        fov = vertical ? 55 : short ? 51 : 47.5
        const d = vertical ? 1.31 : short ? 1.19 : 1.09
        const angle = vertical ? 0.175 : short ? 0.164 : 0.151
        shiftX = vertical ? 0 : -0.134
        shiftY = vertical ? 0.006 : 0
        let up = (vertical ? 0.392 : short ? 0.48 : 0.456) + 0.004 * Math.sin(t * 0.42)
        if (vertical && frame.menuTop) {
          // Frame the entire ball and contact shadow above the actual top of
          // Quick Play, including a wrapped translation or a bottom safe area.
          const scale = 0.5 / Math.tan(0.5 * fov * DEG)
          const limit = (frame.menuTop - 16) / h - (R * scale) / d
          up = clamp(d * Math.tan(angle + Math.atan((limit - 0.5 + shiftY) / scale)), 0.198, up)
          shiftY = Math.max(shiftY, 0.5 + Math.tan(Math.atan(up / d) - angle) * scale - limit)
        }
        start = offset(ball, yaw, -d, 0, up)
        look = offset(start, yaw, 4, 0, -4 * Math.tan(angle))
        break
      }
      case 'preview': {
        const mid = midPoint(c)
        yaw = -20 + Math.sin(t * 0.13) * 13
        const a = 0.87
        const width = vertical ? 1 : 1 - Math.min(440 / w, 0.44) - 0.03
        const height = vertical
          ? Math.max(0.21, 0.49 - 141 / h)
          : Math.max(0.45, 1 - (h < 510 ? 152 : 183) / h)
        const d = fitCourse(c, mid, yaw, a, fov, aspect, width * 0.87, height * 0.86)
        start = offset(mid, yaw, -d * Math.cos(a), 0, d * Math.sin(a))
        look = mid
        shiftX = (1 - width) * 0.5
        shiftY = (1 - height) * 0.5
        break
      }
      case 'shot': {
        yaw += chase.yaw
        fov += chase.fov
        if (frame.shotHeight) {
          fov = (2 * Math.atan(Math.tan((fov * DEG) / 2) / frame.shotHeight)) / DEG
          shiftX = frame.offsetX ?? 0
        }
        // Give a thumb real travel in a short landscape tab. Lower the eye
        // at the same time so the distant cup stays below the header.
        const compact = vertical || frame.offsetY ? 0 : clamp((640 - h) / 230, 0, 1)
        // On tall phones keep the ball and its touch target as large as
        // before, but fit more of the far bank and horizon between the edges.
        const wide =
          vertical && !frame.shotHeight && frame.offsetY === undefined
            ? clamp(aspect / 0.659, 0.738, 1)
            : 1
        const baseScale = 0.5 / Math.tan(fov * DEG * 0.5)
        if (wide < 1) fov = (2 * Math.atan(0.5 / (baseScale * wide))) / DEG
        const d = clamp(((1.665 - compact * 0.181) * wide) / zoom, 0.54, 4.7)
        // A far-off lower green can be several storeys below a level tee.
        // Keep the skyline in the shot until the ball approaches the first
        // descent. Raise the eye smoothly over the next six metres.
        const place = c.hole.conditions.place
        const highDeck = place === 'rio' || place === 'tokyo' || place === 'cenote'
        const abovePanel = vertical || !area ? 0 : clamp((0.63 - area.sideTop / h) * 10, 0, 1)
        const run = highDeck ? clamp((distance(ball, c.tee) - 1.8) / 6, abovePanel, 1) : 1
        const climb = place === 'singapore' || place === 'tokyo' ? 0.123 : 0.162
        const drop =
          clamp((ball.y - R - c.cup.y - 0.4) * climb, 0, 0.346) *
          (0.12 + 0.88 * run * run * (3 - 2 * run))
        // At the castles, lighthouse and river banks, fit the full
        // skyline above the passage without sacrificing pull distance.
        const horizon =
          place === 'giza' || place === 'bagan' || place === 'rio'
            ? 0.298
            : place === 'cenote' || place === 'waitomo'
              ? 0.347
              : place === 'highlands' || place === 'bled' || place === 'lofoten'
                ? 0.321
                : place === 'tylosand'
                  ? 0.424
                  : place === 'vik' || place === 'tokyo'
                    ? 0.399
                    : 0.52
        const eye = Math.min(horizon, 0.52 - compact * 0.123)
        shiftY = frame.offsetY ?? (vertical ? (h < 680 ? 0.146 : 0.088) : compact * 0.115 + 0.029)
        shiftY -= Math.tan(0.229) * baseScale * (1 - wide)
        let pitch = Math.max(0.08, eye + frame.pitch) + drop
        // At long range the cup can be on the horizon behind the header.
        // Set the greatest safe down angle for the straight-ahead view. The
        // result is independent of yaw, keeping the camera stable when aiming.
        if (!vertical && area && zoom === 1 && !frame.pitch && !frame.offsetY && !frame.shotHeight) {
          const depth = d + distance(ball, c.cup)
          const maximum = 0.229 + Math.atan((0.5 - shiftY - area.header / h) / baseScale)
          for (let i = 0; i < 3; i++) {
            const elevation = Math.atan2(ball.y + d * pitch - c.cup.y, depth)
            if (Math.atan(pitch) <= maximum + elevation) break
            pitch = Math.max(0.16, Math.tan(maximum + elevation))
          }
        }
        // On very high tees, raising the lens also increases its distance
        // from the ball. Bound the slant range on portrait screens so the
        // visible radius at the default zoom stays at least 2.35% of height.
        const back =
          vertical && !frame.shotHeight
            ? d *
              Math.min(
                1,
                (R * baseScale) / (1.665 * Math.hypot(1, eye + drop) * Math.cos(0.229) * 0.0235),
              )
            : d
        const fall = clamp((c.bounds.minY - ball.y) / 0.35, 0, 1)
        const reach = Math.min(5.1, back + chase.back * (vertical ? 0.84 : 1)) * (1 - 0.17 * fall)
        start = boom(c, ball, yaw, reach, reach * (pitch + chase.lift))
        // Preserve the projected ball position when walls force a much shorter boom.
        const tilt =
          Math.atan2(start.y - ball.y, distance(start, ball)) - 0.229 + chase.centre + 0.146 * fall
        look = offset(start, yaw, 2, 0, -2 * Math.tan(tilt))
        if (vertical && area && zoom === 1 && !frame.pitch && !frame.offsetY) {
          // Fitting the furthest direction (looking straight at the cup) keeps
          // the field of view independent of horizontal aiming. Preserve ball Y.
          const scale = 0.5 / Math.tan((fov * DEG) / 2)
          const ballY = 0.5 - shiftY + Math.tan(0.229) * scale
          const elevation = Math.atan2(start.y - c.cup.y, distance(start, ball) + distance(ball, c.cup))
          const gap = Math.tan(0.229) + Math.tan(tilt - elevation)
          if (gap > 0 && ballY - gap * scale < area.header / h) {
            const fitted = clamp((ballY - area.header / h) / gap, 0.42, scale)
            shiftY = 0.5 + Math.tan(0.229) * fitted - ballY
            fov = (2 * Math.atan(0.5 / fitted)) / DEG
          }
        }
        if (frame.fly) {
          const a = clamp(frame.fly * 1.14, 0, 1)
          const u = a * a * (3 - 2 * a)
          const mid = midPoint(c)
          const heading = -18 + frame.fly * 36
          const length = fitCourse(c, mid, heading, 0.94, fov, aspect, 0.75, 0.66)
          const high = offset(mid, heading, -length * Math.cos(0.94), 0, length * Math.sin(0.94))
          start = v3(start).lerp(v3(high), u)
          look = v3(look).lerp(v3(mid), u)
        }
        break
      }
      case 'overview': {
        const mid = frame.focus
        const a = clamp(0.87 + frame.pitch, 0.19, 1.52)
        const dist = clamp(
          fitCourse(c, mid, yaw, a, fov, aspect, area?.safeX ?? 0.78, area?.safeY ?? 0.72) / zoom,
          2,
          MAX_CAMERA_RANGE,
        )
        shiftX = area?.shiftX ?? 0
        shiftY = area?.shiftY ?? 0
        start = offset(mid, yaw, -dist * Math.cos(a), 0, dist * Math.sin(a))
        look = mid
        break
      }
      case 'top':
      case 'edit':
      case 'inspect': {
        const a = studioAngle(mode === 'inspect', frame.pitch)
        const d = clamp(
          frame.range ??
            fitCourse(c, ball, yaw, a, fov, aspect, area?.safeX ?? 0.76, area?.safeY ?? 0.72) / zoom,
          1.5,
          MAX_CAMERA_RANGE,
        )
        shiftX = frame.offsetX ?? area?.shiftX ?? 0
        shiftY = frame.offsetY ?? area?.shiftY ?? 0
        start = offset(ball, yaw, -d * Math.cos(a), 0, d * Math.sin(a))
        look = ball
        break
      }
      case 'cup': {
        const d = clamp(distance(ball, c.cup), 0.1, 25)
        // Look back over the lip along the incoming line. Keep the two rays centred.
        if (this.previous !== 'cup' || d > 2.12) this.arrival = d > 0.38 ? direction(ball, c.cup) : yaw
        const cameraYaw = this.arrival
        start = offset(c.cup, cameraYaw, 1.23 + d * 0.091, 0.79 + d * 0.083, 0.58 + d * 0.089)
        const eye = v3(start)
        const bisector = v3(ball).sub(eye).normalize().add(v3(c.cup).sub(eye).normalize())
        look = eye.add(bisector)
        fov = vertical ? 68 : 55
        shiftY = frame.offsetY ?? 0
        break
      }
    }
    const raw = mode === 'edit' || mode === 'inspect'
    const k =
      frame.reduced ||
      this.snap ||
      raw ||
      (mode === 'cup' && this.previous !== 'cup') ||
      (mode === 'shot' && this.previous === 'cup')
        ? 1
        : 1 - Math.exp(-dt * (this.glide > 0 ? 5.8 : mode === 'shot' ? 11 : 8))
    this.desired.position.copy(v3(start))
    this.focus.copy(look)
    this.desired.lookAt(this.focus)
    if (chase.roll) this.desired.rotateZ(chase.roll)
    cam.position.lerp(this.desired.position, k)
    cam.quaternion.slerp(this.desired.quaternion, k)
    if ((mode === 'shot' && !frame.fly) || mode === 'cup') {
      const d = distance(ball, cam.position)
      if (d < 6.1 && d > 0.04) {
        const fall = ball.y < c.bounds.minY && mode === 'shot'
        const y = sightHeight(c, ball, cam.position, fall)
        if (y !== cam.position.y) {
          // Counter-rotate so the ball stays at the same screen height.
          cam.rotateX(Math.atan2(cam.position.y - ball.y, d) - Math.atan2(y - ball.y, d))
          cam.position.y = y
          // For a ball rolling off at almost zero speed, step closer
          // along that same unobstructed ray instead of zooming far out.
          if (fall && y > c.bounds.minY + 1.94) {
            const scale = (c.bounds.minY + 1.94 - ball.y) / (y - ball.y)
            cam.position.lerp(v3(ball), 1 - scale)
          }
        }
      }
    }
    cam.fov += (fov - cam.fov) * k
    cam.aspect = aspect
    cam.near = nearPlane(cam.position, ball, c.bounds.maxY)
    cam.far = Math.max(265, cam.position.distanceTo(this.focus) * 3)
    this.shifted.lerp(new T.Vector2(shiftX, shiftY), k)
    cam.setViewOffset(w, h, this.shifted.x * w, this.shifted.y * h, w, h)
    cam.updateMatrixWorld()
    if ((mode === 'shot' && !frame.fly && !frame.shotHeight) || mode === 'cup') {
      // Keep momentum in the chase camera, but bound the lag on hard banks.
      // The correction is a crop of the frustum, leaving the camera pose intact.
      const screen = v3(ball).project(cam)
      if (screen.z >= 1 || screen.z < 0 || cam.position.distanceTo(v3(ball)) < 0.32) {
        cam.position.copy(this.desired.position)
        cam.quaternion.copy(this.desired.quaternion)
        cam.near = nearPlane(cam.position, ball, c.bounds.maxY)
        cam.far = 265
        cam.updateProjectionMatrix()
        cam.updateMatrixWorld()
        screen.copy(v3(ball)).project(cam)
      }
      const dx = screen.x - clamp(screen.x, -0.62, 0.62)
      const dy = screen.y - clamp(screen.y, -0.64, 0.63)
      if (dx || dy)
        cam.setViewOffset(w, h, (this.shifted.x + dx * 0.5) * w, (this.shifted.y - dy * 0.5) * h, w, h)
    }
    this.previous = mode
    this.snap = false
    return this.focus
  }
  ground(x: number, y: number, width: number, height: number, level: number) {
    const p = new T.Vector3((2 * x) / width - 1, 1 - (2 * y) / height, 0.5).unproject(this.camera)
    const ray = new T.Ray(this.camera.position, p.sub(this.camera.position).normalize())
    return ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -level), new T.Vector3())
  }
}
