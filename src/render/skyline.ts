import { WATER } from '../course/geometry'
import { seeded } from '../course/model'
import { place, tint, type Art } from './art'
import { perimeter } from './coast'
import type { Bounds } from './landscape'

/** Lower buildings at the far edge of the bay break up the horizon
 * between the foreground towers. Use the same glass and beacon batches. */
export function farShore(
  bounds: Bounds,
  glass: Art,
  lights: Art,
  fine: boolean,
  city: 'tokyo' | 'singapore',
) {
  const tokyo = city === 'tokyo'
  const rnd = seeded(tokyo ? 681 : 1127)
  const count = fine ? 146 : 86
  for (let i = 0; i < count; i++) {
    const u = (i + 0.28 * rnd()) / count
    const p = perimeter(bounds, u, (tokyo ? 69 : 55) + 18 * rnd())
    p.y = WATER - 0.29
    const cluster = (1 + Math.cos(61 * u + 2.45 * Math.sin(22 * u))) * 0.5
    const width = (fine ? 5.3 : 7.6) + 3.8 * rnd()
    const h = 2.7 + 4.7 * rnd() + (tokyo ? 14 : 9) * cluster * rnd()
    const colour = tint(tokyo ? '#282039' : '#231e4b', 0.55 + rnd() * 0.7)
    glass.put('box', place(p, 0, h * 0.5), width, h, width, colour)
    if (i % 3) continue
    const rise = 0.68 + rnd() * 1.7
    const crown = place(p, width * 0.08, h + rise)
    glass.put('box', place(crown, 0, -rise * 0.5), width * 0.67, rise, width * 0.71, colour)
    lights.put('box', place(crown, 0, 0.08), 0.17, 0.19, 0.17, i % 2 ? '#f18153' : '#ff425d')
  }
}
