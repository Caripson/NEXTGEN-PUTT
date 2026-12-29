/** Preserve the chosen slider range and ease the bed back only while a score
 * is actually playing. An absent download or a silent music slider needs no ducking. */
import { clamp, type Weather } from '../course/model'

export function ambienceGain(ambient: number, music: number, focus: boolean) {
  const duck = clamp(music / 0.18, 0, 1)
  return ambient * (1 - duck * (focus ? 0.44 : 0.345))
}

/** A band-pass on white noise passes more energy as its centre frequency
 * rises. Match that bandwidth, then use a soft knee for the largest gusts. */
export function windLevel(speed: number, frequency: number, weather: Weather, wave: number) {
  const lift = weather === 'spray' ? 0.014 + 0.021 * wave : weather === 'dust' ? 0.008 * wave : 0
  const width = Math.sqrt(475 / Math.max(475, frequency))
  return (0.079 * (1 - Math.exp(-Math.max(0, speed) * 0.162)) + lift) * width
}
