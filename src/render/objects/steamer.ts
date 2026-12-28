import * as T from 'three'
import { clamp, point, type Point } from '../../course/model'
import { Art, tint, type Paint } from '../art'
import { Breakers } from '../coast'
import type { Wind } from '../types'
import { lifebuoy } from './lifebuoy'
import { sail } from './voyage'

const blue = '#173855',
  ivory = '#fff5db',
  trim = '#8d472c'
const edge = (t: number) => (t > 0 ? 0.317 * t ** 5 : 0.12 * t ** 6)

/** Lofted hull sections. Local +X is the bow, Y=0 the waterline. */
function section(t: number, height: number, side: number) {
  const x = t > 0 ? 4.29 * t : 3.82 * t
  const w = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t), t > 0 ? 3.9 : 8)))
  return point(
    x * (0.97 + 0.052 * height),
    height + Math.max(0, height + 0.5) * edge(t),
    side * w * (0.873 + 0.121 * height),
  )
}

function ensign(art: Art, count: number) {
  const width = count * 16
  const p = (i: number, j: number) => {
    const u = i / width,
      v = j / 10
    return point(
      -3.438 - 0.95 * u + 0.059 * v,
      2.411 - 0.59 * v - 0.14 * u,
      u * 0.103 * Math.sin(6 * u + v),
    )
  }
  for (const band of [0, 4, 6]) {
    const end = band === 0 ? 4 : band === 4 ? 6 : 10
    for (let i = 0; i < width; i++) {
      const yellow = band === 4 || (i >= 5 * count && i < 7 * count)
      art.quad(p(i, band), p(i + 1, band), p(i + 1, end), p(i, end), yellow ? '#ffcd21' : '#1466a2')
    }
  }
}

