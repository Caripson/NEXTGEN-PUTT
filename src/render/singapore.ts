import * as T from 'three'
import { terraces, sceneryBounds, stripColour } from './clearance'
import { WATER } from '../course/geometry'
import { point, seeded, type Point } from '../course/model'
import { Art, place, tint } from './art'
import { ObservationWheels } from './objects/wheel'
import { lightTree } from './objects/lightTree'
import { viaduct } from './traffic'
import { farShore } from './skyline'
import { LightField } from './landscape'
import { ginger } from './botany'
import { halos, type Lantern } from './objects/lamps'
import { clump } from './props'
import type { Designer } from './types'

/** Curtain walls, sky terraces, rooftop gardens and traffic around the bay. */
export const singapore: Designer = (course, detail) => {
  const group = new T.Group(),
    salon = new Art('city'),
    city = new Art({ box: 'alloy', rod: 'alloy', orb: 'glass' }),
    lights = new Art(),
    roof = new Art({ bush: 'leaves', box: 'alloy', mesh: 'leaves', clod: 'leaves', crown: 'leaves' }),
    rnd = seeded(70023)
  const bounds = sceneryBounds(course)
  const { minX, maxX, minZ, maxZ } = bounds
  const cx = (minX + maxX) / 2,
    cz = (minZ + maxZ) / 2
  const veg = course.hole.conditions.vegetation
  const high = detail !== 'low'
  const glints = new LightField()
  farShore(bounds, salon, lights, high, 'singapore')
  function tower(p: Point, h: number, w: number, d: number, close = false) {
    const dark = tint(
      ['#1a2954', '#343668', '#332b52', '#1a4460'][Math.floor(rnd() * 4)],
      0.57 + rnd() * 0.79,
    )
    const neon = ['#fc7ca7', '#52ecf2', '#75c5fa', '#ffc564'][Math.floor(rnd() * 4)]
    const style = close ? 0 : Math.floor(rnd() * 5)
    const top = place(p, 0, h - 0.108)
    const rib = tint('#698396', 0.416 + rnd() * 0.44)
    const rounded = style === 4
    const base = place(p, 0, h * 0.5)
    salon.put('box', base, w, h, d, dark)
    if (!close) {
      const size = Math.max(1, w * 0.26)
      city.put('box', place(p, 0, 0.24), w + size * 2, 0.81, d + size * 2, '#817062')
      city.put('box', place(p, 0, 0.64), w + size * 2.08, 0.14, d + size * 2.08, '#87849b')
      lights.put('box', place(p, 0, 0.461), w + size * 2 + 0.03, 0.058, d + size * 2 + 0.032, '#f1bb82')
      if (high)
        for (let k = 0; k < 8 * veg; k++) {
          const q = place(p, w * 0.67 * (k % 2 ? 1 : -1), 0.749, d * (k / 7 - 0.5))
          city.put('taper', place(q, 0, 0.28), 0.093, 0.762, 0.093, rib)
          roof.put('bush', place(q, 0, 0.718), 0.863, 0.713, 0.784, '#2d6d5f')
        }
    }
    if (!close && style === 1) {
      salon.put('box', place(base, w * 0.28, h * 0.09), w * 0.46, h * 1.17, d * 0.72, tint(dark, 1.411))
      city.put('box', place(base, w * 0.28, h * 0.686), w * 0.488, 0.17, d * 0.744, rib)
      lights.put('box', place(base, w * 0.28, h * 0.686 + 0.061), w * 0.49, 0.052, d * 0.75, neon)
    }
    for (const s of [-1, 1]) {
      const x = s * (w * 0.5 - 0.056),
        z = s * (d * 0.5 - 0.027)
      if (!close && rounded && s > 0) {
        for (let i = 0; i < 4; i++) {
          const y = h - 0.98 - 0.56 * i
          city.put('box', place(p, 0, y), w + 0.13, 0.167, d + 0.51, rib)
          if (i === 2) lights.put('box', place(p, 0, y + 0.104), w + 0.14, 0.042, d + 0.52, neon)
        }
      }
      for (const r of [-1, 1]) {
        city.put('box', place(base, x, 0, r * (d * 0.5 - 0.044)), 0.2, h, 0.205, rib)
        if (style === 2 || style === 3) {
          const z = r * (d * 0.5 + 0.081)
          lights.quad(
            place(p, x - 0.0165, 0, z),
            place(p, x + 0.0165, 0, z),
            place(p, x + 0.0165, h, z),
            place(p, x - 0.0165, h, z),
            neon,
          )
        }
      }
      if (high)
        for (let i = 1; i < 5; i++) {
          city.put('box', place(base, w * (i / 5 - 0.5), 0, z), 0.055, h, 0.155, rib)
          city.put('box', place(base, x, 0, d * (i / 5 - 0.5)), 0.168, h, 0.061, rib)
        }
    }
    const bands = style === 2 ? 2 : style === 3 ? 5 : 1
    for (let i = 1; i <= bands; i++) {
      const q = place(p, 0, (h * i) / bands - 0.21)
      city.put('box', q, w + 0.131, 0.14, d + 0.142, rib)
      if (!close && (i === 1 || rnd() > 0.5))
        lights.put('box', place(q, 0, 0.098), w + 0.152, 0.05, d + 0.148, tint(neon, 0.72))
    }
    if (!close) {
      const shape = rounded ? 'round' : 'box'
      for (let j = 0; j < (style === 3 ? 4 : 1); j++) {
        const scale = 0.75 - j * 0.116
        city.put(shape, place(top, 0, 0.55 + j * 0.779), w * scale, 0.891, d * scale, dark)
        lights.put(
          shape,
          place(top, 0, 0.931 + j * 0.779),
          w * scale + 0.042,
          0.043,
          d * scale + 0.047,
          neon,
        )
      }
      if (style % 2 === 0) {
        city.put('rod', place(top, 0, 1.734), 0.079, 3.98, 0.079, '#646378')
        city.put('taper', place(top, 0, 1.35), 0.371, 2.4, 0.371, rib)
        lights.put('orb', place(top, 0, 3.7), 0.125, 0.125, 0.125, '#ff3344')
      }
    }
  }
  if (high)
    for (let j = 0; j < 41; j++) {
      const a = 2.399 * j
      const p = point(
        cx + Math.sin(a) * ((maxX - minX) / 2 + 50 + 23 * rnd()),
        WATER,
        cz + Math.cos(a) * ((maxZ - minZ) / 2 + 49 + 19 * rnd()),
      )
      const h = 8 + rnd() * 19
      salon.put(
        'box',
        place(p, 0, h * 0.5),
        2.6 + rnd() * 3,
        h,
        3.11 + rnd() * 2.2,
        tint('#2c305e', 0.44 + rnd() * 0.66),
      )
      lights.put('rod', place(p, 0, h + 0.421), 0.092, 0.241, 0.092, j % 3 ? '#eb5056' : '#58ebff')
    }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const x = s > 0 ? maxX + 11.43 + rnd() * 14 : minX - 11.12 - rnd() * 12
      const z = maxZ + 18 - i * 5.87
      const court = z < minZ - 0.8 && z > minZ - 19.85
      const px = court && s < 0 ? Math.min(x, cx - 31.35) : court && s > 0 ? Math.max(x, cx + 22.64) : x
      tower(point(px, WATER, z), 6 + rnd() * 17, 3.54 + rnd() * 3, 3.38 + rnd() * 2)
    }
    for (let i = 0; i < 12; i++) {
      const z = s === 1 ? maxZ + 24 + rnd() * 12 : minZ - 27 - rnd() * 17
      tower(
        point(cx + 6.31 * i - 34, WATER, z),
        i > 4 && i < 9 ? 3.2 + rnd() * 5.6 : 5 + rnd() * 14.8,
        4.25 + rnd() * 2,
        4.7,
      )
    }
  }
  // The cantilever and its planted promenade sit just above the luminous
  // tree crowns when seen from the opening terrace.
  const bay = point(cx + 3.49, WATER, minZ - 21)
  const height = 8.18
  for (const s of [-1, 0, 1]) {
    const p = place(bay, s * 5.1)
    tower(p, height, 3.65, 4.71, true)
    for (let j = 0; j < 21; j++) {
      const o = place(p, 0, ((j + 0.74) * height) / 21, 2.136 + 0.83 * (1 - j / 21) ** 2)
      city.put('box', o, 3.78, 0.079, 1.03, '#706d83')
      lights.put(
        'box',
        place(o, 0, 0.061, 0.49),
        3.71,
        0.034,
        0.06,
        tint('#ffbf8b', 0.39 + 0.74 * rnd()),
      )
    }
    for (const k of [-1, 1]) {
      const top = place(p, k * 1.86, height, 2.67)
      const base = place(p, k * 1.86, 0, 3.46)
      city.beam(base, top, 0.128, '#bbc5d5', 'box')
      lights.beam(place(base, 0, 0, 0.068), place(top, 0, 0, 0.068), 0.046, '#ffe2b4', 'box')
    }
    city.put('box', place(p, 0, height * 0.5, -2.14), 3.93, height, 0.62, '#9b95ad', 0, 0.12)
  }
  const promenade = place(bay, 0.86, height + 0.86)
  const bays = high ? 46 : 23
  const lip = (i: number, s: number) => {
    const u = (2 * i) / bays - 1
    return place(promenade, 10.74 * u, 0.48 * u ** 4, s * (3.16 - 2.62 * u ** 4))
  }
  const hull = (q: Point) => {
    const u = (q.x - promenade.x) / 10.74
    return place(q, -0.83 * u ** 5, -0.91 + 0.52 * u ** 8, (bay.z - q.z) * 0.24)
  }
  for (let i = 0; i < bays; i++) {
    const a = lip(i, -1),
      b = lip(i, 1),
      c = lip(i + 1, 1),
      d = lip(i + 1, -1)
    city.quad(a, b, c, d, '#64848b')
    city.quad(hull(b), hull(a), hull(d), hull(c), '#3a364b')
    if (i === 0) city.quad(a, b, hull(b), hull(a), '#e4a46a')
    if (i === bays - 1) city.quad(c, d, hull(d), hull(c), '#e4a46a')
    for (const [q, r] of [
      [a, d],
      [b, c],
    ]) {
      city.quad(hull(q), hull(r), r, q, '#474253', '#9c8983')
      lights.beam(q, r, 0.081, '#ffd48a', 'box')
      lights.beam(hull(q), hull(r), 0.064, '#f68646', 'box')
      if (high && i % 2 === 0) {
        city.beam(q, hull(q), 0.043, '#f6d8b8')
        glints.add(place(q, 0, 0.068), '#e89b41', 0.82, i)
      }
    }
  }
  for (let i = 0; i < 49 * veg; i++) {
    const p = place(promenade, rnd() * 14.76 - 7.38, 0.09, rnd() * 4.2 - 2.1)
    roof.put(
      'clod',
      p,
      0.641 + rnd(),
      0.52 + rnd() * 0.782,
      0.78,
      tint('#266842', 0.57 + 0.56 * rnd()),
      i,
    )
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 28; j++) {
      const at = place(lip(((j + 1) / 29) * bays, s), 0, 0, -0.14 * s)
      city.beam(at, place(at, 0, 0.41), 0.061, '#d7ad8a')
      lights.put('orb', place(at, 0, 0.414), 0.102, 0.092, 0.102, '#ffc067')
    }
  }
  const lamps: Lantern[] = []
  for (const [p, sides] of terraces(course)) {
    const base = place(p, 0, -p.y + WATER, -p.length! / 2)
    tower(
      base,
      p.y - WATER - 0.16,
      Math.max(0.5, p.width! - 0.18),
      Math.max(0.5, p.length! - 0.19),
      true,
    )
    for (const s of sides) {
      const q = place(p, p.width! * 0.5 * s, 0, -p.length! * 0.5)
      lights.put('box', place(q, 0, 0.14), 0.12, 0.032, p.length!, stripColour('singapore', s))
      roof.put('box', place(q, s * 0.31, -0.23), 0.57, 0.49, p.length!, '#313b60')
      for (let j = 0; j < 11 * veg; j++) {
        const pos = place(q, s * 0.357, 0.004, p.length! * (j / 11 - 0.476))
        if (j % 4 !== 0) ginger(roof, pos, 0.314 + rnd() * 0.324, rnd, j % 3 === 0, high)
        else {
          const foot = place(pos, -0.146 * s)
          const light = place(foot, 0, 0.358)
          city.put('round', place(foot, 0, 0.142), 0.072, 0.307, 0.072, '#243452')
          city.put('round', place(foot, 0, 0.281), 0.141, 0.033, 0.141, '#be763b')
          city.put('round', place(foot, 0, 0.448), 0.15, 0.026, 0.15, '#26304c')
          lights.put('round', light, 0.126, 0.143, 0.126, tint('#ffd387', 1.729))
          for (let k = 0; k < 4; k++) {
            const angle = k * 1.57 + 0.43
            city.put(
              'rod',
              place(light, Math.cos(angle) * 0.064, 0, Math.sin(angle) * 0.064),
              0.012,
              0.146,
              0.012,
              '#995327',
            )
          }
          lamps.push({ center: place(foot, -0.081 * s, 0.365), size: 0.72 })
        }
      }
      for (let j = 0; j < 12 * veg; j++)
        clump(
          roof,
          place(q, s * 0.35, -0.06, p.length! * (rnd() - 0.5)),
          0.274 + rnd() * 0.244,
          rnd,
          '#3b9767',
          8,
        )
    }
  }

  const wheels = new ObservationWheels()
  const park = point(cx - 15.856, WATER, minZ - 14.64)
  const garden = point(cx + 2.52, WATER, minZ - 13.41)
  function esplanade(p: Point, width: number, depth: number) {
    city.put('box', place(p, 0, 0.12), width, 0.891, depth, '#41546e')
    city.put('box', place(p, 0, 0.589), width + 0.12, 0.171, depth + 0.12, '#556277')
    const green = seeded(Math.round(p.x * 381))
    for (const s of [-1, 1]) {
      const row = place(p, 0, 0.664, s * (depth * 0.5 - 0.3))
      city.put('box', row, width - 0.79, 0.18, 0.647, '#242f41')
      for (let j = 0; j < 20; j++) {
        const q = place(row, (j / 19 - 0.5) * (width - 0.87), 0.112)
        if (veg) {
          roof.put(
            'bush',
            q,
            1.37,
            0.51 * veg,
            0.72,
            tint('#249259', 0.658 + green() * 0.628),
            0.26 * green(),
          )
          if (j % 3 && high) {
            const h = 0.63 + 0.716 * green()
            city.beam(q, place(q, 0, h), 0.054, '#563436', 'taper')
            for (let f = 0; f < 3; f++) {
              const tree = place(
                q,
                (green() - 0.5) * 0.49,
                h + green() * 0.256 - 0.157,
                (green() - 0.5) * 0.39,
              )
              roof.put('bush', tree, 0.748, 0.731, 0.624, tint('#44ac71', 0.563 + green() * 0.645), f)
            }
          }
        }
        if (!(j % 3)) {
          city.put('rod', place(q, 0, 0.148, 0.35 * s), 0.051, 0.674, 0.051, '#5d7983')
          lights.put('orb', place(q, 0, 0.49, 0.35 * s), 0.126, 0.139, 0.126, '#ffb16e')
        }
      }
    }
    lights.put('box', place(p, 0, 0.436), width + 0.127, 0.048, depth + 0.128, '#ffb579')
  }
  esplanade(park, 13.7, 5.63)
  wheels.add(city, place(park, 0, 0.675), -12, 6.2, high, '#64d6ff', 2.36)
  esplanade(garden, 14.61, 4.76)
  const trees = [
    [-5.26, -0.83, 3.98, '#a666fb'],
    [-2.7, 0.74, 2.69, '#d94eff'],
    [0.26, -0.61, 4.87, '#f46eb2'],
    [3.25, 1.08, 3.25, '#88cdff'],
    [5.82, -0.98, 3.91, '#b075ff'],
  ] as const
  for (const [x, z, height, accent] of trees) {
    lightTree(city, lights, place(garden, x, 0.675, z), height, x * 24, high, accent)
    glints.add(place(garden, x, 0.675 + height * 0.73, z + height * 0.16), tint(accent, 0.46), 2.56, x)
  }
  // The skywalk joins the observation balconies on the three taller trees.
  for (const i of [0, 2]) {
    const [x, z, h] = trees[i]
    const [x1, z1, h1] = trees[i + 2]
    const walk = (u: number) =>
      place(
        garden,
        x + (x1 - x) * u,
        0.675 + 0.64 * (h + (h1 - h) * u) - 0.61 * u * (1 - u),
        z + (z1 - z) * u + 2.4 * u * (1 - u),
      )
    for (let j = 0; j < 12; j++) {
      const a = walk(j / 12),
        b = walk((j + 1) / 12)
      city.beam(a, b, 0.07, '#b07568', 'box', 0.28)
      for (const side of [-0.14, 0.14]) {
        const led = place(a, 0, 0.124, side)
        if (high) city.beam(place(a, 0, 0, side), led, 0.026, '#b68451', 'box')
        lights.beam(led, place(b, 0, 0.124, side), 0.04, '#ffb467', 'box')
      }
    }
  }
  const glow = glints.build()
  group.add(glow)
  const traffic = viaduct(city, lights, cx, minZ - 9.17, high)
  const lanterns = lamps.length ? halos(lamps) : undefined
  if (lanterns) group.add(lanterns.mesh)
  const bright = lights.build(false, false)
  group.add(salon.build(false), city.build(false), bright, traffic.group, roof.build(), wheels.build())
  return {
    group,
    update(t) {
      const sec = t.reduced ? 0 : t.seconds
      const value = (1.17 - 0.835 * t.daylight) * (t.ambience ?? course.hole.conditions).lights
      glow.visible = value > 0.05 && t.daylight < 0.65
      glints.update(t)
      lanterns?.update(value, sec, t.reduced)
      traffic.update(sec, value)
      wheels.update(sec, value)
      bright.traverse((o) => {
        if (o instanceof T.Mesh && o.material instanceof T.MeshBasicMaterial)
          o.material.color.setScalar(value)
      })
    },
  }
}
