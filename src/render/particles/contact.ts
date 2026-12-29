import { weatherFor } from '../../course/weather'
/** Surface fragments are sampled from the recorded trajectory rather than
 * the display frame. An exposed wet lane sheds beads, rough sheds clippings
 * and sand sheds grains. No events or visual state are written to the shot. */
import { underfoot } from '../../course/contour'
import { cellAt, contains, CUP, floorAt, patchAt, planeY, R, type Course } from '../../course/geometry'
import { clamp } from '../../course/model'
import type { Motion } from '../../replay/flight'
import { G } from '../../simulation/physics'
import { HZ } from '../../simulation/world'

export const contactTicks = Math.ceil(0.31 * HZ)
const perTick = 7
export const contactCapacity = contactTicks * perTick
const fract = (x: number) => x - Math.floor(x)
export type Fragment = 'sand' | 'rough' | 'bead'
type Visit = (
  kind: Fragment,
  x: number,
  y: number,
  z: number,
  velocity: number,
  size: number,
  alpha: number,
  seed: number,
) => void

/** Use the actual upper surface, including tunnel ceilings. A bottom deck
 * under a bridge remains dry even when the top deck is also playable. */
function covered(c: Course, x: number, y: number, z: number) {
  const cell = cellAt(c, x, z)
  return !!cell?.faces.some((f) => contains(f, x, z) && planeY(f, x, z) > y + 0.082)
}
export function displace(course: Course, motion: Motion, emit: Visit) {
  const {
    track: { data, stride, length },
    cursor,
  } = motion
  const rain = weatherFor(course.hole.conditions) === 'rain'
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
    const kind =
      material === 'sand' || material === 'rough'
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
    const energy = impulse * (water && !hard ? 0.52 : 1)
    if (energy < 0.11) continue
    const batch = hit > 0.16 ? perTick : rough ? 1 : water ? 2 : 3
    for (let n = 0; n < batch; n++) {
      const index = tick * perTick + n
      const u = fract(index * 0.754877666),
        v = fract(index * 0.569840296 + 0.25 * u)
      const w = fract(index * 0.21418958 + 0.381 * v)
      if (w > energy + 0.19) continue
      const side = u < 0.5 ? -1 : 1
      const e = 0.41 + 0.59 * energy
      const up = (0.36 + 0.87 * v + 0.27 * hit) * e * (water ? 1 : 0.86)
      const vy = up - G * age
      const h = age * (up - 0.5 * G * age)
      if (h <= 0) continue
      const across = side * (0.014 + age * (0.2 + 1.01 * Math.abs(u - 0.5) * 2) * e)
      const downrange = age * speed * (0.032 + 0.13 * w)
      // Close to a vertical impact there is no preferred left or right.
      const radial = speed < 0.5
      const angle = Math.PI * 2 * w
      const dx = radial ? Math.abs(across) * Math.sin(angle) : (downrange * vx - across * vz) / speed
      const dz = radial ? Math.abs(across) * Math.cos(angle) : (downrange * vz + across * vx) / speed
      const fade = clamp((1 - (age * G) / (2 * up)) * 2.4, 0, 1)
      const opacity = fade * energy * (water ? 0.72 : 0.9) * clamp(h * 235, 0, 1)
      const size = (rough ? 0.0083 : water ? 0.0049 : 0.0067) * (0.48 + 0.91 * w)
      emit(kind, x + dx, y + h + dx * f.dx + dz * f.dz, z + dz, vy, size, opacity, u)
    }
  }
}
