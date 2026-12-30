import * as T from 'three'
import type { Wall } from '../../course/geometry'

/** The two slopes specify the end planes in board space, z = end + slope*x.
 * Bisect a bend once, so its two boards meet on exactly the same plane. */
export type Cuts = [number, number] & { seat?: [number, number] }
export const postSpan = 0.55
export function railJoints(walls: readonly Wall[]) {
  const joins = new Map<string, { wall: Wall; end: 0 | 1 }[]>()
  const cuts = new Map<Wall, Cuts>()
  for (const w of walls) {
    if (w.a.y !== w.b.y || (!w.vx && !w.vz)) continue
    for (const end of [0, 1] as const) {
      const p = end ? w.b : w.a
      const key = [p.x, p.y, p.z, w.radius, w.height].map((n) => Math.round(n * 1e5)).join(',')
      const joint = joins.get(key) ?? []
      joint.push({ wall: w, end })
      joins.set(key, joint)
    }
  }
  for (const pair of joins.values()) {
    if (pair.length !== 2) continue
    const [{ wall: a, end: i }, { wall: b, end: j }] = pair
    const la = Math.hypot(a.vx, a.vz),
      lb = Math.hypot(b.vx, b.vz)
    const sign = i === j ? 1 : -1
    const d = la * lb - sign * (a.vx * b.vx + a.vz * b.vz)
    if (d < 1e-10) continue
    const slope = (sign * (a.vz * b.vx - a.vx * b.vz)) / d
    // Keep a square cut at a fork or a very short return. A full mitre
    // there could run past the opposite end of the board.
    if (Math.abs(slope) < 1e-6 || Math.abs(slope) * (a.radius + 0.004) >= Math.min(la, lb) * 0.48)
      continue
    const first = cuts.get(a) ?? [0, 0],
      second = cuts.get(b) ?? [0, 0]
    first[i] = slope
    second[j] = -slope
    cuts.set(a, first)
    cuts.set(b, second)
  }
  // A return can nest against the side of a long rail without sharing
  // its centreline. Seat the short boards into that rail. Both profiles
  // at a mitre move together and taper back to full height at the next
  // clear joint. Never move a long run or its straps and end posts.
  if (!cuts.size) return cuts
  const long = (w: Wall) => w.invLength2 < 1 / (postSpan * postSpan)
  const runs = walls.filter((w) => w.a.y === w.b.y && w.height <= 0.38 && long(w))
  if (!runs.length) return cuts
  for (const joint of joins.values()) {
    if (joint.length > 2 || joint.some(({ wall }) => long(wall) || !cuts.has(wall))) continue
    const { wall, end } = joint[0]
    const p = end ? wall.b : wall.a
    for (const w of runs) {
      if (w.height !== wall.height || w.radius !== wall.radius || Math.abs(w.a.y - p.y) > 1e-5) continue
      const x = p.x - w.a.x,
        z = p.z - w.a.z
      const t = (x * w.vx + z * w.vz) * w.invLength2
      if (t < -1e-6 || t > 1 + 1e-6) continue
      const gap = x * w.vz - z * w.vx
      if (gap * gap * w.invLength2 >= (2.06 * w.radius) ** 2) continue
      for (const { wall, end } of joint) {
        const cut = cuts.get(wall)!
        cut.seat ??= [0, 0]
        cut.seat[end] = Math.min(0.003, wall.height * 0.04)
      }
      break
    }
  }
  return cuts
}

/** Bake the cuts into the static batch so the main, depth, shadow and
 * reflection passes all use the same silhouette. Retain board-local grain. */
