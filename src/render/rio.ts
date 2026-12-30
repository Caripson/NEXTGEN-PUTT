import { copacabana } from '../course/shore'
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

/** Granite and banded gneiss swept into asymmetric sugarloaf domes.
 * Individual joints and cap vegetation share the same local coordinates
 * as the cable station. No separate placement file or floating treetops. */
function headland(
  base: Point,
  w: number,
  h: number,
  near: boolean,
  greenery: Art,
  trees: Foliage,
  veg: number,
  site: number,
) {
  const seed = seeded(Math.floor(h * 101)),
    phase = site * 2.174
  const channel = (a: number, v: number) => {
    const t =
      a +
      phase -
      0.16 * v +
      0.033 * Math.sin(3 * a + v * 3.9 + phase) +
      0.019 * Math.cos(8 * a + v * 1.1)
    const streak = Math.cos(t * 5 + 1.12 * Math.sin(t * 3 + phase * 0.872) + 0.86 * v)
    return Math.max(0, streak) ** 4 + 0.41 * Math.max(0, Math.sin(t * 11.0 + 1.67 + v)) ** 6
  }
  const slope = (a: number, v: number) => {
    const joint = channel(a, v)
    const toe = Math.max(0, 1 - v * 2.61)
    const shoulder = Math.sin(a * 3 + phase)
    const vein =
      0.051 * Math.sin(a * 2 + phase + v * 1.07) +
      0.027 * Math.sin(9 * a + phase) +
      0.012 * Math.cos(27 * a + v * 4.77) +
      0.046 * shoulder -
      0.039 * joint +
      0.022 * Math.sin(v * 11.36 + a * 2 + phase)
    const spread =
      (0.753 + 0.257 * toe + 0.142 * (1 - v) + 0.069 * Math.cos(v * 5.31 + phase)) *
      (1 - v ** (site === 0 ? 4.12 : 2.73 + 0.766 * Math.cos(phase))) **
        (0.403 + 0.087 * Math.sin(a + phase) + 0.062 * Math.sin(phase)) *
      (1 + vein + 0.084 * toe * Math.cos(a * 4 + phase))
    const p = offset(base, (360 * a) / tau, w * spread, 0, h * v - 0.83)
    p.z = base.z + (p.z - base.z) * (0.79 + 0.14 * Math.sin(phase)) + w * 0.104 * Math.sin(phase) * v
    p.x += w * (0.476 * Math.cos(phase) + 0.192 * Math.sin(v * Math.PI)) * v
    return p
  }
  const mesh = landscapeGrid(
    near ? 169 : 91,
    near ? 51 : 26,
    (u, t) => {
      // Resolve the small radius near the cable station where the
      // formerly uniform height rows left a flat cap on the dome.
      const v = 1 - (1 - t) ** 1.64
      const a = tau * u,
        wet = channel(a, v)
      const stripe =
        0.134 * Math.sin(a * 31 + v * 3.13) +
        0.066 * Math.cos(a * 89 + v * 13.4) +
        0.075 * Math.sin(a * 7 - v * 2.26 + phase)
      const jungles = 0.177 + 0.056 * Math.sin(7 * a + phase) + stripe * 0.24 + 0.279 * wet
      const green = veg > 0 && (v < jungles || v > 0.961 + stripe * 0.186 - 0.031 * wet)
      return [
        slope(a, v),
        tint(green ? '#274835' : '#817974', 0.749 + 0.416 * v + stripe + 0.095 * seed() - 0.211 * wet),
      ]
    },
    'gneiss',
  )
  const count = Math.floor((near ? 198 : 71) * Math.min(1.34, veg))
  for (let i = 0; i < count; i++) {
    const a = seed() * tau
    const high = i % 5 === 0,
      groove = channel(a, 0.25)
    const v = high ? 0.91 + 0.07 * seed() : 0.122 + 0.159 * seed() + 0.103 * groove
    const p = slope(a, v),
      width = w * ((high ? 0.027 : 0.048) + seed() * (high ? 0.061 : 0.139) * (1 - 0.37 * groove))
    const shade = 0.593 + seed() * 0.908
    greenery.put(
      'crown',
      p,
      width,
      width * 0.798,
      width * 1.173,
      tint(i % 3 ? '#34643b' : '#537e36', shade),
      a,
    )
    if (near && i % 2 === 0) {
      const q = offset(p, (360 * a) / tau, width * 0.27, 0, 0.117 * width)
      trees.crown(q, (360 * a) / tau, width * 0.821, 1, tint('#9ac391', shade))
      if (i % 8 === 0 || (v > 0.33 && !high))
        trees.drape(q, (360 * a) / tau, width * 0.89, width * 1.217)
    }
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
  const coast = new Art({ crown: 'grove', rod: 'bark' }),
    trees = new Foliage('jungle', 'low'),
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
    const m = headland(lakePoint(x, z), r, h, near, coast, trees, veg, i)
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
  // Give each apartment block a plot. Overlapping ground-floor strips
  // previously produced a single flickering shelf of glass around the bay.
  const plots: { p: Point; w: number }[] = []
  for (let i = 0; i < (near ? 122 : 84); i++) {
    const along = rnd(),
      depth = 18 + rnd() * 14
    let p = perimeter(b, along, depth)
    if (p.z < minZ && Math.abs(p.x - cx) < 27) continue
    const w = 2.51 + rnd() * 3.43,
      h = 3.87 + rnd() ** 1.5 * 12
    const tone = tint('#ffeed8', 0.651 + rnd() * 0.366)
    const row = 0.653 + rnd() * 0.33
    const occupied = () =>
      plots.some(
        (other) =>
          Math.max(Math.abs(p.x - other.p.x), Math.abs(p.z - other.p.z)) < (other.w + w) * 0.5 + 0.45,
      )
    for (let k = 1; k <= 5 && occupied(); k++) p = perimeter(b, along, depth + 4.41 * k)
    if (occupied()) continue
    plots.push({ p, w })
    city.put('box', place(p, 0, h / 2 - 0.75), w, h + 1.65, w, tone)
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
          return [copacabana(x, cz, s, h, u, v), tint('#fddb9c', 0.548 + 0.51 * Math.min(1, 2.38 * v))]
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
  sail.userData.drifting = true
  group.add(
    coast.build(false),
    city.build(false),
    facades.build(false),
    fronds.build(false),
    trees.build(false),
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
      sail.position.y = -0.023 + 0.019 * Math.sin(sec * 1.79)
      birds.update(t)
    },
  }
}
