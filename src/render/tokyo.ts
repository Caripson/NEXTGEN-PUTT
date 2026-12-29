import * as T from 'three'
import { point, seeded, type Point } from '../course/model'
import { WATER } from '../course/geometry'
import { Art, place, tint } from './art'
import { perimeter } from './coast'
import { sceneryBounds, terraces } from './clearance'
import { Ensemble, LightField, tau } from './landscape'
import type { Designer } from './types'

/** Neon by the canal. Piers, overhead catenary and all six carriages
 * sample the same smooth railway curve behind the far bank. */
export const tokyo: Designer = (course, detail) => {
  const group = new T.Group(),
    near = detail !== 'low',
    rnd = seeded(91201)
  const b = sceneryBounds(course),
    { minX, maxX, minZ, maxZ } = b,
    cx = (minX + maxX) / 2,
    cz = (minZ + maxZ) / 2
  const skyline = new Art('city'),
    metal = new Art('alloy'),
    lights = new Art(),
    concrete = new Art('granite')
  const lanterns = new LightField(),
    landmarks = new Ensemble(near)
  const colors = ['#ff407c', '#20e7ff', '#fec451', '#9746fa', '#44ffcb', '#f94846']
  const high = Math.max(0, course.bounds.maxY),
    railY = high + 1.24
  const broadcaster = point(course.tee.x + 10.7, WATER, minZ - 21)
  const building = (o: Point, w: number, d: number, h: number, i: number, distant = false) => {
    const ink = tint(['#21364e', '#383459', '#294762', '#28314d', '#382c51'][i % 5], 0.7 + rnd())
    const colour = colors[i % colors.length]
    const roof = place(o, 0, h)
    skyline.put('box', place(o, 0, h * 0.5), w, h, d, ink)
    if (distant) {
      lights.put('box', roof, w + 0.07, 0.17, d + 0.07, colour)
      return
    }
    const l = 0.15 + 0.27 * rnd()
    metal.put('box', roof, w + 0.18, l, d + 0.18, '#394065')
    lights.put('box', place(roof, 0, -0.42), w + 0.13, 0.081, d + 0.13, colour)
    if (i % 4 === 0) {
      const size = 0.4 * w
      metal.put('box', place(roof, 0, size * 0.23), size, size * 0.61, size, '#262842')
      const tip = place(roof, 0, 3.8 + size)
      metal.beam(roof, tip, 0.094, '#bd8d94')
      lights.put('orb', tip, 0.162, 0.183, 0.158, '#ff314c')
      lanterns.add(tip, '#fe2351', 2.92, rnd() * tau)
    }
    for (const s of [-1, 1]) {
      const nearFace = place(o, 0, h * 0.5, s * (d / 2 + 0.045))
      const half = 0.48 * w
      if (i % 3 === 0) {
        lights.put('box', place(nearFace, half * s), 0.097, h, 0.081, colour)
        lights.put('box', place(nearFace, -half * s), 0.073, h, 0.081, colour)
      }
      if (i % 3 === 1 && near)
        for (let k = 1; k < 7; k++)
          metal.put('box', place(nearFace, (k / 7 - 0.5) * w), 0.136, h, 0.107, '#25304d')
      if (i % 5 === 1)
        for (let j = 1; j < 5; j++)
          lights.put('box', place(o, 0, h - j * 0.525), w + 0.191, 0.105, d + 0.19, tint(colour, 0.68))
    }
    if (i % 7 === 2 && h > 8) {
      const sign = place(roof, 0.29 * w, -Math.min(7, h * 0.74), d * 0.5 + 0.39)
      landmarks.put('neonSign', sign, Math.min(7, h * 0.74), 0, colour, false)
      lanterns.add(place(sign, 0, 3, 0.52), colour, 6, rnd() * tau)
    }
  }
  for (const [p, sides] of terraces(course)) {
    const o = place(p, 0, WATER - p.y, -p.length! * 0.5)
    skyline.put(
      'box',
      place(o, 0, (p.y - WATER - 0.18) / 2),
      p.width! - 0.148,
      p.y - WATER - 0.18,
      p.length! - 0.131,
      '#1f3554',
    )
    for (const s of sides) {
      const strip = place(p, s * p.width! * 0.5, 0, -p.length! * 0.5)
      lights.put('box', place(strip, 0, 0.14), 0.116, 0.024, p.length!, s < 0 ? '#62ffff' : '#fd649f')
      metal.put('box', place(strip, s * 0.096, -0.179), 0.236, 0.36, p.length!, '#223753')
      lights.put(
        'box',
        place(strip, s * 0.211, -0.241),
        0.045,
        0.056,
        p.length!,
        s < 0 ? '#16f3ff' : '#fa5ca2',
      )
    }
  }
  for (let i = 0; i < (near ? 192 : 117); i++) {
    const distant = i >= 63
    const u = distant ? rnd() : i / 63
    const p = perimeter(b, u, distant ? 32 + rnd() * 40 : 13.12 + rnd() * 15)
    p.y = WATER - 0.12
    const w = 2.83 + 5.33 * rnd(),
      d = 3.12 + 5.97 * rnd()
    if (Math.abs(p.x - broadcaster.x) < 8.6 && Math.abs(p.z - broadcaster.z) < 12) continue
    let h = 4.37 + rnd() ** 1.53 * (distant ? 39 : 28)
    if (!distant && p.z < minZ && Math.abs(p.x - cx) < 6.31) h = Math.min(13, h)
    building(p, w, d, h, i, distant)
  }
  if (!course.hole.parts.some((p) => p.decor === 'radioTower')) {
    landmarks.put('radioTower', broadcaster, 28.2, 28, '#fd3816', near)
    lanterns.add(place(broadcaster, 0, 28.2), '#ff3121', 4.17, 0.21)
  }
  // A low wall and the reflected lights of the shopfronts line the canal.
  for (let i = 0; i < 53; i++) {
    const q = perimeter(b, (i + 0.5) / 53, 10.43)
    q.y = WATER - 0.14
    if (q.z < minZ) continue
    const w = 2.7 + rnd() * 2.13,
      h = 1.84 + rnd() * 6.06
    building(q, w, w, h, i + 22, true)
    if (i % 4 === 1)
      landmarks.put(
        'neonSign',
        place(q, 0, h),
        3.12 + rnd() * 3,
        (Math.atan2(cx - q.x, q.z - cz) * 180) / Math.PI,
        colors[i % 6],
        false,
      )
  }
  const span = (maxX - minX) / 2 + 50
  const track = (x: number, y = 0, z = 0) =>
    point(cx + x, railY + y, minZ - 6.82 + 2.42 * Math.cos(x * 0.063) + z)
  for (let x = -span; x < span; x += 2) {
    concrete.beam(track(x, -0.237), track(x + 2, -0.237), 0.536, '#383d5a', 'box', 1.984)
    for (const s of [-1, 1]) {
      metal.beam(track(x, 0, 0.48 * s), track(x + 2, 0, 0.48 * s), 0.087, '#888996', 'box')
      lights.beam(
        track(x, -0.224, s * 1.01),
        track(x + 2, -0.224, s * 1.01),
        0.047,
        s === 1 ? '#ffc392' : '#ff525e',
        'box',
      )
    }
    if ((x + span) % 8 < 0.003) {
      const base = track(x)
      concrete.put('box', place(base, 0, (WATER - railY) / 2), 0.748, railY - WATER, 1.31, '#454662')
      metal.beam(track(x, 0, -0.866), track(x, 2.4, -0.866), 0.103, '#524458')
      metal.beam(track(x, 2.33, -0.866), track(x, 2.33, 0.62), 0.073, '#524458')
      metal.beam(track(x, 2.267), track(x + 8, 2.267), 0.024, '#524458')
    }
  }
  const cars = Array.from({ length: near ? 6 : 4 }, (_, i) => {
    const kit = new Ensemble(near && i === 0)
    kit.put('skyTrain', point(), 1.42, 0, '#2bf7dc')
    const car = kit.build()
    group.add(car)
    return car
  })
  const trains = lanterns.build()
  group.add(
    concrete.build(false),
    metal.build(false),
    skyline.build(false),
    lights.build(false, false),
    landmarks.build(),
    trains,
  )
  return {
    group,
    update(t) {
      const sec = t.reduced ? 0 : t.seconds
      const position = ((sec * 7.31 + span + 24) % (span * 2 + 36)) - span - 32
      for (const [i, car] of cars.entries()) {
        const x = position - i * 4.54
        car.visible = Math.abs(x) < span
        const q = track(x, 0.057)
        car.position.set(q.x, q.y, q.z)
        car.rotation.y = Math.atan(0.15246 * Math.sin(x * 0.063))
      }
      lanterns.update(t)
    },
  }
}
