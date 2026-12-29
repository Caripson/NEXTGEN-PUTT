import * as T from 'three'
import { offset, point, seeded, type Point } from '../course/model'
import { Art, place, tint } from './art'
import { landscapeGrid, perimeter, yacht } from './coast'
import { sceneryBounds } from './clearance'
import { Ensemble, coastline, lakePoint, tau } from './landscape'
import { gulls } from './gulls'
import { palm } from './botany'
import { Foliage } from './foliage'
import type { Designer } from './types'

/** One continuous granite dome with rain-cut gullies. The console of
 * the cable station is derived from the same analytic summit. */
function headland(base: Point, w: number, h: number, near: boolean, greenery: Art) {
  const seed = seeded(Math.floor(h * 101))
  const slope = (a: number, v: number) => {
    const vein =
      0.071 * Math.sin(a * 7 + v * 1.52) +
      0.029 * Math.sin(13 * a) +
      0.009 * Math.cos(41 * a + v * 4.77)
    const flare = 1.054 - 0.412 * Math.sin(v * 1.389) + 0.193 * Math.cos(3.21 * v)
    const spread = (0.61 + flare * 0.547) * Math.sqrt(1 - v ** 3.17) * (1 + vein)
    const p = offset(base, (360 * a) / tau, w * spread, 0, h * v - 0.83)
    p.z = base.z + (p.z - base.z) * 0.775
    p.x += w * 0.219 * v
    return p
  }
  const mesh = landscapeGrid(
    near ? 169 : 91,
    near ? 51 : 26,
    (u, v) => {
      const a = tau * u
      const stripe =
        0.18 * Math.sin(a * 31 + v * 3.13) +
        0.07 * Math.cos(a * 89 + v * 13.4) +
        0.04 * Math.sin(a * 77 - v * 10)
      const jungles = 0.214 + 0.086 * Math.sin(7 * a) + stripe * 0.36
      const green = v < jungles || v > 0.964 + stripe * 0.127
      return [
        slope(a, v),
        tint(green ? '#274b30' : '#786d64', 0.862 + 0.323 * v + stripe + 0.035 * seed()),
      ]
    },
    'schist',
  )
  for (let i = 0; i < (near ? 109 : 53); i++) {
    const p = slope(seed() * tau, i % 3 === 0 ? 0.98 + 0.019 * seed() : 0.05 + 0.13 * seed()),
      r = w * (0.133 + seed() * 0.169)
    greenery.put('crown', p, r, r * 0.739, r, tint('#21572d', 0.52 + seed() * 0.86), seed() * tau)
  }
  return { mesh, summit: slope(0, 1) }
}

