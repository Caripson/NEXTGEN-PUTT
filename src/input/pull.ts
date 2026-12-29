import { clamp, DEG, normalAngle } from '../course/model'

export interface Pixel {
  x: number
  y: number
}
export interface Handle extends Pixel {
  /** Radius of the projected ball in CSS pixels. */
  radius: number
  /** Projected opposite of the shot, for an overhead or rotated view. */
  back: Pixel
  /** Projected derivatives of a metre east and north on the local playing surface.
   * Their relative scale matters. Keep the basis frozen from pointer down to release. */
  basis?: { east: Pixel; north: Pixel; yaw: number; radial: boolean }
  width: number
  height: number
  insets?: { top: number; right: number; bottom: number; left: number }
}
export const deadZone = 9
export const exponent = 1.39
export const powerAt = (pixels: number, reach: number) =>
  clamp((pixels - deadZone) / Math.max(1, reach - deadZone), 0, 1) ** exponent

const down = { x: 0, y: 1 }
const dot = (a: Pixel, b: Pixel) => a.x * b.x + a.y * b.y
/** Leave space for the thumb and the phone's home gesture. Start from the
 * actual press, even if it is near the outer edge of the hit area. */
function room(origin: Pixel, handle: Handle, axis: Pixel) {
  const safe = handle.insets
  const side = axis.x > 0 ? safe?.right : safe?.left
  const end = axis.y > 0 ? safe?.bottom : safe?.top
  const radius = Math.max(10, handle.radius) * 1.12 + 3
  function edge(pos: number, n: number, size: number, inset = 0, rim = 12) {
    if (Math.abs(n) < 0.001) return Infinity
    const pad = Math.max(26, Math.min(42, size * 0.063), inset + rim)
    return ((n > 0 ? size - pos : pos) - pad) / Math.abs(n)
  }
  return Math.min(
    edge(origin.x, axis.x, handle.width, side),
    edge(origin.y, axis.y, handle.height, end),
    edge(handle.x, axis.x, handle.width, side, radius),
    edge(handle.y, axis.y, handle.height, end, radius),
  )
}

/**
 * The pointer, the displayed ball and the sight line belong to one straight line.
 * Backward travel controls strength in the shot camera. The two overhead views
 * let the player draw in any direction, so strength there is radial.
 * This is the inverse of the projected tangent frame, not an angle added to
 * the previous shot. No sensitivity curve or side dead band changes this line.
 */
export class BallPull {
  private axis?: Pixel
  private displacement: Pixel = { x: 0, y: 0 }
  private correction = 0
  travel = 0
  reach: number
  constructor(
    readonly grip: Handle,
    readonly press: Pixel,
  ) {
    this.reach = this.limit(down)
  }
  private limit(axis: Pixel) {
    return Math.max(
      39,
      Math.min(clamp(this.grip.height * 0.28, 132, 272), room(this.press, this.grip, axis)),
    )
  }
  get direction() {
    return this.axis ?? down
  }
  get angle() {
    return this.correction
  }
  get delta() {
    return this.displacement
  }

  private turn(d: Pixel): number {
    const basis = this.grip.basis
    if (basis) {
      // Solve (-dx,-dy) = east*sin(yaw) + north*cos(yaw), up to a
      // positive scale. The determinant sign also handles reversed slopes.
      const { east: e, north: n, yaw } = basis
      const det = e.x * n.y - e.y * n.x
      if (Math.abs(det) > 1e-8) {
        const east = (d.y * n.x - d.x * n.y) / det
        const north = (d.x * e.y - d.y * e.x) / det
        return normalAngle(Math.atan2(east, north) / DEG - yaw)
      }
    }
    const a = this.direction
    return Math.atan2(d.y * a.x - d.x * a.y, dot(d, a)) / DEG
  }
  move(x: number, y: number) {
    const d = { x: x - this.press.x, y: y - this.press.y }
    const length = Math.hypot(d.x, d.y)
    const unit = length ? { x: d.x / length, y: d.y / length } : down
    if (this.grip.basis?.radial) {
      this.axis = unit
      this.reach = this.limit(unit)
    } else if (!this.axis && length > deadZone) {
      const back = this.grip.back
      // The practice field is horizontal and can also be played by pulling down.
      this.axis =
        !this.grip.basis && back.y < 0.84 && dot(d, back) > Math.max(d.y, 0) && this.limit(back) >= 55
          ? back
          : down
      this.reach = this.limit(this.axis)
    }
    const distance = this.grip.basis?.radial ? length : dot(d, this.direction)
    const power = powerAt(distance, this.reach)
    if (power < 0.01) {
      this.travel = 0
      this.correction = 0
      this.displacement = { x: 0, y: 0 }
      return 0
    }
    this.travel = Math.min(distance, this.reach)
    this.correction = this.turn(d)
    // Keep the entire vector inside the safe area. Clipping x and y
    // independently would tilt a fully extended shot towards the centre.
    const k = Math.max(0, Math.min(this.travel / distance, room(this.press, this.grip, unit) / length))
    this.displacement = { x: d.x * k, y: d.y * k }
    return power
  }
}

/** The last two bands warn about harder putts. Size and fill convey
 * the charge as well, so colours are never the only indication. */
export const powerBands = [
  { to: 0.6, colour: '#50f4c2' },
  { to: 0.83, colour: '#ffce55' },
  { to: 1, colour: '#ff604b' },
] as const
export const strengthColour = (fraction: number) =>
  (powerBands.find((band) => fraction <= band.to) ?? powerBands[2]).colour
