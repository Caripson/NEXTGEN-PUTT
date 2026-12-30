import { compile } from '../course/geometry'
import { defaults, part, type Point } from '../course/model'
import { simulate, startBall, type Ball } from '../simulation/physics'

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
    part('tee', 'start', 0),
    part('cup', 'cup', 0, -4),
  ],
})
export const position = (p: Point) => ({ x: 132 + 100 * p.x, y: 480 + 100 * p.z })
// Project two opposite ink dots into the overhead view. Keep the one
// facing the camera, including after a bank changes the axis of rotation.
function pose(ball: Ball) {
  const [x, y, z, w] = ball.q
  const up = 1 - 2 * (x * x + z * z)
  const side = Math.sign(up)
  return {
    ...position(ball),
    mark: { x: 2 * side * (x * y - z * w), y: 2 * side * (y * z + x * w), up },
  }
}
export function putt(yaw: number, power: number) {
  const start = startBall(lane)
  const frames = [pose(start)]
  let overrun = false
  const result = simulate(lane, start, { yaw, power: power / 100, tick: 0 }, 1, ({ ball }) => {
    frames.push(pose(ball))
    if (ball.z < lane.cup.z - 0.45) overrun = true
  })
  let message: 'ace' | 'tooSoft' | 'hard' | 'wide'
  if (result.outcome === 'sunk') message = 'ace'
  else if (overrun) message = 'hard'
  else if (result.ball.z > lane.cup.z + 0.36) message = 'tooSoft'
  else message = 'wide'
  return { frames, message }
}
