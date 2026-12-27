/** Deterministic Studio workload. Leave the playing surfaces and hazards
 * of the exported hole intact while filling the rest of the part budget. */
import { readFileSync } from 'node:fs'
import { MAX_PARTS, readCourse, writeCourse } from '../src/course/format'
import { seeded, type Decoration } from '../src/course/model'
import { defaultsFor } from '../src/editor/palette'
import { playable } from '../src/course/validate'

export function atCapacity() {
  const data = readCourse(readFileSync('docs/examples/faraos-vik.ngputt.json', 'utf8'))
  const [hole] = data.holes
  hole.name = data.name = 'Palm cove'
  hole.id = 'capacity'
  const rnd = seeded(7007)
  const add = (name: Decoration, x: number, z: number, y: number, height: number) => {
    if (hole.parts.length >= MAX_PARTS) return
    hole.parts.push({
      ...defaultsFor(name),
      x,
      y,
      z,
      id: 'bench' + hole.parts.length,
      height,
      yaw: Math.round(rnd() * 360),
      mount: name === 'palm' ? 'sand' : 'none',
    })
  }
  for (const [ring, n] of [12, 18, 24, 30].entries()) {
    for (let i = 0; i < n && hole.parts.length < MAX_PARTS; i++) {
      const a = 2 * Math.PI * (i / n + ring * 0.073)
      const r = 12.4 + ring * 4.05 + rnd() * 0.76
      const x = 2.8 + Math.cos(a) * r,
        z = -4 + Math.sin(a) * r
      const y = -0.16 - rnd() * 0.27
      add('palm', x, z, y, 3.8 + rnd() * 1.8)
      add('rock', x - 0.58, z + 0.07, y, 0.58 + rnd() * 0.54)
      add('fern', x - 0.3, z + 0.59, y, 0.74)
      if (i % 3) add('flowers', x + 0.55, z - 0.35, y, 0.6)
      else add('lantern', x + 0.6, z - 0.24, y, 0.82)
    }
  }
  if (!playable(hole) || hole.parts.length !== MAX_PARTS) throw Error('Invalid Studio benchmark')
  return writeCourse(data)
}
