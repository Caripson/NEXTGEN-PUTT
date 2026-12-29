import { Navigation, clear } from '../ai/navigation'
import { R, type Course } from '../course/geometry'
import { direction, distance, point, type Point } from '../course/model'

const maps = new WeakMap<Course, Navigation>()

/** Initial orientation only. Preserve the course designer's tee view and
 * the direct line on an open green. If that ray goes through a wall, down
 * into a moat or across decks, face the next visible stretch of track.
 * No shot search, bank, power or moving obstacle timing is computed here. */
export function stance(c: Course, ball: Point) {
  const from = point(ball.x, ball.y - R, ball.z)
  if (distance(from, c.tee) < 0.015 && Math.abs(from.y - c.tee.y) < 0.06) return c.tee.yaw
  if ((distance(from, c.cup) > 0.17 || Math.abs(c.cup.y - from.y) < 0.15) && clear(c, from, c.cup))
    return direction(from, c.cup)
  let map = maps.get(c)
  if (!map) {
    map = new Navigation(c)
    maps.set(c, map)
  }
  const route = map.route(from)
  // Re-check the sight line to the last few metres, especially from
  // against the outer rail of a hairpin. A ramp can end at an open edge.
  let target: Point | undefined
  for (const p of route) {
    const d = distance(from, p)
    if (d < 0.58) continue
    if (d > 5.6) break
    if (clear(c, from, p)) target = p
    else if (target) break
  }
  return direction(from, target ?? route.find((p) => distance(from, p) > 0.85) ?? c.cup)
}
