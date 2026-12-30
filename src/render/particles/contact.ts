/** Surface fragments are sampled from the recorded trajectory rather than
 * the display frame. An exposed lane sheds rain beads or loose snow,
 * rough sheds clippings and sand sheds grains. Nothing is written to the shot. */
import { underfoot } from '../../course/contour'
import { CUP, floorAt, patchAt, planeY, R, type Course } from '../../course/geometry'
import { clamp } from '../../course/model'
import { weatherFor } from '../../course/weather'
import type { Motion } from '../../replay/flight'
import { G } from '../../simulation/physics'
import { HZ } from '../../simulation/world'
import { bankCapacity, shed } from './bank'
import { covered } from './cover'

export const contactTicks = Math.ceil(0.31 * HZ)
const perTick = 7
export const contactCapacity = contactTicks * perTick + bankCapacity
const fract = (x: number) => x - Math.floor(x)
export type Fragment = 'sand' | 'rough' | 'bead' | 'snow' | 'cloud'
export type Visit = (
  kind: Fragment,
  x: number,
  y: number,
  z: number,
  velocity: number,
  size: number,
  alpha: number,
  seed: number,
) => void

export function displace(course: Course, motion: Motion, emit: Visit) {
  const {
    track: { data, stride, length },
    cursor,
  } = motion
  const weather = weatherFor(course.hole.conditions)
  shed(course, motion, weather, emit)
  const rain = weather === 'rain'
  const first = Math.max(1, Math.floor(cursor) - contactTicks + 1)
  for (let tick = first; tick <= Math.min(length, cursor); tick++) {
    const i = tick * stride
    const age = (cursor - tick) / HZ
    const x = data[i],
      y = data[i + 1] - R,
      z = data[i + 2]
    const vx = (x - data[i - stride]) * HZ
    const vz = (z - data[i - stride + 2]) * HZ
    const speed = Math.hypot(vx, vz)
    const fall = (data[i - stride + 1] - data[i + 1]) * HZ
    if (
      (speed < 0.5 && fall < 0.51) ||
      (Math.abs(course.cup.y - y) < 0.09 &&
        (x - course.cup.x) ** 2 + (z - course.cup.z) ** 2 < CUP * CUP)
    )
      continue
    const f = floorAt(course, x, z, y + 0.005)
    if (!f || Math.abs(planeY(f, x, z) - y) > 0.0025) continue
    const patch = patchAt(course, x, y, z)
    if (patch?.kind === 'water') continue
    const material = underfoot(patch, f.surface)
    const snow = weather === 'snow' && !covered(course, x, y, z)
    const kind = snow
      ? 'snow'
      : material === 'sand' || material === 'rough'
        ? material
        : rain && !covered(course, x, y, z)
          ? 'bead'
          : undefined
    if (!kind) continue
    // A landing gives the sheet a distinct pulse. Rolling down a slope
    // gives none since velocity is measured relative to the contact plane.
    const descent = fall + vx * f.dx + vz * f.dz
    const hit = clamp((descent - 0.51) * 0.49, 0, 1)
    const water = kind === 'bead'
    const rough = kind === 'rough'
    const hard = material === 'stone' || material === 'wood'
    const impulse = clamp(Math.max(0, speed - (water ? 1.32 : 0.55)) * 0.15 + hit, 0, 1)
    // Loose powder moves even on a soft putt. Keep it close to the floor
    // and launch the grains at the shoulders of the rolling contact patch.
    const energy = snow ? Math.sqrt(impulse) : impulse * (water && !hard ? 0.52 : 1)
    if (energy < 0.11) continue
    const rim = snow ? (0.56 + 0.29 * hit) * R : 0.014
    const e = 0.41 + 0.59 * energy
    const spread = e * (snow ? 1 + 0.48 * hit : 1)
    const batch = hit > 0.16 ? perTick : rough ? 1 : water || snow ? 2 : 3
    for (let n = 0; n < batch; n++) {
      const index = tick * perTick + n
      const u = fract(index * 0.754877666),
        v = fract(index * 0.569840296 + 0.25 * u)
      const w = fract(index * 0.21418958 + 0.381 * v)
      if (w > energy + 0.19) continue
      const side = u < 0.5 ? -1 : 1
      const up = (0.36 + 0.87 * v + 0.27 * hit) * e * (water ? 1 : snow ? 0.71 : 0.86)
      const vy = up - G * age
      const h = age * (up - 0.5 * G * age)
      if (h <= 0) continue
      const across = side * (rim + age * (0.2 + 1.01 * Math.abs(u - 0.5) * 2) * spread)
      const downrange = age * speed * (0.032 + 0.13 * w)
      // Close to a vertical impact there is no preferred left or right.
      const radial = speed < 0.5
      const angle = Math.PI * 2 * (snow ? fract(index * 0.381966011) : w)
      const dx = radial ? Math.abs(across) * Math.sin(angle) : (downrange * vx - across * vz) / speed
      const dz = radial ? Math.abs(across) * Math.cos(angle) : (downrange * vz + across * vx) / speed
      const fade = clamp((1 - (age * G) / (2 * up)) * 2.4, 0, 1)
      const opacity = fade * energy * (water ? 0.72 : 0.9) * clamp(h * 235, 0, 1)
      const size = snow
        ? 0.005 + 0.0056 * v
        : (rough ? 0.0083 : water ? 0.0049 : 0.0067) * (0.48 + 0.91 * w)
      emit(kind, x + dx, y + h + dx * f.dx + dz * f.dz, z + dz, vy, size, opacity, u)
    }
  }
}
