import * as T from 'three'
import { blend, DEG, distance, point, offset, type Point } from '../course/model'
import { WATER } from '../course/geometry'
import { Art, tint, type Paint } from './art'
import type { Finish } from './surfaces/finish'

/** Surface parameterisation in metres. Samples and seams are shared between the
 * dune mesh, blades, buildings and trees to avoid visible floating roots. */
export function landscapeGrid(
  nx: number,
  nz: number,
  sample: (u: number, v: number) => [Point, Paint],
  finish: Finish,
) {
  const pos: number[] = [],
    colors: number[] = [],
    index: number[] = []
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const [p, c] = sample(i / nx, j / nz)
      pos.push(p.x, p.y, p.z)
      const rgb = tint(c)
      colors.push(rgb.r, rgb.g, rgb.b)
      if (i > 0 && j > 0) {
        const k = j * (nx + 1) + i
        index.push(k - nx - 2, k - 1, k, k - nx - 2, k, k - nx - 1)
      }
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  mat.userData.finish = finish
  const mesh = new T.Mesh(geo, mat)
  mesh.receiveShadow = true
  return mesh
}

/** Trace the actual triangle intersections at mean tide, including inlets.
 * Each crossing has one vertex on the other side of the waterline from
 * both its neighbours. An edge exactly at tide is emitted from land only. */
export function shoreline(mesh: T.BufferGeometry, level: number, visit: (a: Point, b: Point) => void) {
  const pos = mesh.getAttribute('position')
  const index = mesh.getIndex()!
  function cross(i: number, j: number) {
    const t = (level - pos.getY(i)) / (pos.getY(j) - pos.getY(i))
    return point(
      pos.getX(i) + (pos.getX(j) - pos.getX(i)) * t,
      level,
      pos.getZ(i) + (pos.getZ(j) - pos.getZ(i)) * t,
    )
  }
  for (let k = 0; k < index.count; k += 3) {
    const a = index.getX(k),
      b = index.getX(k + 1),
      c = index.getX(k + 2)
    const x = pos.getY(a) > level,
      y = pos.getY(b) > level,
      z = pos.getY(c) > level
    if (x === y && y === z) continue
    const u = x !== y ? cross(a, b) : cross(b, c)
    const v = z !== x ? cross(c, a) : cross(b, c)
    if (distance(u, v) > 1e-5) visit(u, v)
  }
}

/** One draw of overlapping foam crests. Object space is used so the same
 * brush can follow a moving vessel or wrap around static volcanic rocks. */
export class Breakers {
  private xyz: number[] = []
  private uv: number[] = []
  private indices: number[] = []
  patch(x: number, z: number, yaw: number, span: number, depth: number, y = WATER + 0.036) {
    const base = point(x, y, z),
      k = this.xyz.length / 3
    for (const v of [-1, 1])
      for (const u of [-1, 1]) {
        const p = offset(base, yaw, depth * v * 0.5, span * u * 0.5)
        this.xyz.push(p.x, p.y, p.z)
        this.uv.push(u, v)
      }
    this.indices.push(k, k + 1, k + 3, k + 3, k + 2, k)
  }
  shore(mesh: T.BufferGeometry, level: number, rnd: () => number) {
    shoreline(mesh, level, (a, b) => {
      const length = distance(a, b)
      if (length < 0.6 && rnd() > length) return
      const count = Math.ceil(length / 4)
      const yaw = Math.atan2(b.z - a.z, b.x - a.x) / DEG
      for (let j = 0; j < count; j++) {
        const p = blend(a, b, (j + 0.32 + 0.36 * rnd()) / count)
        const span = length / count + 1.2 + 1.7 * rnd()
        this.patch(p.x, p.z, yaw, span, 1.08 + 2.67 * rnd())
      }
    })
  }
  build() {
    const geo = new T.BufferGeometry()
    geo.setIndex(this.indices)
    geo.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    const material = new T.MeshBasicMaterial({
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      forceSinglePass: true,
    })
    material.userData.breakers = true
    const mesh = new T.Mesh(geo, material)
    return mesh
  }
}

/** Race yachts in the roadstead. Sails are sewn from curved panels and
 * the orientation, rig and dimensions change for each individual hull. */
export function yacht(art: Art, p: Point, yaw: number, len: number, accent: string) {
  const at = (x: number, y: number, z = 0) => offset(p, yaw, x * len, z * len, y * len)
  const sail = (v: number, u: number, s: number) => {
    const top = s < 0 ? 0.85 : 1.04
    const x = (s < 0 ? -0.49 : 0.32) * u * (1 - v)
    return at(
      x - 0.074,
      0.118 + top * v + u * 0.026,
      Math.sin(Math.PI * u) * (0.098 - v * 0.074) + x * 0.19,
    )
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 7; j++) {
      const a = j / 7,
        b = (j + 1) / 7
      const side = (t: number, u: number) =>
        at(
          t - 0.5,
          0.071 - u * 0.144 + 0.039 * t * t,
          (1 - u * 0.34) * s * (0.121 * Math.sin(t * 2.88 + 0.264)),
        )
      art.quad(side(a, 1), side(b, 1), side(b, 0), side(a, 0), '#365870', '#fff4d8')
      art.quad(side(a, 0), side(b, 0), at(b - 0.5, 0.07), at(a - 0.5, 0.07), '#af845c')
      const c = s === 1 ? '#fffff8' : accent
      for (let i = 0; i < 5; i++) {
        const l = i / 5,
          r = (i + 1) / 5
        art.quad(
          sail(a, l, s),
          sail(b, l, s),
          sail(b, r, s),
          sail(a, r, s),
          j === 1 ? tint(c, 0.79) : c,
        )
      }
    }
    art.beam(at(-0.074, 1.19), at(0.49 * s, 0.1), 0.0032 * len, '#595760')
  }
  art.put('block', at(0, 0.086), 0.11 * len, 0.09 * len, 0.31 * len, '#e1ddc6', (yaw * Math.PI) / 180)
  art.beam(p, at(-0.074, 1.23), 0.012 * len, '#484042')
  art.beam(at(-0.04, 0.114), at(-0.53, 0.145, -0.067), 0.013 * len, '#735340')
  art.tri(at(-0.074, 1.237), at(-0.074, 1.177), at(-0.238, 1.213), accent)
}

/** A continuous apron around the author's buildable area. Allocate the same
 * parameter range to every side so even a very narrow hole has corner vertices.
 * The samples never enter the rectangle the designer chose to keep clear. */
export function perimeter(
  limits: { minX: number; maxX: number; minZ: number; maxZ: number },
  t: number,
  reach: number,
) {
  const corner = (((t % 1) + 1) % 1) * 4
  const side = Math.floor(corner)
  const v = corner - side
  const { minX, minZ, maxX, maxZ } = limits
  const l = minX - reach,
    r = maxX + reach,
    f = minZ - reach,
    b = maxZ + reach
  switch (side) {
    case 0:
      return point(r, 0, b + (f - b) * v)
    case 1:
      return point(r + (l - r) * v, 0, f)
    case 2:
      return point(l, 0, f + (b - f) * v)
    default:
      return point(l + (r - l) * v, 0, b)
  }
}
