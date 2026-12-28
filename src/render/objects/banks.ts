import * as T from 'three'
import { clamp, point, seeded, type Place, type Point } from '../../course/model'
import { islands, bankLimit, type Soil } from '../../course/landform'
export { nativeSoil, bankLimit, type Soil } from '../../course/landform'
import { WATER, type Course } from '../../course/geometry'
import { Art, tint } from '../art'
import { clump } from '../botany'
import type { Detail } from '../types'

/** Adjacent roots at one level share a shoreline. These banks are entirely
 * decorative. No triangles are added to the ball or AI collision mesh. */
export interface Root extends Point {
  soil: Soil
  radius: number
  box?: { w: number; l: number; yaw: number }
}

interface Node extends Point {
  v: number
  index: number
}

export function substrate(soil: Soil, region: Place) {
  if (soil === 'moss') return region === 'kyoto' ? '#789842' : '#7fa149'
  if (soil === 'sand') return region === 'giza' ? '#f2c481' : '#f0cb8b'
  return region === 'vik' ? '#514c51' : region === 'wadi' ? '#bb643b' : '#9d8272'
}

const row = 65536
function field(roots: Root[], detail: Detail, total: number) {
  const size = (q: Root) => q.radius + (q.box ? Math.hypot(q.box.w, q.box.l) : 0)
  const largest = Math.max(...roots.map(size))
  // Spend resolution on occupied cells. The cost is bounded even for
  // 240 scattered props spread over a large, otherwise empty hole.
  const budget = detail === 'high' ? 11000 : detail === 'medium' ? 5700 : 3200
  const desired = detail === 'high' ? 13 : detail === 'medium' ? 9.5 : 6.5
  const step = Math.max(0.026, largest / Math.max(3, Math.min(desired, Math.sqrt(budget / total))))
  const grid = new Map<number, Node>()
  for (const p of roots) {
    const n = Math.ceil((size(p) * 1.24) / step) + 1
    const box = p.box
    const co = box ? Math.cos(box.yaw) : 0,
      si = box ? Math.sin(box.yaw) : 0

    const ix = Math.round(p.x / step),
      iz = Math.round(p.z / step)
    const phase = p.x * 3.47 - p.z * 2.52
    for (let j = iz - n; j <= iz + n; j++)
      for (let i = ix - n; i <= ix + n; i++) {
        const k = i + j * row
        const x = i * step,
          z = j * step
        const dx = x - p.x,
          dz = z - p.z
        const a = Math.atan2(dx, dz)
        const reach =
          1 +
          0.088 * Math.sin(a * 3 + phase) +
          0.055 * Math.cos(a * 7 - phase) +
          0.021 * Math.sin(a * 13 - 2 * phase)
        const u = box ? Math.max(0, Math.abs(dx * co + dz * si) - box.w) : dx
        const vEdge = box ? Math.max(0, Math.abs(dx * si - dz * co) - box.l) : dz
        const d = Math.sqrt(u * u + vEdge * vEdge) / (reach * p.radius)
        if (d > 1.06 + (1.6 * step) / p.radius) continue
        let q = grid.get(k)
        if (!q) {
          q = { x, y: WATER, z, v: 0, index: -1 }
          grid.set(k, q)
        }
        const shore = p.soil === 'rock' ? 3.88 : 2.67
        const v = 1 - Math.min(1, Math.max(0, d - 0.16) / 0.91) ** shore
        q.v += v * (1 - q.v)
      }
  }
  return { grid, step }
}

