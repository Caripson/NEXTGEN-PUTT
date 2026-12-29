/** Test driver only. A keyboard player can select a strength and an angle
 * precisely, but cannot schedule Enter for a particular future simulation tick.
 * Prefer a lay-up over a perfect shot that depends on one exact release time.
 * This never changes the opponent, the browser clock, or the player's ball.
 */
import type { Navigation } from '../src/ai/navigation'
import { plan, shotPower } from '../src/ai/planner'
import { R } from '../src/course/geometry'
import { clamp, direction, distance, point } from '../src/course/model'
import { nextLie, simulate, type Ball } from '../src/simulation/physics'

export function suggest(nav: Navigation, ball: Ball, seed: number, start: number) {
  const request = { seed, ball, earliest: start + 139, level: 'Master' as const, person: 0 }
  const first = plan(nav, request).shot
  const from = point(ball.x, ball.y - R, ball.z)
  const remaining = nav.estimate(from)
  // Vary both the wind and the obstacle phase, allowing for half of one
  // Shift+arrow step of uncertainty at release. No course or weather fixtures.
  const delays = [277, 485, 776, 915, 1111, 1425, 1517, 1734, 1954, 2105, 2297, 2650]
  const seen = new Set<string>()
  let best = { yaw: first.yaw, power: first.power, score: Infinity }
  const tryKeys = (yaw: number, strength: number) => {
    const power = clamp(Math.round(strength * 1000), 10, 1000) / 1000
    const key = Math.round(yaw * 50) + '/' + power
    if (seen.has(key)) return
    seen.add(key)
    let sum = 0,
      worst = -Infinity
    for (const [i, dt] of delays.entries()) {
      const shot = { tick: start + dt, yaw: yaw + ((i % 3) - 1) * 0.023, power }
      const s = simulate(nav.course, ball, shot, seed)
      const lie = nextLie(s)
      const end = point(lie.x, lie.y - R, lie.z)
      const cost =
        s.outcome === 'sunk'
          ? -7
          : s.outcome === 'stopped'
            ? nav.estimate(end) + (distance(end, from) < 0.45 ? 2 : 0)
            : remaining + 34
      sum += cost
      worst = Math.max(worst, cost)
    }
    const score = sum / delays.length + 0.25 * worst
    if (score < best.score) best = { yaw, power, score }
  }
  tryKeys(first.yaw, first.power)
  if (best.score < -8.7) return best
  // Near the cup, optimise on the same strength grid as the user.
  if (remaining < 9) {
    for (const offset of [-0.38, -0.15, 0, 0.15, 0.38])
      for (const delta of [0, -0.006, 0.007]) tryKeys(first.yaw + offset, first.power + delta)
    if (best.score < -8.7) return best
  }
  const second = plan(nav, { ...request, earliest: start + 1394, person: 1 }).shot
  for (const s of [first, second]) {
    for (const delta of [0, -0.025, 0.018, -0.12]) tryKeys(s.yaw, s.power + delta)
    for (const delta of [-7, -2, -0.5, 0.5, 2, 7]) tryKeys(s.yaw + delta, s.power)
  }
  for (const target of nav.targets(from).slice(0, 4)) {
    const yaw = direction(from, target)
    const power = shotPower(distance(from, target), 1.04, target.y - from.y, 0.87)
    for (const p of [power, 0.7, 0.94]) tryKeys(yaw, p)
  }
  return best
}
