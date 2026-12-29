import { R, type Course } from '../course/geometry'
import { clamp, distance, normalAngle, type Hole, type Point } from '../course/model'
import { nextLie, position, simulate, type Outcome, type Shot } from '../simulation/physics'
import { HZ, shotSeed } from '../simulation/world'
import type { StudyQuery } from './study'

export const side = 9
export const cells = side * side
export const planes = {
  direction: ['yaw', 'power'],
  timing: ['tick', 'power'],
  steering: ['tick', 'yaw'],
} as const
export const intervals = {
  wide: { power: 0.05, yaw: 1.5, tick: 30 },
  regular: { power: 0.02, yaw: 0.5, tick: 12 },
  fine: { power: 0.005, yaw: 0.1, tick: 3 },
}
export type Scale = keyof typeof intervals
export type Plane = keyof typeof planes
export interface Grid {
  horizontal: keyof Shot
  vertical: keyof Shot
  plane: Plane
  scale: Scale
  anchor: number
  commands: Shot[]
}
export interface Cell {
  end: Point
  outcome: Exclude<Outcome, 'moving'>
  remaining: number
  banks: number
}
export interface Area {
  centre: Point
  radius: number
}
export interface Batch extends StudyQuery {
  commands: Shot[]
}
export interface GridJob extends Batch {
  hole: Hole
}
export interface Progress {
  row: number
  values?: Cell[]
}

/** Include the source shot exactly once. Near zero delay or full power,
 * shift the grid instead of generating repeated columns or rows. */
export function grid(shot: Shot, plane: Plane, scale: Scale): Grid {
  const [horizontal, vertical] = planes[plane]
  const steps = intervals[scale]
  function axis(key: keyof Shot) {
    const start = shot[key],
      step = steps[key]
    const before =
      key === 'yaw' ? Infinity : Math.floor(1e-10 + (start - (key === 'power' ? 0.01 : 0)) / step)
    const after =
      key === 'yaw' ? Infinity : Math.floor(1e-10 + ((key === 'power' ? 1 : 30 * HZ) - start) / step)
    const zero = clamp(4, 8 - after, before)
    const value = (n: number) => {
      if (n === zero) return start
      const next = start + (n - zero) * step
      if (key === 'yaw') return Math.abs(next) > 180 ? normalAngle(next) : next
      return key === 'tick' ? clamp(next, 0, 30 * HZ) : clamp(next, 0.01, 1)
    }
    return { zero, value }
  }
  const x = axis(horizontal),
    y = axis(vertical)
  const commands: Shot[] = []
  for (let row = 8; row >= 0; row--)
    for (let col = 0; col < side; col++)
      commands.push({ ...shot, [horizontal]: x.value(col), [vertical]: y.value(row) })
  return { horizontal, vertical, plane, scale, commands, anchor: (8 - y.zero) * side + x.zero }
}

/** Same launch command and per-stroke weather as the one-seat playtest.
 * Only terminal positions are stored. Selecting a cell records its full
 * trajectory through the normal shot lab. */
export function probe(c: Course, { lie, seed }: StudyQuery, shot: Shot): Cell {
  const s = simulate(c, lie.ball, shot, shotSeed(seed, 0, lie.strokes))
  if (s.outcome === 'moving') throw Error('Unfinished trial')
  return {
    outcome: s.outcome,
    end: position(nextLie(s)),
    remaining: distance(nextLie(s), c.cup),
    banks: s.events.filter((e) => e.kind === 'bank').length,
  }
}
export function category(cell: Cell, area?: Area) {
  if (cell.outcome === 'water' || cell.outcome === 'fault') return cell.outcome
  if (!area) return cell.outcome === 'sunk' ? 'hit' : cell.remaining <= 1 ? 'near' : 'safe'
  // Distinguish a bridge from a lower deck with the same plan coordinates.
  const dy = cell.end.y - (area.centre.y + R)
  const d = distance(cell.end, area.centre)
  const sameLevel = Math.abs(dy) <= 0.16 + Math.min(0.25, d * 0.27)
  if (sameLevel && d <= area.radius) return 'hit'
  if (sameLevel && d <= area.radius + 1) return 'near'
  return 'safe'
}
export type Band = ReturnType<typeof category>
export const colours: Record<Band, string> = {
  hit: '#6cf8c9',
  near: '#ffc166',
  safe: '#427794',
  water: '#ff7465',
  fault: '#dfabff',
}
export function tally(readings: Cell[], area?: Area) {
  const counts: Record<Band, number> = { hit: 0, near: 0, safe: 0, water: 0, fault: 0 }
  for (const cell of readings) counts[category(cell, area)]++
  return counts
}

/** Numeric fields and fixed tokens only. Course titles never reach spreadsheets. */
export function report({ commands, lie, seed }: Batch, readings: Cell[], area?: Area) {
  const rows = [
    'seed,stroke,from_x,from_y,from_z,yaw_deg,power,tick,delay_s,outcome,end_x,end_y,end_z,banks,to_cup_m,target_x,target_y,target_z,radius_m,band',
  ]
  for (const [i, c] of readings.entries()) {
    const s = commands[i],
      a = lie.ball,
      b = c.end,
      p = area?.centre
    rows.push(
      [
        seed,
        lie.strokes + 1,
        a.x,
        a.y,
        a.z,
        s.yaw,
        s.power,
        s.tick,
        s.tick / HZ,
        c.outcome,
        b.x,
        b.y,
        b.z,
        c.banks,
        c.remaining,
        p?.x,
        p?.y,
        p?.z,
        area?.radius,
        category(c, area),
      ].join(','),
    )
  }
  return rows.join('\r\n') + '\r\n'
}