export function banks(course: Course, roots: Root[], detail: Detail, land = islands(course)) {
  const group = new T.Group()
  if (!roots.length && !land.length) return group
  const place = course.hole.conditions.place
  // Sort in world coordinates, not layer order. Similar roots can share
  // a grid. Tiny plants keep their own scale beside a much larger island.
  const sorted = [...roots].sort((a, b) => b.radius - a.radius || a.x - b.x || a.z - b.z)
  const batches: Root[][] = []
  for (const p of sorted) {
    const grid = batches.find(
      ([q]) => q.soil === p.soil && q.y === p.y && q.radius <= p.radius * 2.2 && !!q.box === !!p.box,
    )
    if (grid) grid.push(p)
    else batches.push([p])
  }
  const scatter = new Art({ clod: 'rock', mesh: 'blade' })
  for (const soil of ['moss', 'rock', 'sand'] as const) {
    const positions: number[] = [],
      colors: number[] = [],
      faces: number[] = []
    const base = tint(substrate(soil, place))
    for (const entries of batches) {
      const first = entries[0]
      if (first.soil !== soil) continue
      const { grid, step } = field(entries, detail, roots.length)
      const rnd = seeded(Math.round(3123 + first.x * 519 + first.z * 911))
      const level = first.y
      const skirt = WATER - Math.max(0.09, (level - WATER) * 0.215)
      const cap = level + 0.003
      for (const q of grid.values()) {
        const { x, z, v } = q
        const waves = Math.sin(9.4 * x + z * 2.38) * Math.cos(6.6 * z - 3.1 * x)
        const lift = soil === 'rock' ? 0.077 : 0.024
        const target = Math.min(cap, skirt + (cap - skirt) * v + lift * waves * 4 * v * (1 - v))
        q.y = bankLimit(course, x, z, step, target)
        const l = 0.51 + 0.45 * v + 0.108 * waves + 0.08 * Math.sin(5.71 * x - 9.17 * z)
        q.index = positions.length / 3
        positions.push(x, q.y, z)
        colors.push(base.r * l, base.g * l, base.b * l)
        if (detail === 'low' || q.y < WATER + 0.012 || q.y !== target || step > 0.38) continue
        if (soil === 'moss' && v > 0.81 && v < 0.998 && rnd() < 0.042) {
          const h = clamp(step * (0.92 + 1.42 * rnd()), 0.066, 0.29)
          if (bankLimit(course, x, z, h, level + h) === level + h)
            clump(scatter, q, h, rnd, rnd() > 0.5 ? '#619342' : '#89a839', 2)
        } else if (v < 0.65 && rnd() < (soil === 'rock' ? 0.104 : 0.037)) {
          const size = step * (0.93 + rnd() * 1.66)
          if (bankLimit(course, x, z, size, q.y + size) !== q.y + size) continue
          const hue = soil === 'moss' ? '#7b7662' : soil === 'sand' ? '#b9a184' : base
          scatter.put(
            'clod',
            point(x, q.y, z),
            size,
            size * 0.86,
            size * 1.33,
            tint(hue, 0.56 + 0.52 * rnd()),
            rnd() * 6.28,
          )
        }
      }
      for (const [k, a] of grid) {
        const b = grid.get(k + 1),
          c = grid.get(k + row),
          d = grid.get(k + row + 1)
        if (b && c && d && Math.max(a.y, b.y, c.y, d.y) >= WATER - 0.067)
          faces.push(a.index, c.index, b.index, b.index, c.index, d.index)
      }
    }
    for (const f of land) {
      if (f.soil !== soil) continue
      const { p, points, cols, rows, spacing } = f
      const index = positions.length / 3
      const pigment = p.color ? tint(p.color) : base
      const rnd = seeded(436 + Math.round((p.length ?? 6) * 311))
      const stride = Math.max(
        1,
        Math.ceil((points.length * land.length) / (detail === 'high' ? 9000 : 4000)),
      )
      for (const [i, q] of points.entries()) {
        const { x, y, z, shelf } = q
        const damp = clamp((y - WATER) * 3.81, 0, 1)
        const variance = 0.093 * Math.sin(5.62 * x + 3.1 * z) + 0.061 * Math.cos(8.7 * z + 4.1 * x)
        const light = (0.63 + 0.37 * damp) * (0.7 + 0.258 * shelf + variance + (rnd() - 0.5) * 0.11)
        positions.push(x, y, z)
        colors.push(pigment.r * light, pigment.g * light, pigment.b * light)
        if (detail === 'low' || q.cut || i % stride || y < WATER + 0.027 || rnd() > 0.107) continue
        const size = clamp(spacing * (0.83 + 1.9 * rnd()), 0.04, 0.36)
        if (bankLimit(course, x, z, size, y + size) < y + size) continue
        if (soil === 'moss' && shelf > 0.325 && rnd() < 0.63)
          clump(scatter, q, size * 0.9, rnd, rnd() > 0.54 ? '#719143' : '#96a942', 3)
        else if (shelf < 0.88 && rnd() < (soil === 'rock' ? 0.71 : 0.239)) {
          const hue = soil === 'rock' ? pigment : soil === 'moss' ? '#777166' : '#b89e81'
          scatter.put(
            'clod',
            q,
            size,
            size * 0.78,
            size * 1.41,
            tint(hue, 0.56 + 0.52 * rnd()),
            rnd() * 6.28,
          )
        }
      }
      for (let i = 0; i < rows - 1; i++)
        for (let j = 0; j < cols - 1; j++) {
          const k = i * cols + j
          if (
            Math.max(points[k].y, points[k + 1].y, points[k + cols].y, points[k + cols + 1].y) <
            WATER - 0.067
          )
            continue
          const a = index + k,
            b = a + 1,
            c = a + cols,
            d = c + 1
          if (p.mirror) faces.push(a, b, c, b, d, c)
          else faces.push(a, c, b, b, c, d)
        }
    }
    if (!faces.length) continue
    const shape = new T.BufferGeometry()
    shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    shape.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    shape.setIndex(faces)
    shape.computeVertexNormals()
    const material = new T.MeshLambertMaterial({ vertexColors: true })
    material.userData.finish = soil
    // A plan has no water plane. Clip the submerged grid skirt there too.
    material.clippingPlanes = [new T.Plane(new T.Vector3(0, 1, 0), -WATER + 0.033)]
    const mesh = new T.Mesh(shape, material)
    mesh.receiveShadow = true
    group.add(mesh)
  }
  group.add(scatter.build(false))
  return group
}
