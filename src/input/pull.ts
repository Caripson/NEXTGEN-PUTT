import { clamp } from '../course/model'

export interface Pixel {
  x: number
  y: number
}
export interface Handle extends Pixel {
  /** Radius of the projected ball in CSS pixels. */
  radius: number
  /** Projected opposite of the shot, for an overhead or rotated view. */
  back: Pixel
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

/** A drag only controls power. Lock its axis once the thumb leaves the
 * neutral area. Down always works, even when looking across the fairway. */
export class BallPull {
  private axis?: Pixel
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
  get delta(): Pixel {
    return { x: this.direction.x * this.travel, y: this.direction.y * this.travel }
  }
  move(x: number, y: number) {
    const d = { x: x - this.press.x, y: y - this.press.y }
    const back = this.grip.back
    if (!this.axis && Math.hypot(d.x, d.y) > deadZone) {
      this.axis =
        back.y < 0.84 && dot(d, back) > Math.max(d.y, 0) && this.limit(back) >= 55 ? back : down
      this.reach = this.limit(this.axis)
    }
    const distance = dot(d, this.direction)
    const power = powerAt(distance, this.reach)
    this.travel = power < 0.01 ? 0 : Math.min(distance, this.reach)
    return power
  }
}