export const rio: Designer = (course, detail) => {
  const group = new T.Group(),
    near = detail !== 'low',
    rnd = seeded(3231),
    b = sceneryBounds(course)
  const { minX, maxX, minZ, maxZ } = b,
    cx = (minX + maxX) / 2,
    cz = (minZ + maxZ) / 2
  const veg = course.hole.conditions.vegetation
  const coast = new Art({ crown: 'leaves', rod: 'bark' }),
    fronds = new Foliage('frond', near ? 'medium' : 'low')
  const city = new Art('masonry'),
    facades = new Art('pane'),
    cables = new Art('alloy'),
    road = new Art('granite')
  const boats = new Art({ mesh: 'cloth', rod: 'alloy', box: 'teak' })
  group.add(coastline(b, near, '#344e56', 28, 31, 2.1), coastline(b, near, '#43634d', 14.7, 22, 4.21))
  const sites = [
    [cx + 17, minZ - 21, 10.47, 21.88],
    [cx - 23, minZ - 16, 9.81, 13.18],
    [maxX + 21, cz + 8, 12.58, 18.42],
    [minX - 24, cz, 15.72, 22.64],
    [cx - 13, maxZ + 18, 11.87, 16.84],
  ]
  const summits = sites.map(([x, z, r, h], i) => {
    const m = headland(lakePoint(x, z), r, h, near, coast)
    group.add(m.mesh)
    const p = m.summit
    if (i < 2) {
      city.put('box', place(p, 0, 0.27), 4.97, 1.08, 3.98, '#ffefe1')
      facades.put('box', place(p, 0, 1.08), 4.83, 0.56, 3.93, '#32708f')
      city.put('box', place(p, 0, 1.42), 5.41, 0.16, 4.34, '#fdf2d8')
      cables.put('rod', place(p, 0, 2.81), 0.18, 3.92, 0.18, '#323c49')
    }
    return place(p, 0, 4.64)
  })
  const between = (s: number, side: number) => {
    const [a, b] = summits
    return point(
      a.x + (b.x - a.x) * s,
      a.y + (b.y - a.y) * s - 5.73 * s * (1 - s),
      a.z + (b.z - a.z) * s + 0.97 * side,
    )
  }
  const trams = [-1, 1].map((side) => {
    for (let i = 0; i < 36; i++)
      cables.beam(between(i / 36, side), between((i + 1) / 36, side), 0.059, '#152c36')
    const cabin = new Ensemble(near)
    cabin.put('cableCar', point(0, -2.957), 3.12, -9, side > 0 ? '#ffbf05' : '#e65c16')
    const mesh = cabin.build()
    mesh.userData.shutter = true
    group.add(mesh)
    return mesh
  })
  for (let i = 0; i < (near ? 122 : 84); i++) {
    const p = perimeter(b, rnd(), 18 + rnd() * 14)
    if (p.z < minZ && Math.abs(p.x - cx) < 27) continue
    const w = 2.51 + rnd() * 3.43,
      h = 3.87 + rnd() ** 1.5 * 12
    city.put('box', place(p, 0, h / 2 - 0.75), w, h + 1.65, w, tint('#ffeed8', 0.651 + rnd() * 0.366))
    const row = 0.653 + rnd() * 0.33
    for (let y = 1.3; y < h; y += row)
      facades.put('box', place(p, 0, y), w + 0.111, 0.43, w + 0.151, i % 2 ? '#307991' : '#3e677c')
  }
  // The promenade's black-and-white waves are actual paving, sampled
  // along the waterline. The beach never intrudes on an authored fairway.
  for (const s of [-1, 1]) {
    const x = s > 0 ? maxX + 11 : minX - 11
    const h = maxZ - minZ + 12
    group.add(
      landscapeGrid(
        near ? 104 : 54,
        near ? 13 : 7,
        (u, v) => {
          const depth = 12.92 * v - 7.52 + 1.482 * Math.cos(8.35 * u) + 0.629 * Math.sin(13 * u + v)
          const elev =
            0.353 - 2.329 * (1 - v) ** 6 - 2.379 * (2 * u - 1) ** 10 + 0.079 * Math.sin(23 * u + 4 * v)
          return [
            point(x + s * depth, elev, cz + (u - 0.5) * (h + 18)),
            tint('#fddb9c', 0.548 + 0.51 * Math.min(1, 2.38 * v)),
          ]
        },
        'sand',
      ),
    )
    road.put('box', point(x, 0.006, cz), 4.93, 0.98, h, '#ffedda')
    for (let i = 0; i < 241; i++) {
      const u = i / 241
      const edge = (t: number, d: number) =>
        point(x + d + 0.42 * Math.sin(t * h * 1.72), 0.503, cz + (t - 0.5) * h)
      for (let j = -1; j < 2; j++)
        road.quad(
          edge(u, 1.35 * j - 0.29),
          edge(u, 1.35 * j + 0.29),
          edge(u + 1 / 241, 1.35 * j + 0.29),
          edge(u + 1 / 241, 1.35 * j - 0.29),
          '#27353e',
        )
    }
    for (let i = 0; i < (near ? 13 : 8) * veg; i++) {
      const q = point(x - s * 3.42, -0.12, cz + (rnd() - 0.5) * h)
      palm(coast, fronds, q, 3.52 + 3.46 * rnd(), rnd() * 360, rnd, false)
    }
  }
  for (let i = 0; i < 7; i++) {
    const p = lakePoint(
      minX - 5 + rnd() * (maxX - minX + 10),
      i % 2 ? minZ - 3.49 - rnd() * 2 : maxZ + 4.38 + rnd() * 3,
    )
    yacht(boats, p, 38 + rnd() * 82, 2.39 + 2.11 * rnd(), ['#e24325', '#ffd138', '#2f7bbc'][i % 3])
  }
  const birds = gulls(point(cx, 8.52, minZ - 6.86), 13.11, 4.92, near ? 7 : 4)
  const sail = boats.build(false)
  group.add(
    coast.build(false),
    city.build(false),
    facades.build(false),
    fronds.build(false),
    road.build(false),
    cables.build(false),
    sail,
    birds.flock,
  )
  return {
    group,
    update(t) {
      const sec = t.reduced ? 0 : t.seconds
      const v = 0.5 + 0.45 * Math.sin(sec * 0.137 - 0.91)
      for (const [i, tram] of trams.entries()) {
        const q = between(i ? v : 1 - v, i * 2 - 1)
        tram.position.set(q.x, q.y, q.z)
        tram.rotation.z = t.reduced ? 0 : 0.039 * Math.sin(sec + i)
      }
      sail.position.y = 0.054 * Math.sin(sec * 1.79)
      birds.update(t)
    },
  }
}
