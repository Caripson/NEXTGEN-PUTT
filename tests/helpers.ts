import { readFileSync } from 'node:fs'
import { readCourse } from '../src/course/format'
import { compile } from '../src/course/geometry'
import { defaults, part, type Part, type TourPlace } from '../src/course/model'
export function original(id: TourPlace) {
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
