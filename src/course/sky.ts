import { DEG, clamp, skies, type Panorama, type Place, type Conditions } from './model'

export function skyFor(place: Place, panorama?: Panorama): Panorama {
  if (panorama) return panorama
  if (['krabi', 'vik', 'lofoten', 'bagan', 'kyoto'].includes(place)) return 'rays'
  if (['giza', 'wadi', 'singapore', 'tokyo', 'waitomo'].includes(place)) return 'glow'
  return 'cumulus'
}

/** One horizontal basis for the disc, shadow camera, water reflection
 * and the compass in Studio. Keep the original framing unless an author
 * sets an absolute bearing (which is independent of aspect ratio). */
export function daylightRig(c: Conditions, offset: number, aspect: number, day: number) {
  const framed = c.place === 'krabi' ? offset * clamp(aspect * 0.69, 0.28, 1) : offset
  const heading = c.sky?.azimuth === undefined ? Math.atan(framed) : c.sky.azimuth * DEG
  const night = 1 - clamp((day - 0.17) / 0.33, 0, 1)
  const style = c.sky?.mode ?? 'local'
  const mode = style === 'local' && (c.place === 'vik' || c.place === 'lofoten') ? 'polar' : style
  const moons = mode === 'local' ? 0 : night * night * (3 - 2 * night)
  const noon =
    skyFor(c.place, c.sky?.panorama) === 'cumulus' ? 0.55 * clamp((day - 0.57) / 0.42, 0, 1) ** 2 : 0
  // Keep the low garden sun in the small opening under the torii. An
  // explicit sky still uses the full altitude range of the Studio clock.
  const elevation = c.place === 'kyoto' && !c.sky ? 0.346 : 0.42
  const pitch = (day * day * elevation - 0.039) / Math.hypot(1, framed) + noon
  const height = pitch * (1 - moons) + (0.113 + 0.074 * day) * moons
  const phase = c.sky?.phase ?? 0.5
  return {
    yaw: heading / DEG,
    x: Math.sin(heading),
    z: -Math.cos(heading),
    y: height,
    index: skies.indexOf(mode),
    phase,
    moons,
    illumination: 0.5 * (1 - Math.cos(2 * Math.PI * phase)),
  }
}
