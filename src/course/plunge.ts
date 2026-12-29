/** The visible lip, falling sheet, spray and erosion in the foundation
 * share these dimensions. The pool only cuts generated scenery. */
import { floorAt, planeY, WATER, type Course } from './geometry'
import { soilAt } from './landform'
import { clamp, DEG, mix, offset, type Part } from './model'

export const lip = 0.943
export const runout = 0.463
export function plunge(p: Part, c?: Course) {
  const h = p.height ?? 2
  const center = offset(p, p.yaw, -runout * h)
  const floor = c && floorAt(c, center.x, center.z, p.y + 0.13)
  const island = c && soilAt(c, center.x, center.z)
  const base = floor ? planeY(floor, center.x, center.z) : island
  // A placed garden cascade can empty into its own shallow rock basin.
  // An open drop above the sea reaches the actual water surface.
  const sea =
    !!c &&
    c.hole.conditions.place !== 'wadi' &&
    base === undefined &&
    p.mount !== 'plinth' &&
    p.mount !== 'pier'
  const level = sea ? WATER : Math.min(p.y + 0.17 * h, base ?? p.y)
  center.y = level
  const drop = Math.max(0.12, p.y + lip * h - level)
  const duration = Math.sqrt((2 * drop) / 9.81)
  return { center, h, level, drop, duration, sea }
}

const cuts = new WeakMap<Course, ReturnType<typeof channels>>()
function channels(c: Course) {
  const cells = new Map<number, ((x: number, z: number, y: number) => number)[]>()
  for (const p of c.hole.parts) {
    if (p.kind !== 'decor' || p.decor !== 'waterfall') continue
    const { center, h, level, sea } = plunge(p, c)
    if (!sea) continue
    const ca = Math.cos(p.yaw * DEG),
      sa = Math.sin(p.yaw * DEG)
    const cut = (x: number, z: number, y: number) => {
      const dx = (x - center.x) / h,
        dz = (z - center.z) / h
      const u = (ca * dx + sa * dz) / 0.429
      const v = (-sa * dx + ca * dz) / 0.294
      const r = u * u + v * v
      if (r > 2.42) return y
      const t = clamp((r - 0.78) / 1.64, 0, 1)
      return Math.min(y, mix(level - Math.max(0.17, h * 0.113), y, t * t * (3 - 2 * t)))
    }
    for (let i = Math.floor((center.x - h * 0.69) / 4); i <= Math.floor((center.x + h * 0.69) / 4); i++)
      for (
        let j = Math.floor((center.z - h * 0.69) / 4);
        j <= Math.floor((center.z + h * 0.69) / 4);
        j++
      ) {
        const k = i + j * 65536
        if (!cells.has(k)) cells.set(k, [])
        cells.get(k)!.push(cut)
      }
  }
  return cells
}
export function cutPool(c: Course, x: number, z: number, y: number) {
  let cells = cuts.get(c)
  if (!cells) {
    cells = channels(c)
    cuts.set(c, cells)
  }
  const list = cells.get(Math.floor(x / 4) + Math.floor(z / 4) * 65536)
  if (list) for (const cut of list) y = cut(x, z, y)
  return y
}
