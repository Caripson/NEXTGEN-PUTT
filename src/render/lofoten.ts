import { fishingBoat } from './objects/fishing'
import { Glacier } from './objects/ice'
import { massif } from './massif'
import * as T from 'three'
import { offset, point, seeded } from '../course/model'
import { WATER } from '../course/geometry'
import { Art, tint } from './art'
import { sceneryBounds } from './clearance'
import { perimeter } from './coast'
import { Ensemble, lakePoint, LightField, tau } from './landscape'
import type { Designer } from './types'

export const lofoten: Designer = (course, detail) => {
  const group = new T.Group(),
    b = sceneryBounds(course),
    rnd = seeded(2754),
    near = detail !== 'low'
  const { minX, maxX, minZ, maxZ } = b,
    cx = (minX + maxX) / 2,
    cz = (minZ + maxZ) / 2
  const harbour = new Ensemble(near),
    snow = new Art('snow'),
    rock = new Art('alpine'),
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
    // Let snow settle on the actual ledges. A second, displaced copy
    // of the rock looked detached from it and doubled the triangles.
    rock.put('clod', q, w, h * 1.16, w * 0.81, tint('#675f72', 0.79 + 0.454 * rnd()), a)
  }
  // Drift ice is thinner and more sheltered than the nearby outcrops.
  // Three shoals ride different parts of the swell, all clear of the hull.
  const shoals = [new Glacier(), new Glacier(), new Glacier()]
  const drift = seeded(1814)
  const berth = point(cx - 6.12, WATER, minZ - 5.53)
  for (let i = 0; i < (near ? 25 : 13); i++) {
    const centre = perimeter(b, drift(), 2.12 + drift() * 2.36)
    if (Math.hypot(centre.x - berth.x, centre.z - berth.z) < 4.05) continue
    centre.y = WATER
    const yaw = drift() * 360
    const radius = 0.49 + 1.28 * drift() ** 1.53
    const floe = (q: ReturnType<typeof point>, r: number) => {
      shoals[i % 3].add(
        (x, y, z) => offset(q, yaw, z * r, x * r, y * (0.099 + 0.171 * r)),
        drift,
        '#83bdcf',
        false,
        false,
        true,
      )
    }
    floe(centre, radius)
    if (i % 2)
      for (let k = 0; k < 3; k++) {
        const fragment = offset(centre, yaw + k * 46, radius * 0.98 + 0.47 * drift())
        floe(fragment, 0.097 + 0.32 * drift())
      }
  }
  const floes = shoals.map((ice) => {
    const mesh = ice.build(false)
    mesh.userData.drifting = true
    return mesh
  })
  const { boat, vessel } = fishingBoat(near)
  group.add(
    harbour.build(),
    rock.build(false),
    snow.build(false),
    timber.build(false),
    pools.build(),
    ...floes,
    vessel,
  )
  return {
    group,
    update(t) {
      const sec = t.reduced ? 0 : t.seconds
      const bob = Math.sin(sec * 0.98 + 0.26) * 0.018 + Math.sin(sec * 1.392) * 0.009
      vessel.position.set(
        berth.x + 0.124 * Math.sin(sec * 0.274) + 0.039 * Math.cos(sec * 0.56),
        WATER,
        berth.z + 0.085 * Math.cos(sec * 0.327),
      )
      vessel.rotation.y = -0.326 + 0.034 * Math.cos(sec * 0.37)
      boat.position.y = bob
      boat.rotation.set(
        0.025 * Math.sin(sec * 1.368) + 0.012 * Math.cos(sec * 1.143),
        0,
        0.013 * Math.cos(sec * 0.96) + 0.007 * Math.sin(sec * 1.42),
      )
      for (const [i, raft] of floes.entries()) {
        const phase = i * 2.35
        raft.position.set(
          0.124 * Math.cos(sec * 0.137 + phase),
          0.014 * Math.sin(sec * 0.98 + phase) + 0.008 * Math.cos(sec * 1.392 - phase),
          0.094 * Math.sin(sec * 0.091 - phase),
        )
      }
      pools.update(t)
    },
  }
}