function passenger(detail: boolean, colour: Paint, moving = false) {
  const art = new Art({ rod: 'alloy', round: 'paint', box: 'paint', mesh: 'paint' })
  const windows = moving ? new Art('pane') : art
  const count = detail ? 32 : 12
  const levels = detail ? [-0.37, 0.038, 0.391, 0.49, 0.539] : [-0.37, 0.392, 0.492, 0.539]
  const colours = detail
    ? [tint(colour, 0.34), colour, '#dc7331', '#3d2321']
    : [colour, '#df6e34', '#37231e']
  for (let i = 0; i < count; i++) {
    const a = (2 * i) / count - 1,
      b = (2 * (i + 1)) / count - 1
    for (const side of [-1, 1]) {
      for (let j = 0; j < levels.length - 1; j++) {
        const h = levels[j],
          k = levels[j + 1]
        art.quad(
          section(a, h, side),
          section(b, h, side),
          section(b, k, side),
          section(a, k, side),
          tint(colours[j], 0.76),
          colours[j],
        )
      }
      if (detail && (a > 0.562 || b < -0.74)) {
        const high = 0.922
        const base = section(a, 0.538, side),
          tip = section(b, 0.538, side)
        const rail = (p: Point) => point(p.x, p.y + high - 0.54, p.z)
        if (i % 2 === 0) art.beam(base, rail(base), 0.029, ivory)
        art.beam(rail(base), rail(tip), 0.035, trim)
      }
    }
    art.quad(
      section(a, 0.539, -1),
      section(a, 0.539, 1),
      section(b, 0.539, 1),
      section(b, 0.539, -1),
      '#99613d',
    )
  }
  art.put('box', point(-0.19, 0.998), 5.583, 0.937, 1.42, ivory)
  art.put('box', point(-0.19, 1.468), 5.932, 0.129, 1.683, ivory)
  art.put('box', point(-0.19, 1.514), 5.961, 0.068, 1.719, trim)
  art.put('box', point(1.686, 1.847), 1.455, 0.631, 1.383, trim)
  art.put('box', point(1.686, 2.192), 1.72, 0.124, 1.622, ivory)
  windows.put('box', point(1.686, 1.93), 1.492, 0.328, 1.406, '#244353')
  for (const s of [-1, 1]) {
    for (let j = 0; j < 10; j++) {
      const x = -2.626 + j * 0.541
      windows.put('box', point(x, 0.994, s * 0.718), 0.414, 0.526, 0.025, '#264859')
      if (detail) {
        art.put('box', point(x, 1.103, s * 0.741), 0.434, 0.023, 0.024, '#e7d4b0')
        art.put('box', point(x, 0.996, s * 0.741), 0.022, 0.543, 0.024, '#eadcbd')
        art.put('box', point(x, 1.277, s * 0.736), 0.483, 0.027, 0.059, ivory)
        art.put('box', point(x, 1.212, s * 0.844), 0.033, 0.471, 0.033, ivory)
        art.put('box', point(x, 1.737, s * 0.834), 0.026, 0.374, 0.026, ivory)
      }
    }
    art.put('box', point(-0.19, 1.923, s * 0.834), 5.421, 0.046, 0.039, trim)
    if (!detail) {
      for (let i = 0; i < 4; i++)
        art.put('box', point(-2.87 + i * 1.791, 1.737, s * 0.834), 0.035, 0.407, 0.033, ivory)
      continue
    }
    // Deck balustrades, ventilators, glazed cabin and portholes.
    for (const x of [-2.954, 2.464]) {
      art.put('box', point(x, 1.712, s * 0.824), 0.033, 0.402, 0.036, ivory)
      if (s > 0) art.put('box', point(x, 1.914, 0), 0.044, 0.049, 1.681, trim)
    }
    art.put('box', point(-0.19, 1.761, s * 0.834), 5.384, 0.024, 0.022, ivory)
    art.put('box', point(-0.19, 1.234, s * 0.841), 5.496, 0.035, 0.037, trim)
    for (let j = 0; j < 4; j++) {
      art.put('box', point(0.958 + j * 0.488, 1.937, s * 0.718), 0.041, 0.389, 0.038, ivory)
      if (j < 2)
        art.put('box', point(2.449, 1.937, s * (0.184 + 0.46 * (j % 2))), 0.046, 0.39, 0.047, ivory)
      art.put('box', point(1.187 + 0.341 * j, 1.928, s * 0.731), 0.021, 0.336, 0.039, ivory)
    }
    for (let i = 0; i < 9; i++) {
      const t = (i - 4.3) * 0.131
      const w = section(t, 0.207, s)
      const theta = -s * t ** 3 * 0.62
      art.put('rod', w, 0.174, 0.074, 0.174, ivory, theta, Math.PI * 0.5)
      art.put('rod', w, 0.116, 0.087, 0.116, '#172a32', theta, Math.PI * 0.5)
    }
    art.beam(point(0.45, 3.664), point(2.356, 2.23, s * 0.662), 0.013, blue)
    art.beam(point(0.45, 3.724), point(-2.941, 1.921, s * 0.821), 0.012, blue)
    art.beam(point(0.45, 3.174), point(-0.819, 2.718, s * 0.214), 0.009, ivory)
    for (const x of [-2.19, 1.168])
      lifebuoy(art, (u, v) => point(x + u, 1.744 + v, s * 0.892), 0.187, false)
    for (let i = 0; i < 2; i++) {
      const x = -2.544 + 0.68 * i
      art.put('box', point(x, 1.672, s * 0.496), 0.291, 0.073, 0.483, trim)
      art.put('box', point(x - 0.134, 1.683, s * 0.481), 0.055, 0.282, 0.471, '#b06039', 0, 0, 0.191)
    }
    art.put('leaf', point(1.719, 2.327, s * 0.649), 0.137, 0.152, 0.172, s > 0 ? '#62b98e' : '#ff5532')
    art.put('box', point(-1.826, 1.646, s * 0.387), 1.928, 0.115, 0.335, '#754028')
  }
  // Twin band funnel, whistle and mast. Flag is curved into the apparent
  // wind on the travelling version, folded on moored copies in Studio.
  art.put('round', point(-0.63, 2.112), 0.649, 1.235, 0.649, '#efb34d', 0, 0, 0.087)
  art.put('round', point(-0.681, 2.717), 0.655, 0.194, 0.655, blue, 0, 0, 0.087)
  art.beam(point(0.465, 1.472), point(0.465, 3.735), 0.059, ivory)
  art.beam(point(-3.21, 0.502), point(-3.448, 2.513), 0.051, blue)
  if (detail) {
    art.put('round', point(-0.686, 2.821), 0.554, 0.027, 0.554, '#161e22', 0, 0, 0.087)
    art.put('round', point(-0.648, 2.447), 0.664, 0.064, 0.664, '#9b3422', 0, 0, 0.087)
    art.beam(point(-1.046, 1.551), point(-1.143, 2.832), 0.056, trim)
    art.beam(point(0.482, 3.311, -0.421), point(0.482, 3.311, 0.421), 0.054, ivory)
    art.put('rod', point(0.464, 3.617), 0.11, 0.204, 0.11, '#f2a441')
    art.put('round', point(0.462, 3.783), 0.181, 0.101, 0.181, ivory)
  }
  if (!moving) ensign(art, 1)
  return { art, windows }
}

