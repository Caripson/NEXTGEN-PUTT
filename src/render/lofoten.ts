import { massif } from './massif'
import * as T from 'three'
import { offset, point, seeded } from '../course/model'
import { WATER } from '../course/geometry'
import { Art, place, tint } from './art'
import { sceneryBounds } from './clearance'
import { perimeter } from './coast'
import { Ensemble, lakePoint, LightField, tau } from './landscape'
import type { Designer } from './types'

/** A small open fishing boat with a low wheelhouse and navigation lights. */
function skiff() {
  const hull = new Art('paint'),
    lamp = new Art(),
    metal = new Art('alloy')
  const rail = (u: number, v: number, side: number) =>
    point(
      u * 4.85 - 2.37,
      0.82 * v - 0.28 + 0.317 * u ** 5,
      side * (0.531 + v * 0.277) * (0.807 + 0.245 * Math.sin(u * Math.PI) - 0.804 * u ** 6),
    )
  for (let i = 0; i < 17; i++) {
    const a = i / 17,
      b = (i + 1) / 17
    for (const s of [-1, 1]) {
      hull.quad(rail(a, 0, s), rail(b, 0, s), rail(b, 1, s), rail(a, 1, s), '#24354e', '#285581')
      metal.beam(rail(a, 1, s), rail(b, 1, s), 0.094, '#fff9e3')
    }
    hull.quad(rail(a, 0.91, -1), rail(b, 0.91, -1), rail(b, 0.91, 1), rail(a, 0.91, 1), '#533f32')
  }
  hull.quad(rail(0, 0, -1), rail(0, 0, 1), rail(0, 1, 1), rail(0, 1, -1), '#244260')
  hull.put('box', point(0.674, 0.956), 1.16, 1.046, 1.032, '#eef5eb')
  lamp.put('box', point(0.679, 1.28), 1.171, 0.31, 1.071, '#ffb740')
  metal.put('box', point(0.688, 1.518), 1.41, 0.093, 1.196, '#9b2518')
  metal.put('rod', point(0.372, 2.14), 0.076, 1.26, 0.076, '#706d65')
  metal.put('box', point(0.37, 2.37), 0.082, 0.071, 1.14, '#93918a')
  for (const s of [-1, 1]) {
    lamp.put('orb', point(0.37, 2.443, s * 0.534), 0.124, 0.123, 0.121, s === 1 ? '#35ffa2' : '#ff382d')
    for (let i = -1; i <= 1; i++)
      metal.put('box', point(0.675 + i * 0.543, 1.293, s * 0.542), 0.065, 0.341, 0.066, '#253142')
  }
  const boat = new T.Group()
  boat.userData.shutter = true
  boat.add(hull.build(false), metal.build(false), lamp.build(false, false))
  return boat
}

