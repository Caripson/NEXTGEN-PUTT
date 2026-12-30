/** Mountain ranges for Lofoten, the Julian Alps and the Inner Hebrides.
 * Heights, gullies and broad, baked valley shade come from one periodic
 * surface per distance band. Every view is free to orbit the course.
 * NEXTGEN PUTT · Created by Johan Caripson */
import * as T from 'three'
import { clamp, point, seeded } from '../course/model'
import { WATER } from '../course/geometry'
import { landscapeGrid } from './coast'
import type { Bounds } from './landscape'

export type Range = 'lofoten' | 'bled' | 'highlands'
// Long ridges and valleys as seen from the centre of each play area.
// The two horizons are deliberately offset. Do not copy one ring and scale.
const outlines = {
  lofoten: [
    [
      0.25, 0.53, 0.73, 0.39, 0.67, 0.63, 0.24, 0.14, 0.41, 0.81, 0.72, 0.26, 0.49, 0.59, 0.56, 0.77,
      0.31, 0.16, 0.51, 0.63, 0.34, 0.57, 0.84, 0.48,
    ],
    [
      0.77, 0.7, 0.41, 0.52, 0.59, 0.89, 0.78, 0.47, 0.33, 0.45, 0.6, 0.81, 0.7, 0.34, 0.41, 0.7, 0.62,
      0.86, 0.92, 0.72, 0.51, 0.88, 0.41, 0.64,
    ],
  ],
  bled: [
    [
      0.36, 0.31, 0.53, 0.46, 0.67, 0.71, 0.41, 0.29, 0.23, 0.34, 0.64, 0.82, 0.59, 0.65, 0.42, 0.49,
      0.74, 0.62, 0.24, 0.39, 0.32, 0.54, 0.51, 0.37,
    ],
    [
      0.55, 0.81, 0.73, 0.64, 0.39, 0.45, 0.71, 0.83, 0.49, 0.76, 0.58, 0.47, 0.79, 0.81, 0.71, 0.63,
      0.54, 0.76, 0.55, 0.43, 0.91, 0.82, 0.71, 0.92,
    ],
  ],
  highlands: [
    [
      0.45, 0.42, 0.59, 0.6, 0.37, 0.17, 0.45, 0.7, 0.64, 0.39, 0.52, 0.55, 0.28, 0.14, 0.29, 0.56,
      0.82, 0.41, 0.06, 0.46, 0.76, 0.4, 0.18, 0.63,
    ],
    [
      0.75, 0.57, 0.51, 0.75, 0.86, 0.82, 0.55, 0.6, 0.49, 0.66, 0.68, 0.44, 0.58, 0.7, 0.75, 0.81,
      0.49, 0.305, 0.7, 0.85, 0.48, 0.61, 1.029, 0.39,
    ],
  ],
}

/** A cardinal spline keeps the tangent continuous across crest samples,
 * including the seam. The smaller rock channels use less overshoot. */
function spline(a: number, b: number, c: number, d: number, t: number, tension: number) {
  const left = tension * (c - a)
  const right = tension * (d - b)
  return b + t * (left + t * (3 * (c - b) - 2 * left - right + t * (left + right - 2 * (c - b))))
}

/** A two-dimensional noise lattice on a cylinder. The second coordinate
 * follows the water divide. No random calls in the per-vertex path. */
function relief(seed: number) {
  const rand = seeded(seed)
  const values = Float32Array.from({ length: 16384 }, () => rand() * 2 - 1)
  const cell = (x: number, y: number) => values[(x + y * 421) & 16383]
  return (u: number, y: number, n: number) => {
    const x = (u - Math.floor(u)) * n
    const a = Math.floor(x),
      b = a + 1 === n ? 0 : a + 1,
      j = Math.floor(y)
    const v = y - j,
      t = x - a
    const blend = v * v * (3 - 2 * v)
    const l = a ? a - 1 : n - 1
    const r = b + 1 === n ? 0 : b + 1
    const along = (i: number) => cell(i, j) * (1 - blend) + cell(i, j + 1) * blend
    return spline(along(l), along(a), along(b), along(r), t, 0.41)
  }
}
function spine(heights: number[], u: number) {
  const t = (u - Math.floor(u)) * heights.length
  const i = Math.floor(t),
    a = t - i
  const n = heights.length
  return spline(
    heights[(i + n - 1) % n],
    heights[i],
    heights[(i + 1) % n],
    heights[(i + 2) % n],
    a,
    0.48,
  )
}

