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

/** A small sloop. Loft the hull around a curved keel, then attach both
 * sails to the very same mast, boom and forestay used for the rigging.
 * Keep the whole fleet in the existing shape batches. */
export function yacht(art: Art, p: Point, yaw: number, len: number, accent: string) {
  const at = (x: number, y: number, z = 0) => offset(p, yaw, x * len, z * len, y * len)
  const box = (
    x: number,
    y: number,
    z: number,
    length: number,
    height: number,
    width: number,
    colour: string,
  ) => art.put('box', at(x, y, z), width * len, height * len, length * len, colour, yaw * DEG)
  const cream = '#f7f3e5',
    navy = '#163958',
    steel = '#bbc3c2',
    oak = '#ae7744',
    tar = '#343943'
  const deck = (u: number) => 0.067 + 0.04 * u ** 4 + 0.013 * (1 - u) ** 3
  const lines = [
    // height below gunwale, beam fraction, paint above this chine
    [0.185, 0.032, '#6e2921'],
    [0.092, 0.781, '#a84131'],
    [0.068, 0.92, navy],
    [0.047, 0.974, cream],
    [0.021, 1, accent],
    [0.014, 1.008, cream],
    [0.007, 1.01, tar],
    [0, 1, oak],
  ] as const
  const hull = (u: number, side: number, row: number) => {
    const [below, beam] = lines[row]
    const w = (0.104 + 0.034 * Math.sin(3.43 * u)) * (1 - u ** 2.62)
    const drop = below * (0.71 + 0.29 * Math.sin(Math.PI * u))
    return at(
      u - 0.5 + drop * (0.26 * (1 - u) ** 4 - 0.76 * u ** 5),
      deck(u) - drop,
      side * (w * beam + 0.001),
    )
  }
  const last = lines.length - 1
  for (let i = 0; i < 13; i++) {
    const a = i / 13,
      b = (i + 1) / 13
    for (const s of [-1, 1]) {
      for (let j = 0; j < last; j++) {
        art.quad(hull(a, s, j), hull(b, s, j), hull(b, s, j + 1), hull(a, s, j + 1), lines[j][2])
      }
      art.quad(
        hull(a, s, last),
        hull(b, s, last),
        at(b - 0.5, deck(b) + 0.003),
        at(a - 0.5, deck(a) + 0.003),
        oak,
        '#d7af71',
      )
    }
    art.quad(hull(a, -1, 0), hull(a, 1, 0), hull(b, 1, 0), hull(b, -1, 0), tar)
  }
  for (const u of [0, 1])
    for (let j = 0; j < last; j++)
      art.quad(
        hull(u, -1, j),
        hull(u, 1, j),
        hull(u, 1, j + 1),
        hull(u, -1, j + 1),
        u === 1 ? cream : lines[j][2],
      )

  // Coachroof, smoke-coloured ports, a recessed cockpit and coamings.
  box(-0.015, 0.082, 0, 0.298, 0.05, 0.164, cream)
  box(-0.021, 0.12, 0, 0.254, 0.032, 0.138, cream)
  box(-0.021, 0.139, 0, 0.267, 0.009, 0.149, '#f8f6e5')
  box(0.109, 0.12, 0, 0.009, 0.02, 0.119, '#314651')
  box(-0.302, 0.078, 0, 0.228, 0.011, 0.158, tar)
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) box(0.064 - k * 0.084, 0.118, s * 0.07, 0.069, 0.018, 0.006, '#294351')
    box(-0.308, 0.086, s * 0.083, 0.239, 0.027, 0.014, cream)
    box(-0.312, 0.09, s * 0.052, 0.213, 0.015, 0.045, oak)
    art.beam(hull(0.512, s, last), at(0.026, 0.65), 0.0029 * len, steel)
  }
  const foot = at(0.026, 0.171),
    clew = at(-0.449, 0.191, 0.107),
    head = at(0.026, 1.176)
  const tack = at(0.47, deck(0.97)),
    jib = at(0.087, 0.179, 0.067),
    tip = at(0.026, 1.071)
  const top = at(0.026, 1.23)
  art.beam(at(0.026, 0.11), top, 0.012 * len, steel)
  art.beam(foot, clew, 0.014 * len, '#675146')
  art.beam(tip, tack, 0.0031 * len, tar)
  art.beam(head, hull(0, -1, last), 0.0031 * len, tar)
  art.beam(clew, at(-0.383, 0.094, 0.084), 0.0031 * len, tar)
  art.tri(top, at(0.026, 1.19), at(-0.094, 1.207, 0.034), accent)
  const cloth = (root: Point, end: Point, peak: Point, main: boolean) => {
    const panel = (v: number, u: number) => {
      const q = blend(blend(root, end, u), peak, v)
      // Camber peaks just behind the luff. It vanishes on all sewn edges.
      const bow =
        Math.sin(Math.PI * u) * (0.042 + 0.047 * Math.sin(Math.PI * v)) * (1 - v) * Math.min(1, v * 5)
      return offset(q, yaw, 0, bow * len)
    }
    const shade = main ? accent : cream
    for (let i = 0; i < 9; i++) {
      const a = i / 9,
        b = (i + 1) / 9
      const colour = i === 1 || i === 7 ? (main ? cream : accent) : tint(shade, i % 2 ? 1 : 0.926)
      for (let j = 0; j < 6; j++) {
        const l = j / 6,
          r = (j + 1) / 6
        if (i === 8) art.tri(panel(a, l), peak, panel(a, r), colour)
        else art.quad(panel(a, l), panel(b, l), panel(b, r), panel(a, r), colour)
      }
    }
  }
  cloth(foot, clew, head, true)
  cloth(tack, jib, tip, false)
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
