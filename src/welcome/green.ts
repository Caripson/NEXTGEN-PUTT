import { compile } from '../course/geometry'
import { defaults, part, point, type Point } from '../course/model'
import { simulate, startBall } from '../simulation/physics'

// Isolated from match storage and turns. This is the same command path
// and 120 Hz physics module as the 3D game, drawn on a small SVG green.
export const lane = compile({
  id: 'welcome',
  name: 'Practice green',
  revision: 1,
  par: 1,
  conditions: { ...defaults('tylosand'), wind: 0, border: 'brass' },
  parts: [
    { ...part('straight', 'mat', 0, 0.6), width: 2.08, length: 5.2, walls: 15 },
    part('tee', 'start', -0.14),
    part('cup', 'cup', 0.14, -4),
  ],
})
export const position = (p: Point) => ({ x: 80 - 100 * p.z, y: 132 + 100 * p.x })
export function putt(yaw: number, power: number) {
  const frames: Point[] = [lane.tee]
  const result = simulate(
    lane,
    startBall(lane),
    { yaw, power: power / 100, tick: 0 },
    1,
    ({ ball: b }) => frames.push(point(b.x, b.y, b.z)),
  )
  let message: 'ace' | 'tooSoft' | 'hard' | 'wide'
  if (result.outcome === 'sunk') message = 'ace'
  else if (frames.some((p) => p.z < lane.cup.z - 0.45)) message = 'hard'
  else if (result.ball.z > lane.cup.z + 0.36) message = 'tooSoft'
  else message = 'wide'
  return { frames: frames.map(position), message }
}
