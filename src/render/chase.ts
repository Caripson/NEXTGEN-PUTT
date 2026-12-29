import { clamp, DEG, normalAngle } from '../course/model'
import type { Motion, Positions } from '../replay/flight'
import { HZ } from '../simulation/world'

function ramp(start: number, end: number, value: number) {
  const x = clamp((value - start) / (end - start), 0, 1)
  return x * x * (3 - 2 * x)
}

const quiet = { yaw: 0, back: 0, lift: 0, fov: 0, roll: 0, centre: 0 }
/** A camera operator follows the *observed* track, without ever asking for
 * the next simulation step. Heading and lens response share the 120 Hz
 * clock of the ball. A replay seek re-integrates just those coordinates.
 * The arm's separate collision and framing limits still run in Rig. */
export class Chase {
  private path?: Positions
  private last = 0
  private base = 0
  private angle = 0
  private rate = 0
  private speed = 0
  private climb = 0
  private tilt = 0
  private previousX = 0
  private previousZ = 0
  reset() {
    this.path = undefined
    this.last = 0
    this.base = this.angle = this.speed = this.rate = this.climb = this.tilt = 0
  }
  sample(motion?: Motion) {
    if (!motion) {
      if (this.path) this.reset()
      return quiet
    }
    const { track, cursor } = motion
    const { data, stride, length } = track
    const latest = Math.min(length, Math.max(0, Math.floor(cursor)))
    if (
      track !== this.path ||
      this.last > latest ||
      (this.last > 0 &&
        (data[this.last * stride] !== this.previousX ||
          data[this.last * stride + 2] !== this.previousZ))
    ) {
      this.reset()
      this.path = track
    }
    for (let i = this.last + 1; i <= latest; i++) {
      const n = i * stride,
        j = (i - 1) * stride
      const dx = data[n] - data[j],
        dy = data[n + 1] - data[j + 1],
        dz = data[n + 2] - data[j + 2]
      const velocity = Math.hypot(dx, dz) * HZ
      if (i === 1) {
        this.speed = velocity
        this.base = this.angle = Math.atan2(dx, -dz) / DEG
      }
      this.speed += 0.062 * (velocity - this.speed)
      this.climb += 0.081 * (clamp(dy * HZ, -5, 5) - this.climb)
      // Look along a short chord. A single contact cannot whip the camera
      // around, and the wrapped difference always takes a short turn.
      const first = Math.max(0, i - 15) * stride
      const x = data[n] - data[first],
        z = data[n + 2] - data[first + 2]
      const bearing = Math.atan2(x, -z) / DEG
      let error = normalAngle(bearing - this.angle)
      if (Math.abs(error) > 162 && Math.abs(this.rate) > 6)
        error = Math.sign(this.rate) * Math.abs(error)
      const steering = ramp(0.23, 1.93, this.speed) * ramp(0.175, 0.46, i / HZ)
      const target = clamp(error * 5.45, -107, 107) * steering
      this.rate += 0.081 * (target - this.rate)
      this.angle += this.rate / HZ
      // A hint of bank on sustained bends, well below two degrees.
      this.tilt += 0.05 * (this.rate - this.tilt)
    }
    this.last = latest
    this.previousX = data[latest * stride]
    this.previousZ = data[latest * stride + 2]
    const age = Math.max(0, cursor) / HZ
    if (age <= 0.175 || latest === 0) return quiet
    const rise = ramp(0.175, 0.77, age)
    const speed = ramp(0.49, 9.2, this.speed)
    const ease = rise * (1 - ramp(0, 0.75, (cursor - length) / HZ))
    const momentum = ease * speed
    const jump = ramp(0.58, 3.8, Math.abs(this.climb))
    return {
      yaw: normalAngle(this.angle - this.base),
      back: 0.72 * momentum,
      lift: 0.063 * momentum + ease * jump * (this.climb < 0 ? 0.126 : 0.043),
      fov: 3.85 * momentum,
      roll: -0.0136 * this.tilt * DEG * momentum,
      centre: 0.079 * momentum,
    }
  }
}