export function moored(
  art: Art,
  p: Point,
  height: number,
  yaw: number,
  detail: boolean,
  mirror: boolean,
  colour: Paint = blue,
) {
  art.stamp(passenger(detail, colour).art, p, height / 3.84, yaw, mirror)
}

/** The ship shares the rewindable waterline wake with Krabi's long-tails. */
export function archipelago(x: number, z: number, detail: boolean) {
  const { art, windows } = passenger(detail, blue, true)
  const hull = art.build(false),
    foam = new Breakers()
  hull.add(windows.build(false))
  const cloth = new Art('cloth')
  ensign(cloth, 2)
  const flag = cloth.build(false).children[0] as T.Mesh<T.BufferGeometry>
  const vertices = flag.geometry.getAttribute('position') as T.BufferAttribute
  vertices.setUsage(T.DynamicDrawUsage)
  const original = vertices.clone()
  flag.frustumCulled = false
  hull.add(flag)
  for (const side of [-1, 1]) {
    foam.patch(0.486, side * 0.987, 0, 7.618, 0.751, 0.036)
    foam.patch(-2.782, side * 1.235, -side * 10, 3.193, 0.886, 0.029)
    foam.patch(3.683, side * 0.562, -side * 23, 2.492, 0.418, 0.051)
  }
  foam.patch(-4.879, 0, 0, 4.367, 1.621, 0.033)
  const ship = sail(hull, foam, detail, {
    xRadius: 21.3,
    depth: 9.19,
    rate: 0.0374,
    phase: -0.146,
    x,
    z: z - 23.04,
    size: 1,
    stern: 3.573,
    beam: 1.168,
  })
  ship.group.userData.drifting = true
  function update(seconds: number, wind: Wind) {
    ship.update(seconds)
    const a = ship.vessel.rotation.y
    const yaw = clamp((wind.z * Math.cos(a) + wind.x * Math.sin(a)) * 0.158, -0.682, 0.682)
    for (let i = 0; i < vertices.count; i++) {
      const v = (2.411 - original.getY(i)) / 0.59
      const u = clamp((-original.getX(i) - 3.438 + 0.059 * v) / 0.959, 0, 1)
      const phase = 2 * Math.PI * u - 5.73 * seconds + 0.82 * v
      const lift = 0.119 * Math.sin(phase) + 0.053 * Math.cos(2.451 * phase)
      vertices.setXYZ(
        i,
        original.getX(i) + 0.36 * yaw * yaw * u,
        original.getY(i) + lift * u * 0.35,
        u * (yaw + lift * clamp(wind.speed * 0.43, 0.5, 1.461)),
      )
    }
    vertices.needsUpdate = true
  }
  return { ...ship, update, flag }
}
