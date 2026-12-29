/** A bank dislodges the weather resting on the lip. Use the same timestamp
 * and contact normal on every visit to the shot, including backwards seeks.
 * No collision event, sound or frame data is added to the recording. */
import { cellAt, nearestOnWall, R, type Course } from '../../course/geometry'
import { clamp, seeded, type Weather } from '../../course/model'
import type { Motion } from '../../replay/flight'
import { G, type PhysicsEvent } from '../../simulation/physics'
import { HZ, windAt } from '../../simulation/world'
import { covered } from './cover'
import type { Visit } from './contact'

const grains = 16
const banks = 3
const lifetime = 0.38
export const bankCapacity = grains * banks

function lip(course: Course, hit: PhysicsEvent) {
  const cell = cellAt(course, hit.x, hit.z)
  if (!cell) return
  // Other impacts also make a bank sound. Match an actual static
  // rail, including its thickness, slope, height and round end caps.
  for (const w of cell.walls) {
    if (w.trim !== hit.material) continue
    const base = nearestOnWall(w, hit.x, hit.z)
    const top = base.y + w.height
    if (hit.y + R < base.y - 0.001 || hit.y - R > top || top - hit.y > 0.22) continue
    const dx = hit.x - base.x,
      dz = hit.z - base.z
    const reach = R + w.radius
    const d = Math.hypot(dx, dz)
    if (Math.abs(d - reach) > 0.0002) continue
    const nx = dx / d,
      nz = dz / d
    const x = hit.x - nx * (R + 0.004),
      z = hit.z - nz * (R + 0.004)
    if (!covered(course, x, top, z)) return { x, y: top, z, nx, nz }
  }
}

export function shed(course: Course, motion: Motion, weather: Weather, emit: Visit) {
  const source = motion.contacts
  if (!source || (weather !== 'rain' && weather !== 'snow' && weather !== 'dust')) return
  const { events, seed } = source
  if (!events.length || events[0].kind !== 'hit') return
  const tick = events[0].tick + motion.cursor
  // A replay contains future contacts too. Find the last elapsed event.
  let lo = 0,
    hi = events.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (events[mid].tick <= tick) lo = mid + 1
    else hi = mid
  }
  let remaining = banks
  const ice = weather === 'snow'
  const dust = weather === 'dust'
  for (let i = lo - 1; i > 0 && remaining; i--) {
    const hit = events[i]
    const age = (tick - hit.tick) / HZ
    if (age >= lifetime) break
    if (hit.kind !== 'bank' || hit.energy < 0.96 || age <= 0) continue
    const ledge = lip(course, hit)
    if (!ledge) continue
    remaining--
    const { x, y, z, nx, nz } = ledge
    const gust = windAt(course.hole.conditions, seed, hit.tick)
    const random = seeded(seed ^ Math.imul(hit.tick + 1, 0x5d1621))
    const strength = clamp((hit.energy - 0.9) / 5.2, 0, 1)
    const amount = Math.round(3 + (grains - 3) * Math.sqrt(strength))
    const impact = 0.38 + 0.62 * strength
    for (let j = 0; j < amount; j++) {
      const t = age - 0.027 * random()
      const along = random() * 2 - 1,
        into = random(),
        size = random(),
        seedling = random()
      if (t <= 0) continue
      // Most snow falls back, with a few clusters tumbling onto the felt.
      // Dust hangs longer, expands in the air and moves with the gust.
      const cloud = dust && j % 3 === 0
      const up = impact * (cloud ? 0.44 + into * 0.58 : 0.42 + into * 1.12)
      const g = cloud ? 1.56 : G
      const lift = t * (up - 0.5 * g * t)
      if (lift < -0.128) continue
      const across = impact * along * (0.082 + (cloud ? 0.32 : 0.83) * t)
      const out = (0.19 + 0.92 * seedling) * impact * t
      const drift = t * t * (cloud ? 0.57 : ice ? 0.167 : 0.061)
      const fade = clamp(t * 85, 0, 1) * clamp((1 - age / lifetime) * 1.48, 0, 1)
      const radius = cloud ? 0.048 + t * (0.27 + size * 0.18) : (ice ? 0.0114 : 0.0066) * (0.43 + size)
      const alpha = (cloud ? 0.31 : 0.86) * fade * strength
      emit(
        cloud ? 'cloud' : dust ? 'sand' : ice ? 'snow' : 'bead',
        x + nx * out - nz * across + gust.x * drift,
        y + lift,
        z + nz * out + nx * across + gust.z * drift,
        up - g * t,
        radius,
        alpha,
        seedling,
      )
    }
  }
}
