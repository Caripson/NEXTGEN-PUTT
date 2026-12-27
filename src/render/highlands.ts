import * as T from 'three'
import { DEG, clamp, offset, part, point, seeded } from '../course/model'
import { WATER } from '../course/geometry'
import { Art, glow, place, radialTexture, tint } from './art'
import { sceneryBounds } from './clearance'
import { Foliage } from './foliage'
import { landscapeGrid, Breakers, yacht } from './coast'
import { architecture } from './objects/architecture'
import { batches, buildKit, local } from './objects/kit'
import type { Designer } from './types'

/** Broken headlands frame a sheltered sound. The grassy cap, ramparts, pines
 * and distant signal all take their Y from the same analytic island profile. */
export const highlands: Designer = (course, detail) => {
  const group = new T.Group(),
    seed = seeded(50017),
    near = detail !== 'low'
  const { minX, maxX, minZ, maxZ } = sceneryBounds(course)
  const cx = (minX + maxX) / 2,
    cz = (minZ + maxZ) / 2
  const dx = (1.38 * (maxX - minX)) / 2,
    dz = (1.38 * (maxZ - minZ)) / 2
  const veg = course.hole.conditions.vegetation
  const breakers = new Breakers(),
    pines = new Foliage('spruce', detail),
    heather = new Foliage('marram', detail)
  const rocks = new Art({ block: 'schist', clod: 'rock', rod: 'bark' }),
    keep = new Art('masonry')
  const seaKit = batches(near)
  // Several receding ridges separated by inlets, keeping a strip of sky
  // between the closest headlands and the far shore.
  for (let j = 0; j < 2; j++) {
    const h = 21 + j * 19,
      distance = 35 + j * 31
    group.add(
      landscapeGrid(
        near ? 245 : 143,
        near ? 27 : 13,
        (s, v) => {
          const a = s * 2 * Math.PI
          const r = distance * (0.71 + 0.73 * v) + 4 * Math.sin(a * 7 + j) + 1.2 * Math.sin(a * 24)
          const spine =
            0.21 +
            0.39 * Math.abs(Math.sin(a * 5 + j * 0.7)) +
            0.13 * Math.cos(a * 11 + 4 * v) +
            0.051 * Math.cos(23 * a + 5 * v) +
            0.034 * Math.cos(69 * a)
          const y = -2 + Math.pow(Math.sin(v * Math.PI), 0.78) * h * spine
          const p = point(cx + (dx + r) * Math.cos(a), y, cz + (dz + r) * Math.sin(a))
          return [p, tint(j ? '#5c6870' : '#445449', 0.61 + v * 0.45 + 0.17 * Math.sin(a * 7))]
        },
        'rock',
      ),
    )
  }
  const summit = (x: number, z: number, r: number, h: number, ruin: boolean) => {
    const base = point(x, WATER - 0.4, z)
    const top = (a: number, v: number) => {
      const distance = v * r * (1.015 + 0.137 * Math.sin(a * 4) + 0.083 * Math.cos(a * 9))
      return offset(
        base,
        a / DEG,
        distance,
        0,
        h * (1.03 - 0.152 * v * v + 0.097 * Math.sin(a * 3 + v) * v),
      )
    }
    const cap = landscapeGrid(
      72,
      10,
      (a, v) => [top(a * 6.283185, v), tint('#718746', 0.81 + 0.143 * Math.cos(34 * a + v * 5))],
      'grass',
    )
    const cliff = landscapeGrid(
      86,
      12,
      (u, v) => {
        const a = u * Math.PI * 2,
          lip = top(a, 1)
        const amp = (1 - v) * r * (0.14 + 0.078 * Math.sin(29 * a + v * 1.1))
        const p = offset(lip, a / DEG, amp, 0, -(1 - v) * (lip.y - WATER + 1.6))
        return [p, tint('#86827f', 0.58 + 0.22 * v + 0.133 * Math.cos(a * 28))]
      },
      'schist',
    )
    group.add(cap, cliff)
    for (let j = 0; j < 49; j++) {
      const a = 2.399 * j
      const edge = top(a, 1),
        p = offset(edge, a / DEG, 0.15 * r, 0, WATER - edge.y)
      const w = seed() * 0.71 + 0.31
      rocks.put('clod', p, 2 * w, 1.49 * w, 1.76 * w, tint('#72767a', 0.61 + seed() * 0.47), a)
      breakers.patch(p.x, p.z, a / DEG, 3.8, 2.4)
      if (j < 26 && veg > 0.04) heather.tuft(top(a, 0.87), 0.46 + 0.47 * seed(), 5, 0xcac580)
      if (j % 3 === 0 && j < 35 * veg && a % 6.28 < 4.4)
        pines.fir(rocks, top(a, 0.48 + 0.24 * seed()), 1.39 + seed() * 2.91, true)
    }
    const root = top(0, 0)
    if (ruin) {
      architecture(
        local(
          seaKit,
          {
            ...part('decor', 'keep', x, z, root.y - 0.24, -13),
            height: r * 0.582,
            decor: 'castle',
            color: '#857569',
          },
          near,
        ),
      )
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2
        const q = top(a, 0.593)
        const t = offset(q, a / DEG, 0, 0, 0.37 + 0.17 * Math.sin(3 * a))
        keep.put('box', t, 1.08 * r * 0.156, 1.43, 0.57, '#847566', a)
        keep.put('box', place(t, 0, 0.928), r * 0.063, 0.441, 0.55, '#ab9b88', a)
      }
    }
    return root
  }
  summit(maxX + 10.91, minZ - 7.81, 7.99, 4.81, true)
  const light = summit(minX - 11.78, minZ - 14.65, 7.51, 3.54, false)
  summit(cx - 4, maxZ + 13.18, 7.87, 6.42, false)
  const beacon = new Art({ taper: 'masonry', round: 'paint', rod: 'teak' })
  const up = (y: number) => place(light, 0, y)
  beacon.put('taper', up(2.94), 2.37, 6.36, 2.37, '#faf1d5')
  beacon.put('round', up(6.11), 2.135, 0.338, 2.135, '#853732')
  beacon.put('round', up(6.72), 1.26, 0.966, 1.26, '#fee5a3')
  beacon.put('cone', up(7.46), 1.82, 0.73, 1.82, '#983c37')
  for (let j = 0; j < 12; j++) {
    const pos = (i: number, y: number) => offset(light, i * 30, 0.952, 0, y)
    beacon.beam(pos(j, 6.21), pos(j, 6.76), 0.066, '#332f36')
    beacon.beam(pos(j, 6.76), pos(j + 1, 6.76), 0.057, '#332f36')
    beacon.beam(
      offset(light, j * 30, 0.649, 0, 6.21),
      offset(light, j * 30, 0.649, 0, 7.19),
      0.079,
      '#443531',
    )
  }
  const lamp = glow(
    radialTexture([
      [0, '#fffae1'],
      [0.11, '#ffd092f5'],
      [1, '#ffaf3900'],
    ]),
    offset(light, 151, 0.91, 0, 6.72),
    '#ffedcb',
    6.5,
  )
  lamp.material.sizeAttenuation = true
  const boat = new Art({ mesh: 'cloth', rod: 'alloy', box: 'teak' })
  yacht(boat, point(), 90, 3.92, '#a43e2d')
  const sail = boat.build(false)
  const jetty = point(minX - 2.75, WATER + 0.044, minZ - 6.57)
  group.add(
    rocks.build(),
    keep.build(),
    beacon.build(),
    breakers.build(),
    pines.build(),
    heather.build(false),
    sail,
    lamp,
  )
  buildKit(group, seaKit)
  return {
    group,
    update(t) {
      const sec = t.reduced ? 0 : t.seconds
      lamp.material.opacity =
        clamp(0.17 + 0.85 * Math.max(0, Math.sin(sec * 1.71)) ** 9, 0, 1) *
        course.hole.conditions.lights
      sail.position.set(
        jetty.x + Math.sin(sec * 0.089) * (1.32 + dx * 0.126),
        jetty.y + 0.059 * Math.sin(sec * 1.16),
        jetty.z,
      )
      sail.rotation.set(0.053 * Math.sin(sec * 1.62), 0.1, Math.sin(sec * 0.9) * 0.026)
    },
  }
}
