import { R, cellAt, floorAt, nearestOnWall, planeY, type Course } from '../course/geometry'
import { DEG, point, type Point } from '../course/model'

export type Assist = 'off' | 'line' | 'bank'
/** A short geometric read of the surface, deliberately independent of power. */
export function guideline(c: Course, from: Point, yaw: number, assist: Assist) {
  const marks: Point[] = []
  if (assist === 'off') return { marks, bounce: -1 }
  let x = from.x,
    z = from.z,
    y = from.y - R
  let vx = Math.sin(yaw * DEG),
    vz = -Math.cos(yaw * DEG)
  let bounce = -1,
    end = assist === 'bank' ? 210 : 82
  const stride = 0.026
  for (let i = 0; i < end; i++) {
    x += vx * stride
    z += vz * stride
    const floor = floorAt(c, x, z, y + 0.06)
    if (!floor) break
    y = planeY(floor, x, z)
    const cell = cellAt(c, x, z)
    if (!cell) break
    if (Math.hypot(x - c.cup.x, z - c.cup.z) < 0.21 && Math.abs(y - c.cup.y) < 0.05) break
    for (const wall of cell.walls) {
      const n = nearestOnWall(wall, x, z)
      if (y > n.y + wall.height || y + 0.11 < n.y) continue
      const d = Math.hypot(x - n.x, z - n.z)
      if (d < wall.radius + R) {
        if (assist !== 'bank' || bounce >= 0 || d < 1e-8) return { marks, bounce }
        const nx = (x - n.x) / d,
          nz = (z - n.z) / d
        const dot = nx * vx + nz * vz
        if (dot >= 0) continue
        vx -= 2 * dot * nx
        vz -= 2 * dot * nz
        x = n.x + nx * (wall.radius + R + 0.001)
        z = n.z + nz * (wall.radius + R + 0.001)
        bounce = marks.length
        end = i + 47
      }
    }
    if (i > 2 && i % 4 === 0) marks.push(point(x, y + 0.021, z))
  }
  return { marks, bounce }
}
