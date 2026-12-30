import * as T from 'three'
import {
  cellAt,
  floorAt,
  nearestOnWall,
  patchAt,
  planeY,
  R,
  visitCells,
  type Course,
  type Face,
} from '../../course/geometry'
import { distance, point, seeded } from '../../course/model'
import { inSweep } from '../../course/sweep'
import type { petalFlight } from '../../simulation/petals'
import { HZ } from '../../simulation/world'
import { petalShape } from '../objects/petal'
import { covered } from './cover'
import { drift, type fallingPlant } from './local'

type Plant = NonNullable<ReturnType<typeof fallingPlant>>
export type LandingSite = Parameters<typeof petalFlight>[0] & { tilt?: T.Quaternion }

// Half width, darker heart and sunlit margin. Length, speed and wind
// response follow the same species as the high airborne field.
const blades = {
  cherry: [0.013, '#f56183', '#fff1ef'],
  swash: [0.009, '#b6793a', '#fff1b7'],
  birch: [0.014, '#859b27', '#ffd349'],
  down: [0.019, '#bf9351', '#fffade'],
  bracts: [0.03, '#d51051', '#ff9281'],
  lagoon: [0.017, '#6d8316', '#eaba46'],
  maple: [0.042, '#c3330b', '#ffb52e'],
  heather: [0.008, '#923d5d', '#edbf7e'],
  ipe: [0.03, '#ef7d0f', '#fff17b'],
} as const

/** A thin folded blade, not a billboard. Local +Z points away from
 * the playing surface. The folded ridge stays clear of the turf. */
export function landingBlade(plant: Plant) {
  const [width, heart, margin] = blades[plant]
  const [, , speed, drag, radius] =
    plant === 'cherry'
      ? [0, 0, 0.45, 0.26, 0.021]
      : plant === 'swash'
        ? [0, 0, 0.204, 0.571, 0.036]
        : plant === 'lagoon'
          ? [0, 0, 0.513, 0.196, 0.041]
          : drift[plant]
  const shape = new T.BufferGeometry()
  if (plant === 'cherry') petalShape(shape)
  else {
    // Cross sections along the midrib. The maple has paired pointed
    // lobes, down has a long stem, and flower bracts flare at the tip.
    const rows =
      plant === 'maple'
        ? [
            [-1, 0.035],
            [-0.46, 0.06],
            [-0.38, 0.77],
            [-0.16, 0.51],
            [0.18, 1],
            [0.24, 0.45],
            [0.61, 0.63],
            [0.65, 0.23],
            [1, 0.015],
          ]
        : plant === 'down'
          ? [
              [-1, 0.07],
              [-0.18, 0.05],
              [0.47, 1],
              [0.79, 0.58],
              [0.84, 0.03],
            ]
          : plant === 'bracts' || plant === 'ipe'
            ? [
                [-1, 0.06],
                [-0.4, 0.41],
                [0.24, 1],
                [0.68, 0.87],
                [0.94, 0.29],
              ]
            : [
                [-1, 0.04],
                [-0.48, 0.65],
                [-0.08, 1],
                [0.44, 0.68],
                [1, 0.02],
              ]
    const vertices: number[] = [],
      indices: number[] = []
    for (const [i, [y, span]] of rows.entries()) {
      for (const side of [-1, 0, 1]) {
        const curl = 0.002 * (y * y + span * Math.abs(side) * 1.6 - 1)
        vertices.push(side * span * width, y * radius, curl)
        const k = vertices.length / 3 - 1
        if (i && side !== -1) indices.push(k - 4, k - 3, k - 1, k - 1, k - 3, k)
      }
    }
    shape.setIndex(indices)
    shape.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    shape.computeVertexNormals()
  }
  const pos = shape.getAttribute('position')
  const colours = new T.BufferAttribute(new Float32Array(pos.count * 3), 3)
  const base = new T.Color(heart),
    rim = new T.Color(margin)
  for (let i = 0; i < pos.count; i++) {
    const colour = base
      .clone()
      .lerp(rim, (pos.getY(i) / radius + 1) * 0.37 + (Math.abs(pos.getX(i)) / width) * 0.19)
    colours.setXYZ(i, colour.r, colour.g, colour.b)
  }
  shape.setAttribute('color', colours)
  return { shape, width, radius, speed, drag }
}

