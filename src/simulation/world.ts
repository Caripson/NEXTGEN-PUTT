import { DEG, clamp, type Conditions } from '../course/model'

export const HZ = 120
export const DT = 1 / HZ

export function windAt(env: Conditions, seed: number, tick: number) {
  const t = tick * DT
  const p = (seed % 65521) * 0.02419
  const gust = 0.63 * Math.sin(t * 0.93 + p) + 0.37 * Math.sin(t * 2.83 + p * 1.72)
  const speed = env.wind * (1 + env.gust * gust)
  const bearing = env.bearing + env.gust * 16 * Math.sin(t * 0.76 + p * 2.14)
  return { x: speed * Math.sin(bearing * DEG), z: -speed * Math.cos(bearing * DEG), speed, bearing }
}
/** Daylight is an artistic sun elevation, from violet night (0) to full sun (1). */
export function daylightAt(env: Conditions, seconds: number) {
  if (!env.cycle) return env.daylight
  const t = clamp(seconds / 132, 0, 1)
  return env.daylight * (1 - 0.88 * t * t * (3 - 2 * t))
}
export function shotSeed(seed: number, holeIndex: number, stroke: number) {
  return (seed ^ Math.imul(holeIndex + 1, 0x236dd) ^ Math.imul(stroke + 1, 0x17179)) >>> 0
}
