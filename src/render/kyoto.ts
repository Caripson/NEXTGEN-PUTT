import * as T from 'three'
import { WATER } from '../course/geometry'
import { offset, point, seeded, type Point } from '../course/model'
import { Art, glow, place, radialTexture, tint } from './art'
import { bamboo, boulder, clump } from './props'
import type { Designer } from './types'

function koi(i: number) {
  const fish = new Art()
  fish.put('orb', point(), 0.21, 0.12, 0.58, i % 3 ? '#fff5b4' : '#ffb32a')
  fish.put('orb', point(0, 0.032, -0.122), 0.192, 0.097, 0.21, '#ff4328')
  fish.put('orb', point(-0.04, 0.033, 0.098), 0.124, 0.074, 0.135, i % 3 ? '#f5722e' : '#42394a')
  for (const s of [-1, 1]) {
    fish.tri(point(0, 0, 0.21), point(0, 0, 0.35), point(0.124 * s, 0.035, 0.43), '#ffaa56')
    fish.tri(
      point(0.077 * s, 0, -0.091),
      point(0.087 * s, 0, 0.064),
      point(0.173 * s, 0.012, 0.097),
      '#ffdf95',
    )
    fish.put('orb', point(0.063 * s, 0.036, -0.207), 0.028, 0.031, 0.023, '#151616')
  }
  return fish.build(false, false)
}
export const kyoto: Designer = (course, detail) => {
  const group = new T.Group(),
    garden = new Art(),
    forest = new Art(),
    stalks = new Art(),
    rnd = seeded(497)
  const { minX, maxX, minZ, maxZ } = course.bounds
  const veg = course.hole.conditions.vegetation,
    high = detail !== 'low'
  const map = radialTexture([
    [0, '#ffffee'],
    [0.18, '#ffb93eb4'],
    [1, '#ff950000'],
  ])
  function toro(p: Point) {
    const stone = '#83786f'
    garden.put('taper', place(p, 0, 0.52), 0.29, 1.04, 0.29, stone)
    garden.put('box', place(p, 0, 0.1), 0.6, 0.15, 0.6, '#666058')
    garden.put('box', place(p, 0, 1.08), 0.67, 0.17, 0.67, stone)
    garden.put('box', place(p, 0, 1.36), 0.425, 0.42, 0.425, '#ffc359')
    for (let j = 0; j < 4; j++)
      garden.put('rod', offset(p, 45 + j * 90, 0.305, 0, 1.35), 0.087, 0.39, 0.087, stone)
    garden.put('box', place(p, 0, 1.58), 0.79, 0.084, 0.79, stone)
    garden.put('cone', place(p, 0, 1.71), 0.91, 0.37, 0.91, '#59564f')
    garden.put('orb', place(p, 0, 1.98), 0.22, 0.31, 0.22, '#686459')
    const light = glow(map, place(p, 0, 1.39, 0.24), '#ffbc5f', 1.8)
    light.material.opacity = 0.58 * course.hole.conditions.lights
    group.add(light)
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 34; i++) {
      const x = side < 0 ? minX - 2.25 - rnd() : maxX + 2.25 + rnd()
      const q = point(x, -0.97, minZ - 4 + i * 0.92)
      boulder(garden, q, 1.57 + rnd() * 1.25, rnd, '#6a665e')
      if (i % 9 === 2) toro(place(q, 0, 0.78))
      if (veg > 0) clump(garden, place(q, 0, 0.68), 0.84 + rnd() * 0.51, rnd, '#658932')
      for (let j = 0; j < (high ? 2.75 : 1.04) * veg; j++)
        bamboo(stalks, place(q, side * (0.29 + 3.34 * rnd())), 5 + 9 * rnd(), rnd)
    }
    const edge = side > 0 ? maxX + 4.4 : minX - 4.4
    forest.put('box', point(edge + side * 22, -0.62, -9), 45, 0.88, 57, '#5d783d')
  }
  for (let i = 0; i < (high ? 185 : 89) * veg; i++) {
    const z = i % 3 === 0 ? maxZ + 3 + rnd() * 10.33 : minZ - 3 - rnd() * 9.45
    const p = point(-13 + 26 * rnd(), -0.96, z)
    bamboo(forest, p, 5 + 11 * rnd(), rnd)
    if (i % 3 === 0)
      forest.put(
        'leaf',
        place(p, 0, 6.67),
        6.74,
        2.1,
        5.23,
        tint('#47804a', 0.51 + 0.7 * rnd()),
        rnd() * 3,
      )
  }
  for (let i = 0; i < 51 * veg; i++) {
    const s = i % 2 ? 1 : -1
    const p = point(
      s > 0 ? maxX + rnd() * 1.41 : minX - rnd() * 1.43,
      WATER + 0.048,
      minZ + (maxZ - minZ) * rnd(),
    )
    garden.put('round', p, 0.28, 0.018, 0.28, tint('#739943', 0.62 + rnd() * 0.54))
    if (i % 3 === 0)
      for (let k = 0; k < 6; k++)
        garden.put(
          'leaf',
          offset(p, 60 * k, 0.045, 0, 0.046),
          0.064,
          0.079,
          0.12,
          k % 2 ? '#f79db0' : '#fff3cf',
          k * 1.047,
        )
  }
  const gate = point((minX + maxX) / 2, -1, minZ - 2.75)
  for (const s of [-1, 1]) {
    garden.put('taper', place(gate, s * 2.18, 2.77), 0.43, 5.58, 0.43, '#c23b20')
    garden.put('rod', place(gate, s * 2.18, 0.52), 0.47, 1.08, 0.47, '#413634')
  }
  garden.put('box', place(gate, 0, 4.38), 5.87, 0.31, 0.31, '#af391e')
  garden.put('box', place(gate, 0, 5.37), 7.04, 0.39, 0.55, '#c04526')
  garden.put('box', place(gate, 0, 5.65), 7.27, 0.23, 0.74, '#292d31')
  garden.put('box', place(gate, 0, 4.91), 0.45, 0.99, 0.33, '#433034')
  const school = Array.from({ length: high ? 9 : 5 }, (_, i) => koi(i))
  const leaves = new T.InstancedMesh(
    new T.IcosahedronGeometry(0.065, 0),
    new T.MeshLambertMaterial(),
    Math.floor((high ? 78 : 35) * veg),
  )
  for (let i = 0; i < leaves.count; i++)
    leaves.setColorAt(i, tint(i % 3 === 0 ? '#ff8b38' : '#debb43', 0.65 + rnd() * 0.75))
  leaves.frustumCulled = false
  const obj = new T.Object3D(),
    grove = stalks.build()
  group.add(forest.build(false), garden.build(), grove, ...school, leaves)
  return {
    group,
    update(t) {
      const sec = t.reduced ? 0 : t.seconds
      grove.rotation.z = Math.sin(sec * 1.28) * t.wind.x * 0.008
      school.forEach((g, i) => {
        const a = i * 6.38 + 0.364 * sec
        const sign = i % 2 ? 1 : -1
        g.position.set(
          (sign > 0 ? maxX + 0.9 : minX - 0.9) + 0.54 * Math.sin(a),
          WATER + 0.038,
          -3.22 - i * 1.26 + 2.11 * Math.cos(a),
        )
        g.rotation.y =
          Math.atan2(-0.54 * Math.cos(a), 2.11 * Math.sin(a)) + 0.065 * Math.sin(sec * 5 + i)
      })
      for (let i = 0; i < leaves.count; i++) {
        const v = (i * 1.31 + sec * 0.64) % 8.2
        obj.position.set(
          ((i * 3.153) % 10) - 5 + 0.82 * Math.sin(i + sec) + 0.24 * t.wind.x * v,
          7.36 - v,
          2 - ((i * 3.618) % 22) + 0.54 * Math.cos(i + sec * 1.342),
        )
        obj.rotation.set(i + 0.68 * sec, i + 0.83 * sec, i + sec * 1.67)
        obj.scale.set(0.73, 0.097, 1.48)
        obj.updateMatrix()
        leaves.setMatrixAt(i, obj.matrix)
      }
      leaves.instanceMatrix.needsUpdate = true
    },
  }
}