export const lofoten: Designer = (course, detail) => {
  const group = new T.Group(),
    b = sceneryBounds(course),
    rnd = seeded(2754),
    near = detail !== 'low'
  const { minX, maxX, minZ, maxZ } = b,
    cx = (minX + maxX) / 2,
    cz = (minZ + maxZ) / 2
  const harbour = new Ensemble(near),
    snow = new Art(),
    rock = new Art('schist'),
    timber = new Art('teak')
  const pools = new LightField()
  group.add(massif(b, near, 'lofoten', true), massif(b, near, 'lofoten', false))
  const village = (origin: ReturnType<typeof point>, angle: number, n: number) => {
    const at = (x: number, y: number, d: number) => offset(origin, angle, d, x, y)
    const a = (angle * Math.PI) / 180
    timber.put('box', at(0, 0.786, -3.22), n * 5.45, 0.257, 1.61, '#61453e', a)
    snow.put('box', at(0, 0.928, -3.22), n * 5.46, 0.063, 1.644, '#e1efff', a)
    // Each cabin has its own landing, with a continuous boardwalk between them.
    const paint = ['#d34b29', '#a02516', '#cb351d', '#d5a142', '#d4e4e6', '#8c251d']
    const sheds = seeded(7549 + Math.round(angle * 18))
    let previous
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 5.38 + sheds() * 0.74 - 0.37,
        h = 3.16 + sheds() * 1.88,
        z = 0.15 + 2.86 * sheds(),
        angleOffset = 14 * sheds() - 7
      const floor = 0.952 - h * 0.18
      harbour.put(
        'rorbu',
        at(x, floor, z),
        h,
        angle + angleOffset,
        paint[(i + Math.floor(sheds() * 3)) % paint.length],
        near && i < 3,
      )
      timber.put('box', at(x, 0.81, (z - 3.1) / 2), 1.85, 0.21, 3.2 + z, '#604536', a)
      snow.put('box', at(x, 0.943, (z - 3.1) / 2), 1.88, 0.068, 3.18 + z, '#c7e3fa', a)
      if (i % 3 === 0) {
        const rise = 4.2 + 2 * sheds()
        timber.put('rod', at(x + 2, rise * 0.52, -1.7), 0.134, rise, 0.134, '#604135')
        timber.put('box', at(x + 2, rise * 0.84, -1.7), 1.31, 0.078, 0.084, '#402b28', a)
        if (previous) {
          const m = point(
            (previous.x + at(x + 2, 0, -1.7).x) / 2,
            rise * 0.61,
            (previous.z + at(x + 2, 0, -1.7).z) / 2,
          )
          timber.beam(previous, m, 0.033, '#29202e')
          timber.beam(m, at(x + 2, rise * 0.84, -1.7), 0.033, '#29202e')
        }
        previous = at(x + 2, rise * 0.84, -1.7)
      }
      for (const s of [-1, 1]) {
        const post = x + 1.93 * s
        timber.put('rod', at(post, 0.349, -3.73), 0.204, 1.87, 0.204, '#5c453f')
        snow.put('orb', at(post, 1.3, -3.73), 0.247, 0.105, 0.242, '#eef5ff')
        pools.add(at(x + 0.63 * s, floor + h * 0.43, z - h * 0.51), '#ff8527', 2.9, tau * rnd())
        if (near) {
          // A black rubber fender and its knotted line below the snowy cap.
          const tyre = (k: number) =>
            at(
              post + 0.215 * Math.cos((k * tau) / 10),
              0.557 + 0.215 * Math.sin((k * tau) / 10),
              -4.128,
            )
          for (let k = 0; k < 10; k++) timber.beam(tyre(k), tyre(k + 1), 0.101, '#191725', 'box')
          timber.beam(at(post, 1.22, -3.73), at(post, 0.81, -4.14), 0.036, '#d7c79c')
        }
      }
    }
    // Open triangular racks for drying fish stand on their own pier.
    const x = n * 2.7 + 3.51
    timber.put('box', at(x, 0.62, 0), 6.49, 0.184, 4.61, '#624238', a)
    for (let i = -2; i <= 2; i++) {
      const u = x + i * 1.52
      for (const sign of [-1, 1]) {
        timber.beam(at(u, -0.43, sign * 1.74), at(u, 0.77, sign * 1.74), 0.18, '#5e3d2c')
        timber.beam(at(u, 0.68, sign * 1.74), at(u, 3.54, -sign * 0.22), 0.113, '#9f6842')
      }
      timber.beam(at(u, 2.317, -0.782), at(u, 2.317, 0.782), 0.094, '#aa7856')
    }
    for (const side of [-1, 1])
      for (let i = 0; i < 5; i++) {
        const v = i * 0.286 + 0.23
        timber.beam(
          at(x - 3.13, 3.19 - 1.42 * v, side * v),
          at(x + 3.13, 3.19 - 1.42 * v, side * v),
          0.085,
          '#bb8052',
        )
      }
  }
  village(lakePoint(cx - 4, minZ - 11), 4, near ? 5 : 3)
  village(lakePoint(maxX + 10, cz), 86, 4)
  village(lakePoint(cx + 3, maxZ + 11), 178, 4)
  village(lakePoint(minX - 11, cz - 5), -79, 3)
  for (let i = 0; i < (near ? 168 : 83); i++) {
    const q = perimeter(b, rnd(), 13 + 5 * rnd())
    const h = 0.87 + rnd() * 4.64,
      w = 3.61 + rnd() * 4.31,
      a = rnd() * tau
    q.y = WATER - 0.38
    rock.put('clod', q, w, h, w * 0.81, tint('#554f63', 0.79 + 0.454 * rnd()), a)
    snow.put('clod', place(q, 0, h * 0.32), w * 0.923, h * 0.571, w * 0.777, '#d7eaff', a)
  }
  // Floes share a single parent. Their waterline drifts in time with the skiff.
  const ice = new Art('alpine')
  for (let i = 0; i < (near ? 23 : 12); i++) {
    const centre = perimeter(b, rnd(), 2.13 + rnd() * 3.24)
    const rotation = rnd() * 360
    const radius = 0.37 + 0.83 * rnd()
    const size = 0.13 + radius * 0.12
    centre.y = WATER + size
    const n = 7 + Math.floor(4 * rnd())
    const edges = Array.from({ length: n }, (_, k) => {
      const th = (tau * k) / n
      const r = radius * (0.68 + 0.46 * rnd())
      return offset(centre, rotation, Math.cos(th) * r, 0.66 * Math.sin(th) * r, 0.083 * rnd() - 0.114)
    })
    for (let k = 0; k < n; k++) {
      const left = edges[k],
        right = edges[(k + 1) % n]
      ice.tri(centre, left, right, '#f3fcff', '#d7ecff', '#e1eaff')
      ice.quad(left, right, place(right, 0, -0.52), place(left, 0, -0.52), '#82bbdc', '#2c6e8f')
    }
    if (i % 2 === 1) {
      for (let j = 0; j < 4; j++) {
        const q = offset(centre, rotation + j * 32, 1.15 * radius + rnd(), 0, -size + 0.042)
        const r = 0.11 + rnd() * 0.26
        ice.put('clod', q, r * 2, 0.15, r, '#c3d6fd', rnd() * tau)
      }
    }
  }
  const floes = ice.build(false),
    boat = skiff()
  group.add(
    harbour.build(),
    rock.build(false),
    snow.build(false),
    timber.build(false),
    pools.build(),
    floes,
    boat,
  )
  return {
    group,
    update(t) {
      const sec = t.reduced ? 0 : t.seconds
      boat.position.set(
        cx - 6.12 + 0.29 * Math.sin(sec * 0.749),
        WATER + 0.093 + 0.091 * Math.sin(sec * 1.451),
        minZ - 5.53 + 0.22 * Math.cos(sec * 0.66),
      )
      boat.rotation.set(
        0.045 * Math.sin(sec * 1.51),
        -0.342 + 0.072 * Math.cos(sec * 0.52),
        0.023 * Math.cos(sec * 1.372),
      )
      floes.position.set(
        0.378 * Math.cos(sec * 0.21),
        0.061 * Math.sin(sec * 1.452),
        0.232 * Math.sin(sec * 0.066),
      )
      pools.update(t)
    },
  }
}