export function mitredBoards(
  profile: T.BufferGeometry,
  boards: readonly { transform: T.Matrix4; color: T.Color; cuts?: Cuts }[],
  timber: boolean,
) {
  const pos = profile.getAttribute('position'),
    normal = profile.getAttribute('normal')
  const indices = profile.getIndex()!
  const size = pos.count * boards.length
  const vertices = new T.BufferAttribute(new Float32Array(size * 3), 3)
  const normals = vertices.clone(),
    grain = vertices.clone(),
    colors = vertices.clone()
  const faces =
    size > 65535
      ? new Uint32Array(boards.length * indices.count)
      : new Uint16Array(boards.length * indices.count)
  const v = new T.Vector3(),
    scale = new T.Vector3(),
    n = new T.Matrix3()
  for (const [k, { transform, color, cuts }] of boards.entries()) {
    const base = k * pos.count
    scale.setFromMatrixScale(transform)
    n.getNormalMatrix(transform)
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i)
      const end = v.z > 0 ? 0 : 1
      const slope = cuts?.[end] ?? 0
      v.z += (slope * v.x * scale.x) / scale.z
      grain.setXYZ(
        base + i,
        v.x * scale.x,
        v.y * scale.y + (timber ? transform.elements[12] * 0.17 : 0),
        v.z * scale.z + (timber ? transform.elements[14] * 0.53 : 0),
      )
      v.applyMatrix4(transform)
      v.y -= cuts?.seat?.[end] ?? 0
      vertices.setXYZ(base + i, v.x, v.y, v.z)
      v.fromBufferAttribute(normal, i)
      v.x -= (slope * v.z * scale.x) / scale.z
      v.applyNormalMatrix(n)
      normals.setXYZ(base + i, v.x, v.y, v.z)
      colors.setXYZ(base + i, color.r, color.g, color.b)
    }
    for (let i = 0; i < indices.count; i++) faces[k * indices.count + i] = base + indices.getX(i)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', vertices)
  geo.setAttribute('normal', normals)
  geo.setAttribute('ngStem', grain)
  geo.setAttribute('color', colors)
  geo.setIndex(new T.BufferAttribute(faces, 1))
  return geo
}

/** Unit extrusion with a continuous radius across the grain. Separate end
 * normals preserve clean butt joints. The full face still lands at ±0.5
 * on both axes at contact height, independently of the length of a run. */
export function moulding(lip: boolean) {
  const shape = new T.BufferGeometry()
  const positions: number[] = [],
    normals: number[] = [],
    indices: number[] = []
  const n = 3
  const rx = lip ? 0.063 : 0.048
  const ry = lip ? 0.258 : 0.029
  const cornerCount = 4 * (n + 1)
  for (let corner = 0; corner < 4; corner++) {
    const c = corner * Math.PI * 0.5
    const x0 = Math.sign(Math.cos(c + Math.PI * 0.25)) * (0.5 - rx)
    const y0 = Math.sign(Math.sin(c + Math.PI * 0.25)) * (0.5 - ry)
    for (let i = 0; i <= n; i++) {
      const angle = c + Math.PI * 0.5 * (i / n)
      const x = Math.cos(angle),
        y = Math.sin(angle)
      const a = positions.length / 3,
        b = (a + 2) % (cornerCount * 2)
      for (const z of [-0.5, 0.5]) {
        positions.push(x0 + rx * x, y0 + ry * y, z)
        const nx = x / rx,
          ny = y / ry,
          length = Math.hypot(nx, ny)
        normals.push(nx / length, ny / length, 0)
      }
      indices.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  for (const end of [0, 1]) {
    const center = positions.length / 3
    positions.push(0, 0, end - 0.5)
    normals.push(0, 0, 2 * end - 1)
    for (let i = 0; i < cornerCount; i++) {
      const j = 6 * i + 3 * end
      positions.push(positions[j], positions[j + 1], positions[j + 2])
      normals.push(0, 0, 2 * end - 1)
      const a = center + 1 + i,
        b = center + 1 + ((i + 1) % cornerCount)
      if (end) indices.push(center, a, b)
      else indices.push(center, b, a)
    }
  }
  shape.setIndex(indices)
  shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  shape.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  return shape
}