const area = ({ a, b, c }: Face) => Math.abs((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)) / 2
const up = new T.Vector3(0, 1, 0)

/** Project nearby upper decks onto the lane once. Wind is free to turn
 * inside this radius without a leaf descending through a bridge. */
export function flightRoom(c: Course, p: LandingSite, radius: number) {
  const { x, y, z } = p
  const origin = new T.Vector3(x, 0, z),
    near = new T.Vector3()
  const tri = new T.Triangle()
  let room = 3
  visitCells(c, point(x - room, y, z - room), point(x + room, y, z + room), ({ faces }) => {
    for (const f of faces) {
      if (Math.max(f.a.y, f.b.y, f.c.y) <= y) continue
      tri.a.set(f.a.x, 0, f.a.z)
      tri.b.set(f.b.x, 0, f.b.z)
      tri.c.set(f.c.x, 0, f.c.z)
      tri.closestPointToPoint(origin, near)
      const gap = near.distanceTo(origin)
      if (planeY(f, near.x, near.z) > y + 0.6 * gap + 0.001)
        room = Math.min(room, Math.max(0, gap - radius * 1.4))
    }
  })
  return room
}

/** Decorative only. Keep the physics field separate so older replays
 * and courses without petal drag never acquire new rolling resistance. */
export function leafSites(c: Course, radius: number) {
  const env = c.hole.conditions
  const faces = c.faces.filter((f) => !f.roof && f.surface !== 'sand' && Math.hypot(f.dx, f.dz) < 0.6)
  const density = Math.min(
    env.weather === 'petals' ? 1.36 : env.vegetation * 0.94,
    96 / faces.reduce((sum, f) => sum + area(f), 0),
  )
  const rand = seeded(8157)
  const sites: LandingSite[] = []
  let samples = 0.5
  for (const f of faces) {
    samples += area(f) * density
    for (; samples >= 1; samples--) {
      const u = Math.sqrt(rand()),
        v = rand() * u
      const { a, b, c: d } = f
      const x = a.x + (u - v) * (b.x - a.x) + v * (d.x - a.x)
      const z = a.z + (u - v) * (b.z - a.z) + v * (d.z - a.z)
      const y = planeY(f, x, z)
      const at = point(x, y, z),
        reach = radius * 1.35
      if (
        distance(at, c.tee) < 0.72 ||
        distance(at, c.cup) < 0.48 ||
        inSweep(c, point(x, y + R, z), reach)
      )
        continue
      if (sites.some((p) => distance(p, at) < reach * 2)) continue
      if (cellAt(c, x, z)?.walls.some((w) => distance(nearestOnWall(w, x, z), at) < w.radius + reach))
        continue
      // Check the whole footprint against seams, water, roofs and
      // sloped decks. A horizontal disc on a bank would flicker or float.
      const clear = (u: number, v: number) => {
        const top = floorAt(c, u, v)
        const h = planeY(f, u, v)
        return (
          top &&
          Math.abs(planeY(top, u, v) - h) < 0.0008 &&
          !covered(c, u, h, v) &&
          !patchAt(c, u, h, v)
        )
      }
      if (
        !clear(x, z) ||
        !clear(x - reach, z) ||
        !clear(x + reach, z) ||
        !clear(x, z - reach) ||
        !clear(x, z + reach)
      )
        continue
      const period = Math.round(HZ * (9 + rand() * 7))
      sites.push({
        ...at,
        period,
        phase: Math.floor(rand() * period),
        turn: rand() * 2 * Math.PI,
        size: 0.73 + rand() * 0.45,
        tilt: new T.Quaternion().setFromUnitVectors(up, new T.Vector3(-f.dx, 1, -f.dz).normalize()),
      })
    }
  }
  return sites
}
