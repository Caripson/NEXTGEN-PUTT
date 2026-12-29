import { clamp } from '../course/model'

/** One pass across the zone takes about 135 ms. The golfer may wait for
 * another pass without changing power. Only the resulting yaw enters physics. */
export const swingPeriod = 2.2
export const centre = 0.19
export function swingAt(elapsed: number, power: number) {
  const phase = Math.cos((2 * Math.PI * elapsed) / swingPeriod)
  const miss = clamp((Math.abs(phase) - centre) / (1 - centre), 0, 1)
  const limit = 1.8 + 6.2 * clamp(power, 0, 1)
  return {
    phase,
    centred: !miss,
    degrees: miss ? Math.sign(phase) * limit * miss * (0.32 + 0.68 * miss) : 0,
  }
}
