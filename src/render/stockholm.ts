import * as T from 'three'
import { WATER } from '../course/geometry'
import { offset, point, seeded, type Point } from '../course/model'
import { Art, place, tint } from './art'
import { Foliage } from './foliage'
import { Breakers } from './coast'
import { sceneryBounds } from './clearance'
import { house } from './objects/boathouse'
import { Meadow } from './reeds'
import { Skerries } from './skerries'
import { batches, buildKit } from './objects/kit'
import type { Designer } from './types'

import { archipelago } from './objects/steamer'
export const stockholm: Designer = (course, detail) => {
  const group = new T.Group(),
    kit = batches(detail !== 'low'),
    land = new Art({
      block: 'rock',
      clod: 'rock',
      stone: 'rock',
      taper: 'bark',
      rod: 'bark',
      box: 'teak',
    }),
    needles = new Foliage('spruce', detail),
    rushes = new Foliage('marram', detail),
    surf = new Breakers(),
    near = new Art({ box: 'teak', clod: 'rock', taper: 'bark', rod: 'bark' }),
    rnd = seeded(891)
  const { minX, maxX, minZ, maxZ } = sceneryBounds(course)
  const low = detail === 'low',
    veg = course.hole.conditions.vegetation
  const shore = new Skerries(detail)
  const grass = new Meadow('rush', detail)
  const cx = (minX + maxX) / 2,
    cz = (minZ + maxZ) / 2
  function skerry(p: Point, r: number, seed: number, settled = false) {
    const rng = seeded(seed)
    const sample = shore.add(p, r, settled, seed)
    const far = r > 8
    for (let i = 0; i < Math.round(veg * (far ? (low ? 22 : 36) : low ? 11 : 21)); i++) {
      const q = sample(i * 137.5, 0.076 + 0.666 * Math.sqrt(rng()))
      if (
        q.y < WATER + 0.15 ||
        (settled && q.z > p.z - 0.086 * r && Math.abs(q.x - p.x - 0.09 * r) < 2.27)
      )
        continue
      const h = (far ? 1.49 + 5.371 * rng() : 1.84 + 3.516 * rng()) * (1 - 0.21 * (i % 3))
      needles.fir(land, place(q, 0, -0.238), h, far)
      if (!far && i % 4 === 0) rushes.tuft(q, 0.7 + rng() * 0.66, 5, '#8eac60')
    }
    for (let i = 0; i < (far ? 5 : 13); i++) {
      const q = sample(i * 137.5, 0.65 + 0.21 * rng())
      if (settled && q.z > p.z && Math.abs(q.x - p.x - 0.09 * r) < 2.4) continue
      const h = 0.47 + rng() * 0.81
      const base = point(q.x, Math.max(q.y, WATER) - 0.12, q.z)
      land.put(
        'clod',
        base,
        h * 1.48,
        h * 0.6,
        h * 0.82,
        tint('#8f8481', 0.73 + 0.52 * rng()),
        rng() * 3.14,
        0.095,
        0.123,
      )
      if (far) continue
      surf.patch(q.x, q.z, 137.5 * i, 2.38, 1.963)
      if (i < 11 * veg) grass.add(place(base, 0, 0.172 * h), 0.534 + 0.82 * rng(), 0xceea99)
    }
    if (!settled) return
    const o = place(p, r * 0.09, 0.465, r * 0.593)
    const colour = seed % 3 === 0 ? '#92372e' : '#c23928'
    const complete = !low && !far
    house(kit.painted, o, 2.84, 0, colour, complete ? kit : undefined)
    // The front doors open directly onto a timber quay.
    for (const sig of [-1, 1]) {
      land.put('box', place(o, 1.94 * sig, -0.155, 0.719), 0.19, 0.25, 6.277, '#674832')
      for (let j = 0; j < 4; j++) {
        const base = place(o, 1.939 * sig, -0.393, 3.54 - j * 1.936)
        land.put('round', base, 0.187, 1.518, 0.187, '#513424')
        if (!complete || j > 0) continue
        for (let l = 0; l < 4; l++)
          kit.wood.put('rod', place(base, 0, 0.513 + l * 0.036), 0.234, 0.033, 0.234, '#dca976')
        kit.metal.put('round', place(base, 0, 0.759), 0.212, 0.049, 0.212, '#444541')
      }
    }
    const count = complete ? 32 : 1
    for (let i = 0; i < count; i++)
      land.put(
        'box',
        place(o, 0, -0.051, -2.37 + ((i + 0.5) * 6.13) / count),
        4.191,
        0.096,
        6.13 / count - 0.006,
        tint('#916344', 0.79 + 0.41 * rng()),
      )
  }
  for (let i = 0; i < 18; i++) {
    const a = 20 * i + rnd() * 7
    const degrees = (a * Math.PI) / 180
    const target = offset(
      point(cx, WATER, cz),
      a,
      45 + 14 * rnd() + Math.max(0, Math.cos(degrees)) * 16,
    )
    target.x += Math.sign(Math.sin(degrees)) * (maxX - minX) * 0.5
    target.z -= Math.sign(Math.cos(degrees)) * (maxZ - minZ) * 0.5
    skerry(target, 9 + 8 * rnd(), 8731 + i, i % 5 === 0)
  }
  skerry(point(minX - 5.22, WATER, minZ - 6.64), 5.41, 807, true)
  skerry(point(maxX + 5.42, WATER, minZ - 5.581), 4.53, 9217, true)
  skerry(point(cx - 3.68, WATER, minZ - 42.735), 6.2, 5617, true)
  skerry(point(maxX + 7.61, WATER, maxZ + 3), 5.8, 223)
  const stage = course.hole.parts.find((p) => p.decor === 'redHouse' && !p.mount)
  if (stage) {
    const scale = (stage.height ?? 2.26) / 2.26
    const at = (x: number, y: number, z: number) =>
      offset(stage, stage.yaw, z * scale, x * scale, y * scale)
    const yaw = (stage.yaw * Math.PI) / 180
    for (let j = 0; j < 22; j++)
      near.put(
        'box',
        at(0, -0.071, -1.784 + j * 0.17),
        3.03 * scale,
        0.14 * scale,
        0.166 * scale,
        tint('#aa7353', 0.78 + 0.37 * rnd()),
        yaw,
      )
    for (const s of [-1, 1]) {
      near.put(
        'box',
        at(s * 1.32, -0.204, 0),
        0.186 * scale,
        0.22 * scale,
        3.833 * scale,
        '#70422b',
        yaw,
      )
      for (const q of [-1, 1]) {
        const post = at(s * 1.389, 0, q * 1.637)
        near.put(
          'rod',
          place(post, 0, -0.495 * scale),
          0.178 * scale,
          1.314 * scale,
          0.178 * scale,
          '#693e2f',
        )
        for (let i = 0; i < 3; i++)
          near.put(
            'rod',
            place(post, 0, (0.044 * i + 0.015) * scale),
            0.202 * scale,
            0.038 * scale,
            0.202 * scale,
            '#d8ae71',
          )
      }
    }
  }
  // An uneven spit of rock and reeds along the outside bank.
  const ledge = shore.add(point(minX - 2.329, WATER, minZ + 4.712), 1.957, false, 142, 2.91)
  const bank = seeded(88)
  for (let i = 0; i < 42; i++) {
    const p = ledge(145 - i * 7.21, 0.45 + bank() * 0.36)
    const h = 0.446 + bank() * 0.747
    if (i < 19)
      near.put('clod', p, 1.37 * h, 0.7 * h, h, tint('#9c8476', 0.72 + 0.44 * bank()), bank() * 3.1)
    if (i < 34 * veg) {
      const o = place(p, 0, i < 19 ? 0.19 * h : -0.03)
      grass.add(o, 0.51 + 0.83 * bank(), 0xcfe496)
      if (i % 3 === 0) rushes.tuft(o, 0.471 + 0.37 * bank(), 4, '#a8c976')
    }
    if (i % 4 === 0) surf.patch(p.x + 0.721, p.z, bank() * 90, 3.18, 1.91)
  }

  for (const q of [point(minX - 0.61, 0, minZ - 0.46), point(maxX + 0.52, 0, minZ - 0.52)]) {
    near.put('taper', place(q, 0, -0.08), 0.18, 2.33, 0.18, '#624138')
    for (let i = 0; i < 3; i++)
      near.put('rod', place(q, 0, 0.61 + 0.15 * i), 0.185, 0.08, 0.185, '#ffeed1')
    near.put('cone', place(q, 0, 1.21), 0.28, 0.32, 0.28, '#d6382c')
  }
  buildKit(group, kit)
  const boat = archipelago(cx, minZ, !low)
  group.add(
    shore.build(),
    grass.build(),
    land.build(false),
    near.build(),
    needles.build(false),
    rushes.build(),
    surf.build(),
    boat.group,
  )
  return {
    group,
    update(t) {
      const sec = t.reduced ? 0 : t.seconds
      boat.update(sec, t.wind)
    },
  }
}
