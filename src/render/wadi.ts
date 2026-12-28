import { caravan } from './caravan'
import { Relief } from './relief'
import { sceneryBounds } from './clearance'
import * as T from 'three'
import { WATER } from '../course/geometry'
import { DEG, offset, point, seeded, type Point } from '../course/model'
import { escarpment } from './escarpment'
import { redDesert, desertLife } from './desert'
import { Art, radialTexture } from './art'
import { boulder } from './props'
import type { Designer } from './types'

/** Layered stone spires with iron-rich ledges and an eroded talus skirt. */
export const wadi: Designer = (course, detail) => {
  const group = new T.Group(),
    rock = new Relief(detail),
    floor = new Art('sandstone'),
    rnd = seeded(1918)
  const { minX, maxX, minZ, maxZ } = sceneryBounds(course)
  const { land, y } = redDesert(course, detail)
  const cx = (minX + maxX) / 2
  let serial = 0
  function sandstone(p: Point, r: number, h: number, n: number) {
    // Mesh density must not move the adjacent cliffs or seal the skyline.
    const form = seeded(9018 + ++serial * 383)
    const far = n <= 3
    rock.peak('mesa', p, r * 0.862, h, form, 0, far)
    for (let i = 1; i < Math.min(n, detail === 'high' ? 5 : 3); i++) {
      const foot = offset(p, i * 137, r * (0.53 + 0.15 * form()))
      const size = r * (0.22 + 0.25 * form())
      rock.peak('mesa', foot, size, h * (0.42 + 0.42 * form()), form, 0, true)
    }
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const r = 3 + 3.45 * rnd()
      const x = s > 0 ? maxX + 1.78 * r + 1.18 : minX - 1.78 * r - 1.18
      const z = maxZ + 7 - i * 7.7
      if (z < minZ + 3.1 && s < 0) continue
      sandstone(point(x, WATER, z), r, 4.52 + 9.73 * rnd(), 7)
    }
    for (let i = 0; i < 37; i++) {
      const z = minZ - 4 + (maxZ - minZ + 12) * rnd()
      const x = s > 0 ? maxX + 2.01 + 3.26 * rnd() : minX - 1.94 - 3.54 * rnd()
      boulder(floor, point(x, y(x, z), z), 0.456 + 1.763 * rnd(), rnd, i % 2 ? '#b86239' : '#e79168')
    }
  }
  // Low northern saddle. Separate the distant ranges so there is a real
  // window of sky both through and above the eroded bridge.
  const gate = point(cx - 8.83, WATER, minZ - 16.5)
  rock.arch((x, v, z) => offset(gate, -11, z * 7.49, x * 7.31, v * 7.51), seeded(16191), '#de8656')
  for (const side of [-1, 1]) {
    const root = offset(gate, -11, 0, side * 10.15)
    for (let i = 0; i < 6; i++) {
      const q = offset(root, side * 69, rnd() * 6.46, rnd() * 5.4)
      sandstone(q, 2.24 + rnd() * 2.38, 3.8 + rnd() * (i < 2 ? 3.5 : 6.68), 3)
    }
  }
  for (let i = 0; i < 18; i++) {
    const x = cx + i * 6.96 - 60
    const h = Math.abs(x - cx + 15) < 19 ? 1.71 + 3.3 * rnd() : 6.87 + 9.25 * rnd()
    sandstone(point(x, WATER, minZ - 42 - rnd() * 14), 7.29 + rnd() * 5, h, i % 3 ? 1 : 3)
  }
  for (let i = 0; i < 9; i++) {
    const p = point(cx - 24 + i * 6.34, WATER, maxZ + 15 + 9 * rnd())
    sandstone(p, 6.36, 5.35 + rnd() * 7, 2)
  }
  group.add(land, escarpment(course, detail), ...desertLife(course, detail, y))
  const animals = caravan(cx - 1.6, minZ - 8.74, y, detail === 'high')
  group.add(animals.group)
  const n = detail === 'low' ? 32 : 78
  const parts = new T.BufferGeometry(),
    pts = new Float32Array(3 * n)
  const attr = new T.BufferAttribute(pts, 3)
  parts.setAttribute('position', attr)
  const motes = new T.Points(
    parts,
    new T.PointsMaterial({
      color: '#fff1b1',
      size: 0.072,
      map: radialTexture([
        [0, '#fff'],
        [0.24, '#ffffffcc'],
        [0.68, '#ffffff3d'],
        [1, '#ffffff00'],
      ]),
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
    }),
  )
  // Keep the drift reversible for replays. Use the steady field for displacement
  // plus a bounded offset from the same gust that drives the flag.
  const { wind, bearing } = course.hole.conditions
  const vx = wind * Math.sin(bearing * DEG),
    vz = -wind * Math.cos(bearing * DEG)
  const spanX = Math.max(21, maxX - minX + 6),
    spanZ = Math.max(18, maxZ - minZ + 6)
  const wrap = (u: number, span: number) => u - Math.floor(u / span) * span - span / 2
  motes.frustumCulled = false
  group.add(rock.build(true), floor.build(), motes)
  return {
    group,
    update(t) {
      const sec = t.reduced ? 0 : t.seconds
      animals.update(sec)
      const dx = sec * vx * 0.51 + (t.reduced ? 0 : (t.wind.x - vx) * 0.13)
      const dz = sec * vz * 0.51 + (t.reduced ? 0 : (t.wind.z - vz) * 0.13)
      for (let i = 0; i < n; i++) {
        attr.setXYZ(
          i,
          (minX + maxX) / 2 + wrap(i * 8.435 + dx, spanX),
          course.tee.y + 0.31 + ((i * 0.769) % 2.1) + Math.sin(i + sec) * 0.27,
          (minZ + maxZ) / 2 + wrap(i * 2.35 + 40 + dz, spanZ),
        )
      }
      attr.needsUpdate = true
    },
  }
}
