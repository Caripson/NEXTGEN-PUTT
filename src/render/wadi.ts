import * as T from 'three'
import { WATER } from '../course/geometry'
import { offset, point, seeded, type Point } from '../course/model'
import { Art, place, tint } from './art'
import { boulder, clump } from './props'
import type { Designer } from './types'

/** Layered stone spires with iron-rich ledges and an eroded talus skirt. */
export const wadi: Designer = (course, detail) => {
  const group = new T.Group(),
    rock = new Art(),
    floor = new Art(),
    rnd = seeded(1918)
  const { minX, maxX, minZ, maxZ } = course.bounds
  const veg = course.hole.conditions.vegetation
  function sandstone(p: Point, r: number, h: number, n: number) {
    const layers = n === 1 ? 4 : 8
    for (let i = 0; i < n; i++) {
      const foot = offset(p, i * 137, r * (i === 0 ? 0 : 0.67))
      const size = r * (i === 0 ? 1.31 : 0.56 + rnd() * 0.51)
      const height = h * (i === 0 ? 1 : 0.45 + 0.52 * rnd())
      const angle = rnd() * 0.75
      const step = height / layers
      for (let j = 0; j < layers; j++) {
        const w = size * (1.22 - (0.48 * j) / layers + rnd() * 0.11)
        const q = place(foot, 0.036 * j, (j + 0.46) * step)
        const col = tint(j % 3 === 0 ? '#ab452e' : '#c86136', 0.72 + 0.54 * rnd())
        rock.put('taper', q, w, step * 1.28, w * 0.87, col, angle)
        rock.put(
          'hex',
          place(q, 0, step * 0.45),
          w * 0.96,
          step * 0.119,
          w * 0.84,
          tint('#f9965c', 0.76 + rnd() * 0.29),
          angle,
        )
        if (j === layers - 1)
          rock.put(
            'stone',
            place(q, 0, step * 0.52),
            w * 0.92,
            step * 0.89,
            w * 0.87,
            tint('#e17c46', 0.8 + rnd() * 0.46),
            angle,
          )
      }
      rock.put('stone', foot, size * 1.63, height * 0.78, size * 1.72, '#b85532', angle)
    }
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const r = 3 + 3.45 * rnd(),
        x = s === 1 ? maxX + 1.78 * r + 1 : minX - 1.78 * r - 1
      sandstone(point(x, WATER, maxZ + 7 - i * 8), r, 5.6 + 10.38 * rnd(), detail === 'low' ? 3 : 7)
    }
    for (let i = 0; i < 57; i++) {
      const z = minZ - 4 + (maxZ - minZ + 12) * rnd()
      const x = s > 0 ? maxX + 1.28 + 3.26 * rnd() : minX - 1.18 - 3.54 * rnd()
      const base = point(x, WATER + 0.04, z)
      boulder(floor, base, 0.62 + 1.96 * rnd(), rnd, i % 2 ? '#b05435' : '#d8764a')
      if (i < 11 * veg) clump(floor, place(base, 0, 0.4), 0.84, rnd, '#b2a34d')
    }
  }
  for (let i = 0; i < 12; i++) {
    const q = point(i * 6.96 - 34, WATER, minZ - 21 - rnd() * 26)
    sandstone(q, 4.76 + rnd() * 5, 8 + rnd() * 8, i % 3 ? 1 : 4)
  }
  for (let i = 0; i < 9; i++) {
    const p = point(minX - 19 + i * 4.74, WATER, maxZ + 15 + 9 * rnd())
    sandstone(p, 6.36, 8.35 + rnd() * 7, 2)
  }
  for (const { sections } of course.strips) {
    const first = sections[0],
      last = sections.at(-1)!
    const w = first.right.x - first.left.x,
      l = first.center.z - last.center.z
    if (l > 0 && w > 0)
      floor.put(
        'box',
        point(first.center.x, first.center.y - 0.72, first.center.z - l / 2),
        w,
        0.99,
        l,
        '#bd6638',
      )
  }
  const n = detail === 'low' ? 32 : 78
  const parts = new T.BufferGeometry(),
    pts = new Float32Array(3 * n)
  const attr = new T.BufferAttribute(pts, 3)
  parts.setAttribute('position', attr)
  const motes = new T.Points(
    parts,
    new T.PointsMaterial({
      color: '#fff1b1',
      size: 0.062,
      transparent: true,
      opacity: 0.67,
      depthWrite: false,
    }),
  )
  motes.frustumCulled = false
  group.add(rock.build(false), floor.build(), motes)
  return {
    group,
    update(t) {
      const sec = t.reduced ? 0 : t.seconds
      const a = sec * course.hole.conditions.wind * 0.5
      for (let i = 0; i < n; i++) {
        const x = ((i * 8.435 + a) % 21) - 7
        attr.setXYZ(
          i,
          x,
          0.31 + ((i * 0.769) % 2.1) + Math.sin(i + sec) * 0.27,
          ((i * 2.35 + 40) % 18) - 16 + Math.sin(0.86 * sec + i) * 0.37 * t.wind.z,
        )
      }
      attr.needsUpdate = true
    },
  }
}
