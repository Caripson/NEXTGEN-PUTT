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

interface Steering {
  touch?: boolean
  sensitivity?: number
}

/** The first move chooses a power axis. The other axis steers the shot,
 * like pulling a sling. Measure both from the original contact each time.
 * This keeps the power steady on a sideways correction, even at full draw. */
export class BallPull {
  private axis?: Pixel
  private side = 0
  travel = 0
  reach: number
  constructor(
    readonly grip: Handle,
    readonly press: Pixel,
    private options: Steering = {},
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
  /** Fine corrections near the centre, faster turns further out. A change
   * in power alone never changes the angle. Allow a little thumb drift. */
  get angle() {
    if (!this.side) return 0
    const scale = clamp(550 / this.grip.width, 0.9, 1.4)
    const x = Math.abs(this.side) * scale * (this.options.sensitivity ?? 1)
    return (-Math.sign(this.side) * Math.atan(x * (0.0019 + x * 0.000021)) * 180) / Math.PI
  }
  /** Only the graphic is clipped at the safe area. Steering still works if
   * a sideways pull approaches a notch or the rim of the screen. */
  get delta(): Pixel {
    const { x, y } = this.direction
    const { insets, width, height, radius } = this.grip
    const pad = Math.max(10, radius) * 1.12 + 3
    const dx = x * this.travel,
      dy = y * this.travel
    if (!this.side) return { x: dx, y: dy }
    return {
      x: clamp(
        dx + y * this.side,
        Math.min(dx, (insets?.left ?? 0) + pad - this.grip.x),
        Math.max(dx, width - (insets?.right ?? 0) - pad - this.grip.x),
      ),
      y: clamp(
        dy - x * this.side,
        Math.min(dy, (insets?.top ?? 0) + pad - this.grip.y),
        Math.max(dy, height - (insets?.bottom ?? 0) - pad - this.grip.y),
      ),
    }
  }
  move(x: number, y: number) {
    const d = { x: x - this.press.x, y: y - this.press.y }
    const back = this.grip.back
    if (!this.axis && Math.hypot(d.x, d.y) > deadZone) {
      this.axis =
        back.y < 0.84 && dot(d, back) > Math.max(d.y, 0) && this.limit(back) >= 55 ? back : down
      this.reach = this.limit(this.axis)
    }
    const axis = this.direction
    const distance = dot(d, axis)
    const power = powerAt(distance, this.reach)
    this.travel = power < 0.01 ? 0 : Math.min(distance, this.reach)
    const across = d.x * axis.y - d.y * axis.x
    const slack = this.options.touch ? 7 : 3
    this.side = this.travel ? Math.sign(across) * Math.max(0, Math.abs(across) - slack) : 0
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
