import type { Point } from '../../course/model'
import type { Art } from '../art'

/** Painted cork and four rope loops held down by the pale straps. */
export function lifebuoy(art: Art, at: (x: number, y: number) => Point, r: number, rope = true) {
  const count = rope ? 32 : 16
  const ring = (i: number, distance = r) => {
    const theta = ((i + 0.5) * 2 * Math.PI) / count
    return at(Math.sin(theta) * distance, Math.cos(theta) * distance)
  }
  for (let i = 0; i < count; i++) {
    const knot = i % (count / 4) === 0
    const strap = i % (count / 4) < count * 0.081
    art.beam(ring(i), ring(i + 1), r * (strap ? 0.407 : 0.382), strap ? '#fff0d4' : '#f04619')
    if (!rope) continue
    const line = (j: number) => ring(j, r * (1.262 + 0.086 * Math.sin((Math.PI * (j % 8)) / 8)))
    art.beam(line(i), line(i + 1), r * 0.056, '#ebd4af')
    if (knot) art.beam(ring(i), line(i), r * 0.097, '#fff0d4')
  }
}
