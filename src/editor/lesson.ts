import { compile, trackSection, type Course } from '../course/geometry'
import { MAX_PARTS } from '../course/format'
import { distance, point, type Part } from '../course/model'
import { validate } from '../course/validate'
import { defaultsFor } from './palette'
import { planPath, pathDefaults } from './route'
import { Sculpt } from './sculpt'
import { withinBounds } from './selection'

/** Suggestions are ordinary stations, never a hidden starter course. The
 * author may put any station elsewhere or commit a straight after two. */
export const stations = [point(), point(0, 0, -8), point(6, 0, -11)]
export const lessonPath = { ...pathDefaults(true), width: 2.4, round: true, bank: true }
export const prompts = planPath(stations, lessonPath).pieces
export const obstacleChoices = ['gate', 'cave', 'pendulum', 'pyramidGate', 'shutters'] as const
export type Fixture = (typeof obstacleChoices)[number]

export function surround(course: Course) {
  if (course.hole.parts.length >= MAX_PARTS) return
  const pad = new Sculpt(course)
  pad.change({ kind: 'island' })
  if (!pad.coast()) pad.wrap()
  const island = pad.plan.part
  if (island && withinBounds(island)) return island
}

/** The first lesson allows arbitrary turns. Use an actual clear section,
 * not a hardcoded point in the example, and omit the extra obstacle on
 * courses that are too small or already full. */
export function roomForObstacle(c: Course) {
  if (c.hole.parts.length >= MAX_PARTS) return
  const flat = c.hole.parts.find(
    (p) =>
      p.kind === 'straight' && (p.length ?? 0) >= 3.2 && (p.width ?? 0) >= 2.35 && !p.rise && !p.bank,
  )
  if (!flat) return
  const { center } = trackSection(flat, 0.5)
  if (!withinBounds(center) || Math.min(distance(center, c.tee), distance(center, c.cup)) < 1.65) return
  return { ...center, yaw: flat.yaw }
}
export function tryObstacle(c: Course, kind: Fixture) {
  const pos = roomForObstacle(c)
  if (!pos) return
  let id = 'lesson'
  while (c.hole.parts.some((p) => p.id === id)) id += '1'
  const part: Part = { ...defaultsFor(kind), ...pos, id }
  if (kind === 'gate') part.width = 2.14
  const hole = { ...c.hole, parts: [...c.hole.parts, part] }
  const preview = compile(hole)
  if (validate(hole, preview).some((i) => i.fatal)) return
  return { part, preview }
}
