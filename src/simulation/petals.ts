import {
  cellAt,
  contains,
  floorAt,
  nearestOnWall,
  patchAt,
  planeY,
  R,
  visitCells,
  type Cell,
  type Course,
  type Face,
} from '../course/geometry'
import { distance, point, seeded, type Conditions, type Point } from '../course/model'
import { inSweep } from '../course/sweep'
import { localWeather } from '../course/weather'
import { HZ } from './world'

export function physicalPetals(env: Conditions) {
  return !!env.petalDrag && localWeather(env).name === 'petals'
}

interface Petal extends Point {
  period: number
  phase: number
  turn: number
  size: number
}

// The same clock as the moving obstacles, including on replay seeks.
// Negative seconds count down to touchdown. Positive seconds time lift-off.
export const fallTime = 4
export const liftTime = 0.8
export function petalFlight(p: Petal, tick: number) {
  const age = (tick + p.phase) % p.period
  if (age < fallTime * HZ) return age / HZ - fallTime
  return Math.max(0, (age - (p.period - liftTime * HZ)) / HZ)
}

const reach = 0.034
const fields = new WeakMap<Course, { petals: Petal[]; cells: Map<Cell, Petal[]> }>()
const area = ({ a, b, c }: Face) => Math.abs((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)) / 2

function openFelt(c: Course, x: number, y: number, z: number) {
  const f = floorAt(c, x, z)
  if (!f || f.surface !== 'felt' || f.dx || f.dz || f.a.y !== y || patchAt(c, x, y, z)) return false
  const cell = cellAt(c, x, z)!
  if (cell.faces.some((g) => g.roof && contains(g, x, z) && planeY(g, x, z) > y)) return false
  return !cell.walls.some((w) => distance(nearestOnWall(w, x, z), point(x, y, z)) < w.radius + reach)
}

/** Scatter over exposed triangles once per compiled course. Cap the work on
 * large Studio layouts and use the same spatial cells as the rolling ball. */
export function petalField(c: Course) {
  const existing = fields.get(c)
  if (existing) return existing
  const petals: Petal[] = []
  const cells = new Map<Cell, Petal[]>()
  const field = { petals, cells }
  fields.set(c, field)
  if (!physicalPetals(c.hole.conditions)) return field
  const faces = c.faces.filter((f) => !f.roof && f.surface === 'felt' && !f.dx && !f.dz)
  const density = Math.min(2.45, 224 / faces.reduce((sum, f) => sum + area(f), 0))
  const rand = seeded(9137)
  let samples = 0.5
  for (const f of faces) {
    samples += area(f) * density
    for (; samples >= 1; samples--) {
      const u = Math.sqrt(rand()),
        v = rand() * u
      const { a, b, c: d } = f
      const x = a.x + (u - v) * (b.x - a.x) + v * (d.x - a.x)
      const z = a.z + (u - v) * (b.z - a.z) + v * (d.z - a.z)
      const y = a.y
      const at = point(x, y, z)
      if (distance(at, c.tee) < 0.72 || distance(at, c.cup) < 0.48) continue
      if (!openFelt(c, x, y, z) || inSweep(c, point(x, y + R, z), reach)) continue
      if (
        !openFelt(c, x - reach, y, z) ||
        !openFelt(c, x + reach, y, z) ||
        !openFelt(c, x, y, z - reach) ||
        !openFelt(c, x, y, z + reach)
      )
        continue
      const period = Math.round(HZ * (23 + rand() * 18))
      const p = {
        ...at,
        period,
        phase: Math.floor(rand() * period),
        turn: rand() * 2 * Math.PI,
        size: 1 + rand() * 0.38,
      }
      petals.push(p)
      visitCells(c, point(x - reach, y, z - reach), point(x + reach, y, z + reach), (cell) => {
        const nearby = cells.get(cell)
        if (nearby) nearby.push(p)
        else cells.set(cell, [p])
      })
    }
  }
  return field
}

/** Rolling resistance in m/s². Overlapping petals cannot stack the drag. */
export function petalResistance(c: Course, ball: Point, tick: number) {
  const cell = cellAt(c, ball.x, ball.z)
  const nearby = cell && petalField(c).cells.get(cell)
  if (!nearby) return 0
  let load = 0
  for (const p of nearby) {
    if (Math.abs(ball.y - R - p.y) > 0.005) continue
    const r2 = (ball.x - p.x) ** 2 + (ball.z - p.z) ** 2
    if (r2 < reach * reach && petalFlight(p, tick) === 0)
      load = Math.max(load, 1 - r2 / (reach * reach))
  }
  return load * 0.25
}
