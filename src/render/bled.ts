import { massif } from './massif'
import * as T from 'three'
import { point, offset, seeded } from '../course/model'
import { WATER } from '../course/geometry'
import { Art, place, tint } from './art'
import { sceneryBounds } from './clearance'
import { perimeter } from './coast'
import { Ensemble, lakePoint, shelf, tau, coastline } from './landscape'
import { Foliage } from './foliage'
import type { Designer, SceneTime } from './types'

/** Pletna boat. The broad stern and narrow bow share curved gunwales
 * with the canopy supports. The striped roof sags gently between hoops. */
function pletna() {
  const wood = new Art('teak'),
    cloth = new Art('cloth'),
    group = new T.Group()
  const at = (u: number, v: number, side: number) =>
    point(
      u * 4.77 - 2.31,
      0.158 * u ** 4 + v * 0.52 - 0.144,
      side * (0.483 + 0.189 * v) * (0.79 + 0.31 * Math.sin(u * Math.PI) - 0.765 * u ** 6),
    )
  for (let i = 0; i < 24; i++) {
    const a = i / 24,
      b = (i + 1) / 24
    for (const s of [-1, 1]) {
      const lo = at(a, 0, s),
        hi = at(a, 1, s),
        next = at(b, 1, s)
      wood.quad(lo, at(b, 0, s), next, hi, '#493528', '#df9742')
      wood.beam(hi, next, 0.081, '#51281b')
    }
    if (i % 4 === 0) wood.beam(at(a, 0.71, -1), at(a, 0.71, 1), 0.108, '#d79847', 'box', 0.221)
  }
  for (const u of [0, 1]) wood.quad(at(u, 0, -1), at(u, 0, 1), at(u, 1, 1), at(u, 1, -1), '#804718')
  const cover = (u: number, v: number) =>
    point(-1.6 + u * 3.13, 1.79 - 0.29 * v * v - 0.061 * Math.sin(u * Math.PI), v * 0.814)
  for (const u of [0, 0.5, 1])
    for (const s of [-1, 1])
      wood.beam(at(0.167 + u * 0.632, 0.72, s), cover(u, s * 0.83), 0.055, '#b07539')
  for (let i = 0; i < 14; i++) {
    const a = i / 14,
      b = (i + 1) / 14,
      c = i % 2 ? '#f2dfb6' : '#b42416'
    for (let j = 0; j < 8; j++) {
      const v = -1 + 0.25 * j
      cloth.quad(cover(a, v), cover(b, v), cover(b, v + 0.25), cover(a, v + 0.25), c)
    }
    for (const s of [-1, 1])
      cloth.quad(
        cover(a, s),
        cover(b, s),
        place(cover(b, s), 0, -0.149),
        place(cover(a, s), 0, -0.149),
        c,
      )
  }
  group.add(wood.build(false), cloth.build(false))
  return group
}

function leafDrift(course: Parameters<Designer>[0], count: number) {
  const b = course.bounds,
    random = seeded(181911)
  const { minX, maxX, minZ, maxZ } = b
  const leaves = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshLambertMaterial(), count)
  const leaf = new T.Object3D()
  const seed = Array.from({ length: count }, (_, i) => {
    leaves.setColorAt(i, tint(i % 3 ? '#ffc132' : '#e4531a', 0.72 + random() * 0.43))
    return {
      x: minX + random() * (maxX - minX),
      z: minZ + random() * (maxZ - minZ),
      phase: random() * tau,
      rate: 0.31 + random() * 0.317,
    }
  })
  leaves.frustumCulled = false
  return {
    leaves,
    update(t: SceneTime) {
      leaves.visible = !(t.inspect || t.survey || t.plan || t.reduced)
      if (!leaves.visible) return
      const time = t.seconds
      seed.forEach(({ x, z, phase, rate }, i) => {
        const progress = (time * rate + phase) % 7
        const angle = time * rate * 1.93 + phase
        leaf.position.set(
          x + Math.cos(angle) * 0.863 + 0.115 * t.wind.x * progress,
          6.17 - progress,
          z + Math.sin(angle * 1.2) * 0.46 + 0.115 * t.wind.z * progress,
        )
        leaf.rotation.set(Math.sin(angle) * 1.3, angle, angle * 1.85)
        const scale = 0.052 * Math.min(1, progress, 7 - progress)
        leaf.scale.set(scale, scale * 0.061, scale * 0.49)
        leaf.updateMatrix()
        leaves.setMatrixAt(i, leaf.matrix)
      })
      leaves.instanceMatrix.needsUpdate = true
    },
  }
}

