import {
  cellAt,
  CUP,
  floorAt,
  nearestOnWall,
  patchAt,
  planeY,
  R,
  type Course,
} from '../course/geometry'
import { distance, offset, point } from '../course/model'
import { inSweep } from '../course/sweep'
import { atRest, startBall, type Ball } from '../simulation/physics'
import { underfoot } from '../course/contour'
import type { Round } from './match'

/** Older saves can have stationary balls inside a moving body. They have
 * no stroke samples left. Search outwards on the same deck until reaching
 * the closest clear spot, never crossing a wall, a gap or a water patch. */
export function recoverLie(course: Course, ball: Ball) {
  if (!inSweep(course, ball, 0.003)) return ball
  let best: Ball | undefined
  let limit = 8
  for (let yaw = 0; yaw < 360; yaw += 7.5) {
    let h = ball.y - R
    for (let d = 0.045; d < limit; d += 0.045) {
      const p = offset(ball, yaw, d)
      const floor = floorAt(course, p.x, p.z, h + 0.07)
      if (!floor) break
      const y = planeY(floor, p.x, p.z)
      if (Math.abs(y - h) > 0.07) break
      const finish = patchAt(course, p.x, y, p.z)
      if (finish?.kind === 'water') break
      const obstructed = cellAt(course, p.x, p.z)?.walls.some((w) => {
        const q = nearestOnWall(w, p.x, p.z)
        return q.y <= y + R * 2 && q.y + w.height >= y && distance(q, p) < R + w.radius
      })
      if (obstructed || (distance(p, course.cup) < CUP + R && Math.abs(y - course.cup.y) < 0.2)) break
      h = y
      const pos = point(p.x, h + R, p.z)
      if (inSweep(course, pos, R)) continue
      best = atRest(pos, ball.q)
      best.surface = underfoot(finish, floor.surface)
      best.shelter = floor.owner.shelter ?? 0
      limit = d
      break
    }
  }
  return best ?? startBall(course)
}

export function recoverWaitingBalls(round: Round, c: Course) {
  if (!c.movers.length) return false
  let repaired = false
  for (const [i, seat] of round.seats.entries()) {
    if (seat.done || !seat.strokes || (i === round.turn && round.pending)) continue
    const next = recoverLie(c, seat.ball)
    if (next !== seat.ball) {
      seat.ball = next
      repaired = true
    }
  }
  return repaired
}
