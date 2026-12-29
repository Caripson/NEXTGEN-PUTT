import { readFileSync } from 'node:fs'
import { readCourse } from '../src/course/format'
import { compile } from '../src/course/geometry'
import { defaults, part, type Part, type OriginalId } from '../src/course/model'
export function original(id: OriginalId) {
  return readCourse(readFileSync('public/holes/' + id + '.ngputt.json', 'utf8')).holes[0]
}
export const lane = (patch: Partial<Part> = {}, extra: Part[] = []) =>
  compile({
    id: 'lab',
    name: 'Lab',
    par: 2,
    revision: 1,
    conditions: { ...defaults(), wind: 0 },
    parts: [
      part('tee', 'start'),
      { ...part('straight', 'mat', 0, 1), length: 35, width: 4, ...patch },
      part('cup', 'cup', 0, -25),
      ...extra,
    ],
  })

/** Two capped lanes with a tee and a cup. The builder fills the open space. */
export function gap(x = 3, z = -7, y = 0.76, yaw = 0, width = 2.4) {
  const a = { ...part('straight', 'a', 0, 4), width: 2, length: 4, walls: 15 }
  const b = { ...part('straight', 'b', x, z, y, yaw), width, length: 4, walls: 15 }
  const cup = part(
    'cup',
    'goal',
    x + 2 * Math.sin((yaw * Math.PI) / 180),
    z - 2 * Math.cos((yaw * Math.PI) / 180),
    y,
  )
  return {
    id: 'gap',
    name: 'Two ends',
    par: 3,
    revision: 1,
    conditions: { ...defaults('tylosand'), wind: 0 },
    parts: [part('tee', 'start', 0, 2), a, b, cup],
  }
}
