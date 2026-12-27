import * as T from 'three'
import { WATER } from '../course/geometry'
import { DEG, offset, point, seeded, type Point } from '../course/model'
import { Art, place, tint, v3 } from './art'
import { blossoms, clump, house } from './props'
import type { Designer } from './types'

function mill(art: Art, p: Point, yaw: number, size: number) {
  const at = (x: number, y: number, z = 0) => offset(p, yaw, -size * z, x * size, y * size)
  const wall = '#a76949',
    oak = '#3d3130',
    cream = '#f3dfaf'
  art.put('taper', at(0, 0.35), size * 0.55, size * 0.7, size * 0.55, wall, yaw * DEG)
  art.put('taper', at(0, 0.78), size * 0.43, size * 0.31, size * 0.43, '#876047', yaw * DEG)
  art.put('orb', at(0, 0.97), size * 0.42, size * 0.29, size * 0.43, '#393435', yaw * DEG)
  art.put('rod', at(0, 0.68), size * 0.62, size * 0.047, size * 0.62, oak)
  art.put('box', at(0, 0.12, 0.267), size * 0.133, size * 0.22, size * 0.036, cream, yaw * DEG)
  art.put('box', at(0, 0.12, 0.284), size * 0.099, size * 0.2, size * 0.024, '#283f38', yaw * DEG)
  for (let i = 0; i < 16; i++) {
    const q = offset(at(0, 0.695), i * 22.5, 0.293 * size)
    art.beam(q, place(q, 0, size * 0.108), 0.012 * size, cream)
    art.beam(
      place(q, 0, size * 0.107),
      offset(at(0, 0.802), (i + 1) * 22.5, 0.293 * size),
      0.009 * size,
      cream,
    )
  }
  for (const y of [0.36, 0.55, 0.872])
    for (let i = 0; i < 6; i++) {
      const q = offset(at(0, y), i * 60 + yaw, (0.278 - 0.084 * y) * size)
      art.put('box', q, size * 0.09, size * 0.123, size * 0.026, cream, (i * 60 + yaw) * DEG)
      art.put('box', q, size * 0.064, size * 0.097, size * 0.03, oak, (i * 60 + yaw) * DEG)
    }
  const rotor = new Art()
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    const end = (l: number, w = 0) =>
      point((Math.sin(a) * l + Math.cos(a) * w) * size, (Math.cos(a) * l - Math.sin(a) * w) * size)
    rotor.beam(point(), end(0.87), size * 0.027, oak, 'box')
    rotor.quad(end(0.18), end(0.87), end(0.87, 0.094), end(0.18, 0.094), cream)
    rotor.beam(end(0.135, 0.104), end(0.87, 0.104), size * 0.01, oak)
    for (let j = 0; j < 14; j++)
      rotor.beam(end(0.14 + j * 0.055, -0.02), end(0.14 + j * 0.055, 0.122), size * 0.009, '#70422b')
  }
  rotor.put('orb', point(), size * 0.12, size * 0.12, size * 0.1, '#ce3826')
  const blade = rotor.build(false)
  blade.position.copy(v3(at(0, 0.9, 0.341)))
  blade.rotation.order = 'YXZ'
  blade.rotation.y = -yaw * DEG
  return blade
}
export const kinderdijk: Designer = (course, detail) => {
  const group = new T.Group(),
    field = new Art(),
    bank = new Art(),
    reeds = new Art(),
    rnd = seeded(3235)
  const veg = course.hole.conditions.vegetation
  const { minX, maxX, minZ } = course.bounds
  const low = detail === 'low'
  const wings: T.Group[] = []
  for (const side of [-1, 1]) {
    const x = side < 0 ? minX - 1.44 : maxX + 1.6
    field.put('box', point(x + side * 42, -1.03, -5), 84, 1.44, 160, '#85aa43')
    bank.put('box', point(x, -0.78, -3), 0.33, 1.14, 66, '#8e4838')
    bank.put('box', point(x, -0.2, -3), 0.44, 0.083, 66, '#dd9a71')
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 61; i++) {
        const q = point(x - 0.04 * side, -0.29 - 0.2 * j, 7 - 0.48 * i + (j % 2) * 0.24)
        bank.put('box', q, 0.29, 0.184, 0.464, tint('#ae5841', 0.58 + 0.74 * rnd()))
      }
    for (let i = 0; i < 6; i++) {
      const z = 4 - i * 11.37 + (side > 0 ? -9 : 0)
      const p = point(x + side * (4.4 + i * 0.93), -0.3, z)
      wings.push(mill(field, p, side * 27, 6.17 + rnd() * 3))
      if (i % 2 === 0) house(field, place(p, side * 3.46, 0, 4.27), 2.56, side * 22, '#864332')
    }
    for (let i = 0; i < (low ? 35 : 82) * veg; i++) {
      const p = point(x - side * (0.25 + rnd() * 0.54), WATER, -18 + rnd() * 22)
      clump(reeds, p, 0.69 + 0.92 * rnd(), rnd, i % 2 ? '#748b31' : '#a39546', 9)
      const tip = offset(p, 94, 0.12, 0, 0.81 + rnd() * 0.61)
      reeds.beam(p, tip, 0.023, '#779342')
      reeds.beam(tip, place(tip, 0.023, 0.28), 0.072, '#7c4226')
    }
    for (let row = 0; row < 8; row++) {
      const q = point(x + side * (1.72 + row * 1.14), -0.27, minZ - 7)
      const col = ['#f54c39', '#ffbd32', '#ea4263', '#ffd366'][row % 4]
      field.put('box', q, 0.85, 0.27, 44, col)
      if (!low && veg > 0)
        for (let k = 0; k < 8; k++) blossoms(field, place(q, 0, 0.065, 7 + k * 1.32), 6, 0.7, rnd, col)
    }
  }
  for (let i = 0; i < 5; i++) {
    const q = point(-42 + i * 19, -0.64, minZ - 59)
    field.put('box', q, 19, 1.25, 12, '#719046')
    house(field, place(q, 2, 0.56), 4.8, 11)
  }
  const grass = reeds.build()
  group.add(field.build(false), grass, bank.build(), ...wings)
  return {
    group,
    update(t) {
      const sec = t.reduced ? 0 : t.seconds
      grass.rotation.z = -Math.sin(sec * 1.18) * t.wind.x * 0.0046
      wings.forEach((g, i) => (g.rotation.z = -sec * (0.27 + 0.032 * (i % 4)) + i * 0.62))
    },
  }
}