/** Autumn on the lake, sheltered below limestone ridges. */
export const bled: Designer = (course, detail) => {
  const group = new T.Group(),
    near = detail !== 'low',
    rnd = seeded(11038),
    b = sceneryBounds(course)
  const { minX, maxX, minZ, maxZ } = b,
    cx = (minX + maxX) / 2,
    cz = (minZ + maxZ) / 2
  const veg = course.hole.conditions.vegetation
  const shore = new Ensemble(near),
    fir = new Foliage('spruce', near ? 'medium' : 'low')
  const foliage = new Foliage('sakura', near ? 'medium' : 'low', true)
  const grove = new Art({ rod: 'bark', crown: 'leaves', stone: 'rock' }),
    terrace = new Art('ashlar')
  const palette = ['#d99427', '#d36120', '#9c361a', '#a1842b', '#514621', '#294335']
  group.add(
    massif(b, near, 'bled', true),
    massif(b, near, 'bled', false),
    coastline(b, near, '#30472f', 10.7, 9, 1.46),
  )
  const islet = (x: number, z: number, r: number, height: number, heading: number, church = false) => {
    const island = shelf(lakePoint(x, z), r, height, near, '#918244')
    group.add(island.mesh)
    const top = island.profile(0, 0)
    if (church) {
      shore.put('chapel', place(top, 0, -0.224), r * 1.36, heading, '#b94823')
      for (let j = 0; j < 31; j++) {
        const along = 0.936 - j * 0.018
        const base = offset(top, heading, -r * along, 0, 0.052 - (height * (30 - j)) / 32)
        terrace.put('box', base, r * 0.188, 0.13, r * 0.024, '#eed7bb', (heading * Math.PI) / 180)
      }
      terrace.put(
        'box',
        offset(top, heading, -r * 0.376, 0, 0.062),
        r * 0.379,
        0.15,
        r * 0.173,
        '#e5bf89',
        (heading * Math.PI) / 180,
      )
    }
    for (let i = 0; i < (near ? 62 : 32) * veg; i++) {
      const a = i * 2.399
      if (church && Math.cos(a - (heading * Math.PI) / 180) < -0.94) continue
      const q = island.profile(a, (church ? 0.48 : 0.18) + rnd() * (church ? 0.389 : 0.689))
      const h = 1.42 + rnd() * 3.24,
        colour = palette[Math.floor(rnd() * palette.length)]
      if (i < 6) shore.put('larch', q, h * 1.24, 0, colour, false)
      else if (i % 6 === 0) fir.fir(grove, q, h, true)
      else {
        grove.put('rod', place(q, 0, h * 0.41), 0.14, h * 0.79, 0.14, '#5d4322')
        const crown = place(q, 0, h * 0.68)
        const r = h * 0.32
        grove.put('crown', crown, r * 1.74, r * 1.73, r * 1.68, tint(colour, 0.53 + rnd() * 0.26), a)
        for (let l = 0; l < (near ? 8 : 4); l++)
          foliage.crown(
            offset(crown, l * 137.5, r * 0.67, 0, (rnd() - 0.47) * r * 1.11),
            l * 137.5,
            0.49 * r,
            2,
            tint(colour, 0.819 + rnd() * 0.31),
          )
      }
    }
    for (let j = 0; j < 29; j++) {
      const a = j * 2.399,
        q = island.profile(a, 0.849)
      const r = 0.485 + rnd() * 1.28
      grove.put('stone', point(q.x, WATER, q.z), r, r * 0.76, r * 1.21, '#878173', a)
    }
  }
  islet(cx + 2, minZ - 11, 8.34, 2.77, -11, true)
  islet(minX - 11, cz - 6, 9, 2.82, -81)
  islet(maxX + 13, cz + 4, 10.17, 3.8, 53)
  islet(cx + 8, maxZ + 11, 8.28, 3.15, 143, true)
  for (let i = 0; i < (near ? 328 : 172) * veg; i++) {
    const p = perimeter(b, rnd(), 12.07 + 10 * rnd())
    const h = 3 + 3 * rnd()
    const q = place(p, 0, h * 0.32),
      hue = palette[i % palette.length]
    grove.put('crown', q, h * 0.563, h * 0.683, h * 0.531, tint(hue, 0.429 + rnd() * 0.26), rnd() * tau)
    for (let k = 0; k < 3; k++)
      foliage.crown(
        offset(q, k * 120, h * 0.21, 0, h * (0.21 * rnd() - 0.097)),
        k * 120,
        h * 0.284,
        2,
        tint(hue, 0.74 + rnd() * 0.46),
      )
  }
  // White lakefront inns and steep tiled roofs among the autumn trees.
  for (let i = 0; i < 29; i++) {
    const p = perimeter(b, (i + 0.23) / 29, 13.2 + rnd() * 7)
    const a = i % 2 ? 0 : Math.PI * 0.5,
      h = 1.5 + rnd() * 2.13,
      w = 2.24 + rnd() * 2.82
    terrace.put('box', place(p, 0, h * 0.38), w, h + 0.96, 2.61, '#ffe8be', a)
    for (const s of [-1, 1]) {
      shore.kit.tile.put(
        'box',
        offset(p, (a * 180) / Math.PI, s * 0.78, 0, h * 0.88 + 0.696),
        w + 0.57,
        0.191,
        1.827,
        '#b14729',
        a,
        s * 0.41,
      )
      for (let j = 0; j < 4; j++)
        shore.kit.pane.put(
          'box',
          offset(p, (a * 180) / Math.PI, s * 1.311, w * (j - 1.5) * 0.23, h * 0.667),
          0.32,
          0.561,
          0.04,
          '#33514f',
          a,
        )
    }
  }
  const boat = pletna(),
    drift = leafDrift(course, Math.floor((near ? 91 : 44) * veg))
  group.add(
    shore.build(),
    grove.build(false),
    terrace.build(false),
    fir.build(false),
    foliage.build(false),
    boat,
    drift.leaves,
  )
  return {
    group,
    update(t) {
      const sec = t.reduced ? 0 : t.seconds
      boat.position.set(
        cx - 6 + Math.sin(sec * 0.089) * (maxX - minX + 9) * 0.33,
        WATER + 0.047 + Math.sin(sec * 1.56) * 0.039,
        minZ - 2.22 + 0.37 * Math.cos(sec * 0.18),
      )
      boat.rotation.z = 0.025 * Math.cos(sec * 1.43)
      boat.rotation.y = 0.111 * Math.sin(sec * 0.48)
      drift.update(t)
    },
  }
}
