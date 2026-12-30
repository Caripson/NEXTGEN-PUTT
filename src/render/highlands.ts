import { massif } from './massif'
import * as T from 'three'
import { DEG, clamp, offset, part, point, seeded } from '../course/model'
import { WATER } from '../course/geometry'
import { Art, glow, place, radialTexture, tint } from './art'
import { sceneryBounds } from './clearance'
import { gulls } from './gulls'
import { Foliage } from './foliage'
import { Breakers, yacht } from './coast'
import { promontory, heather } from './bens'
import { Meadow } from './reeds'
import { beacon } from './objects/beacon'
import { architecture } from './objects/architecture'
import { batches, buildKit, local } from './objects/kit'
import type { Designer } from './types'

/** Broken headlands frame a sheltered sound. The grassy cap, ramparts, pines
 * and distant signal all take their Y from the same analytic island profile. */
export const highlands: Designer = (course, detail) => {
  const group = new T.Group(),
    seed = seeded(50017),
    near = detail !== 'low'
  const bounds = sceneryBounds(course),
    { minX, maxX, minZ, maxZ } = bounds
  const cx = (minX + maxX) / 2
  const dx = (1.38 * (maxX - minX)) / 2
  const veg = course.hole.conditions.vegetation
  const breakers = new Breakers(),
    pines = new Foliage('spruce', detail),
    grass = new Meadow('marram', near ? 'medium' : 'low')
  const rocks = new Art({ block: 'schist', clod: 'rock', rod: 'bark' }),
    keep = new Art('ashlar')
  const seaKit = batches(near)
  const clumps = [heather(true), heather(false)]
  group.add(massif(bounds, near, 'highlands', false), massif(bounds, near, 'highlands', true))
  const summit = (x: number, z: number, r: number, h: number, ruin: boolean) => {
    const { mesh, top } = promontory(point(x, WATER - 0.37, z), r, h, near)
    group.add(mesh)
    for (let j = 0; j < 49; j++) {
      const a = 2.399 * j
      const edge = top(a, 0.869),
        p = offset(edge, a / DEG, 0.021 * r, 0, WATER - edge.y)
      const w = seed() * 0.71 + 0.31
      rocks.put('clod', p, 2 * w, 1.49 * w, 1.76 * w, tint('#72767a', 0.61 + seed() * 0.47), a)
      breakers.patch(p.x, p.z, a / DEG, 3.8, 2.4)
      if (j < 29 * veg) {
        const q = top(a, 0.62 + 0.108 * seed())
        grass.add(q, 0.49 + 0.47 * seed(), 0xd8d980)
        const side = seed() < 0.27
        if (near) {
          for (let k = 0; k < 2; k++) {
            const sprig = top(a + 0.086 * seed(), 0.597 + 0.148 * seed())
            const size = 0.341 + 0.436 * seed()
            seaKit.leaves.stamp(clumps[side ? 0 : 1], sprig, size, k * 2.39)
          }
        }
      }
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
  const lens = beacon(
    local(
      seaKit,
      {
        ...part('decor', 'tower', light.x, light.z, light.y - 0.17, 13),
        decor: 'tower',
        height: 7.726,
      },
      near,
    ),
  )
  const birds = gulls(point(cx, 5.02, minZ - 7.83), Math.max(6, dx * 0.85), 3.12, near ? 5 : 3)
  group.add(birds.flock)
  const lamp = glow(
    radialTexture([
      [0, '#fffae1'],
      [0.11, '#ffd092f5'],
      [1, '#ffaf3900'],
    ]),
    offset(lens, 154, 0.818),
    '#ffedcb',
    6.5,
  )
  lamp.material.sizeAttenuation = true
  const boat = new Art({ mesh: 'cloth', rod: 'alloy', box: 'teak' })
  yacht(boat, point(), 90, 3.92, '#a43e2d')
  const sail = boat.build(false)
  sail.userData.shutter = true
  sail.userData.drifting = true
  const jetty = point(minX - 2.75, WATER - 0.046, minZ - 6.57)
  const wash = new Breakers()
  for (const s of [-1, 1]) {
    wash.patch(-0.53, s * 0.407, 1.3 * s, 2.067, 0.234)
    wash.patch(0.94, s * 0.289, -9 * s, 1.413, 0.232)
  }
  const wake = wash.build()
  wake.material.opacity = 0.54
  group.add(
    rocks.build(),
    keep.build(),

    breakers.build(),
    pines.build(),
    grass.build(),
    sail,
    wake,
    lamp,
  )
  buildKit(group, seaKit)
  return {
    group,
    update(t) {
      birds.update(t)
      seaKit.pennants.update(t)
      const sec = t.reduced ? 0 : t.seconds
      lamp.material.opacity =
        clamp(0.17 + 0.85 * Math.max(0, Math.sin(sec * 1.71)) ** 9, 0, 1) *
        (t.ambience ?? course.hole.conditions).lights
      sail.position.set(
        jetty.x + Math.sin(sec * 0.089) * (1.32 + dx * 0.126),
        jetty.y + 0.016 * Math.sin(sec * 0.98) + 0.008 * Math.cos(sec * 1.392),
        jetty.z,
      )
      sail.rotation.set(
        0.031 * Math.sin(sec * 1.62),
        0.1 + 0.023 * Math.sin(sec * 0.437),
        Math.sin(sec * 0.9) * 0.013,
      )
      wake.position.set(sail.position.x, 0, sail.position.z)
      wake.rotation.y = sail.rotation.y
    },
  }
}