export function massif(bounds: Bounds, detail: boolean, place: Range, far: boolean) {
  const north = place === 'lofoten',
    glen = place === 'highlands'
  const code = north ? 0 : glen ? 2 : 1,
    layer = far ? 1 : 0
  const shape = outlines[place][layer]
  const noise = relief(8603 + code * 713 + 169 * layer)
  // Spend more of each grid along the visible skyline rather than
  // behind the summit. Keep each band's triangle budget unchanged.
  const n = glen ? (detail ? 472 : 268) : detail ? (far ? 642 : 812) : far ? 286 : 351
  const rows = glen ? (detail ? 24 : 12) : detail ? (far ? 24 : 35) : far ? 11 : 17
  const high = glen ? (far ? 26.1 : 12.98) : north ? (far ? 46.7 : 31.6) : far ? 42.6 : 22.7
  const width = far ? 66 : glen ? 28 : 39
  const cx = (bounds.maxX + bounds.minX) / 2,
    cz = (bounds.maxZ + bounds.minZ) / 2
  // sqrt(2) gives even a very long custom hole room at every corner.
  const rx = (bounds.maxX - bounds.minX) * Math.SQRT1_2
  const rz = (bounds.maxZ - bounds.minZ) * Math.SQRT1_2
  const offset = far ? (glen ? 32 : 43) : glen ? 10.7 : north ? 15.7 : 14.8
  const sharp = glen ? 0.79 : north ? 1.071 : 1.065
  const cols = Array.from({ length: n }, (_, i) => {
    const u = i === 0 ? 0 : 1 - i / n
    const a = 2 * Math.PI * u
    const crest = 0.502 + 0.137 * noise(u, 8.64, 9) + 0.051 * noise(u, 4.52, 29)
    const slip = 0.0143 * noise(u, 5.29, 11) + 0.004 * noise(u, 8.9, 21)
    const shift = far ? 0.011 : -0.008
    const centre = u + shift + 0.0071 * noise(u, 2.77, 14)
    const valley = 4.31 * noise(u, -3.74, 9) + 1.28 * noise(u, -9.41, 31)
    return { centre, dx: Math.sin(a), dz: -Math.cos(a), crest, slip, valley }
  })
  const mesh = landscapeGrid(
    n,
    rows,
    (x, v) => {
      const { centre, dx, dz, crest, slip, valley } = cols[Math.round(x * n) % n]
      const below = crest - v
      const bend = noise(centre, 15.8 + 3 * v, 24)
      const flow = centre + below * slip + 0.0036 * bend + 0.0012 * noise(centre, -19.2 + 6 * v, 57)
      const path = below / (below > 0 ? crest : 1 - crest)
      const cap = glen ? 0.17 : 0.087
      const distance = (Math.sqrt(path * path + cap * cap) - cap) / (Math.sqrt(1 + cap * cap) - cap)
      const side = 1 - distance
      const face = spine(shape, flow)
      const band = noise(flow, v * 2.7 + 6.2, 46)
      const shoulder = noise(flow, -6 + v * 3.8, 73)
      const rib = 1 - Math.abs(noise(flow, 13 + v * 7, 108))
      const fold = 1 - Math.abs(noise(flow, 24 + v * 11, 189))
      const block = noise(flow + band * 0.0014, v * 21 + 3.1, 291)
      const fans = glen
        ? 0
        : below * (0.042 * noise(x, 16.3, 12) + 0.0137 * noise(x, 5.51, 7)) + 0.0025 * bend
      const chute = x - 0.012 * below * shoulder + below * slip + fans
      const gouge = Math.abs(noise(chute, v * 4.76 - 33.41, 93))
      const frost = noise(chute + fold * 0.0023, v * 14.1 + 44.7, 215)
      const flutes = (0.469 - gouge) * 0.075 + 0.031 * frost
      const crags = glen
        ? 0.044 * noise(x, 47.51, 171) + 0.019 * noise(x, 61.49, 333)
        : 0.0221 * noise(chute, 47.51 + v * 3.1, 171) + 0.0133 * noise(x, 61.49 + v * 22, 333)
      // The highest points are where two oblique spurs meet. Natural
      // talus rolls into a lower slope towards the waterline.
      const ribbing =
        0.102 * band +
        0.061 * shoulder +
        0.062 * (rib - 0.54) +
        0.034 * (fold - 0.55) +
        0.02 * block +
        flutes +
        crags * (0.18 + 0.82 * side)
      const buttress = 0.46 + 0.21 * noise(flow, 2.98, 15)
      const saddle = clamp(1 - Math.abs(below - 0.116 - 0.141 * bend) / buttress, 0, 1)
      const range = face * (1 - distance * (glen ? 0.963 : 1.26))
      const ridge = Math.max(range, face * 0.43 * saddle + 0.09 * shoulder, 0)
      const shapeHeight = (glen ? 0.59 : 0.23) * face * side + (glen ? 0.41 : 0.77) * ridge
      const toe = clamp(5.3 * side, 0, 1)
      const amount = Math.max(0, shapeHeight + sharp * ribbing * (0.41 + 0.59 * side)) * toe
      const reach =
        offset + width * v + valley + 1.34 * noise(x, 12.41, 49) + 0.427 * noise(x, 4.76, 143)
      const p = point(cx + (rx + reach) * dx, WATER - 1.42 + high * amount, cz + (rz + reach) * dz)
      // Linear data: relative altitude, local exposure and a range/layer
      // key. No material is pre-whitened here; snow settles in the shader.
      return [p, new T.Color(amount, clamp(0.51 + ribbing * 2.05, 0.08, 0.91), (code * 2 + layer) / 6)]
    },
    'massif',
  )
  mesh.name = place + (far ? ' · horizon' : ' · ridge')
  const geometry = mesh.geometry
  const normal = geometry.getAttribute('normal')
  const pos = geometry.getAttribute('position'),
    color = geometry.getAttribute('color')
  // Remove single-cell spikes at the sampling limit. Never move a
  // vertex sideways, which would narrow the waterway on a custom hole.
  const line = new Float32Array(n)
  for (let j = 1; j < rows; j++) {
    const base = j * (n + 1)
    for (let i = 0; i < n; i++) line[i] = color.getX(base + i)
    for (let i = 0; i <= n; i++) {
      const h =
        0.44 * line[i % n] +
        0.22 * (line[(i + 1) % n] + line[(i + n - 1) % n]) +
        0.06 * (line[(i + 2) % n] + line[(i + n - 2) % n])
      color.setX(base + i, h)
      pos.setY(base + i, WATER - 1.42 + high * h)
    }
  }
  geometry.computeVertexNormals()
  // Shade narrow gullies even when the sun is behind the ridge. Slopes
  // are compared on opposite sides, so a planar incline stays neutral.
  const spacing = (2 * Math.PI * (offset + width * 0.5 + (rx + rz) * 0.5)) / n
  const cross = Math.max(2, Math.round(n * 0.011))
  const a = new T.Vector3(),
    b = new T.Vector3()
  for (let j = 0; j <= rows; j++) {
    const i = j * (n + 1)
    for (let k = 0; k <= n; k++) {
      const index = i + k
      const h = pos.getY(index)
      const relief = (s: number) =>
        (h * 2 - pos.getY(i + ((k + s) % n)) - pos.getY(i + ((k + n - s) % n))) / (s * spacing)
      const local = relief(2)
      const valley = relief(cross)
      const open = 0.5 + 0.12 * local + 0.13 * valley + 0.34 * (color.getY(index) - 0.5)
      color.setY(index, clamp(open, 0.025, 0.975))
    }
    a.fromBufferAttribute(normal, i)
      .add(b.fromBufferAttribute(normal, i + n))
      .normalize()
    normal.setXYZ(i, a.x, a.y, a.z)
    normal.setXYZ(i + n, a.x, a.y, a.z)
  }
  mesh.receiveShadow = false
  // The rock shader samples several layers of snow and ledges. Render
  // the ridges behind the opaque buildings, then the outer horizon,
  // so covered pixels fail the depth test in both the view and its mirror.
  mesh.renderOrder = far ? 62 : 61
  return mesh
}
