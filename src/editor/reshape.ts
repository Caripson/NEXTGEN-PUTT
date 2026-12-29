import {
  compile,
  floorAt,
  normalize,
  planeY,
  socketsFor,
  trackSection,
  type Course,
  type Socket,
} from '../course/geometry'
import {
  DEG,
  clamp,
  distance,
  direction,
  isTrack,
  isArc,
  normalAngle,
  offset,
  type Part,
  type Point,
} from '../course/model'
import { baseWidth, customBase } from '../course/objects'
import { moveBy, rotateAround, withinBounds } from './selection'

export type Dimension = 'length' | 'width' | 'height' | 'rise' | 'turn' | 'yaw' | 'y' | 'bank'
export const isDimension = (v: string): v is Dimension =>
  ['length', 'width', 'height', 'rise', 'turn', 'yaw', 'y', 'bank'].includes(v)
export function dimensions(source: Part) {
  const d: Dimension[] = []
  const p = normalize(source)
  if (p.length != null && !p.route) d.push('length')
  if (p.kind !== 'decor' && p.width != null && !p.route) d.push('width')
  if (p.height != null) d.push('height')
  if (customBase(p)) d.push('width')
  if (isTrack(p) && !['cross', 'fork', 'green', 'contour'].includes(p.kind)) d.push('rise')
  if (p.turn != null) d.push('turn')
  if (isArc(p)) d.push('bank')
  if (p.kind !== 'cup') d.push('yaw')
  d.push('y')
  return d
}
export function dimensionValue(p: Part, k: Dimension) {
  if (k === 'width' && customBase(p)) return baseWidth(p)
  return normalize(p)[k] ?? 0
}
export function unit(k: Dimension) {
  return k === 'turn' || k === 'yaw' ? '°' : k === 'bank' ? 'm/m' : 'm'
}

/** Preserve a positive inside radius as a bend is dragged. This is the
 * inverse of the normal geometry validator, with a 1 mm safety margin. */
export function constrain(source: Part, k: Dimension, value: number) {
  const p = normalize(source)
  const fork = p.kind === 'cross' || p.kind === 'fork'
  const turn = isArc(p) ? Math.abs(p.turn ?? 0) * DEG : 0
  switch (k) {
    case 'length':
      return clamp(
        value,
        Math.max(0.05, fork ? p.width! + 0.01 : turn ? turn * p.width! * 0.5 + 0.051 : 0.05),
        48,
      )
    case 'width':
      return clamp(
        value,
        0.1,
        Math.min(24, fork ? p.length! - 0.01 : turn ? ((p.length! - 0.051) * 2) / turn : 24),
      )
    case 'turn': {
      const max = isArc(p)
        ? Math.max(0, Math.min(360, ((p.length! - 0.051) * 2) / p.width! / DEG))
        : 360
      return clamp(value, -max, max)
    }
    case 'yaw':
      return normalAngle(value)
    case 'rise':
      return clamp(value, -12, 12)
    case 'height':
      return clamp(value, 0.04, 12)
    case 'bank':
      return clamp(value, -0.9, 0.9)
    case 'y':
      return clamp(value, -8, 24)
  }
}
function flatSocket(a: Socket, b: Socket) {
  return (
    a.id !== b.id &&
    distance(a, b) < 0.012 &&
    Math.abs(a.y - b.y) < 0.012 &&
    Math.abs(normalAngle(a.yaw + 180 - b.yaw)) < 0.32
  )
}

/** Projection on the centre line of a straight or a circular arc. Preserve
 * the fractional station of a cup, gate or plant anchored on the edited part. */
function station(p: Part, q: Point) {
  const theta = isArc(p) ? (p.turn ?? 0) : 0
  if (Math.abs(theta) < 0.001) {
    const u = p.yaw * DEG
    return clamp((Math.sin(u) * (q.x - p.x) - Math.cos(u) * (q.z - p.z)) / p.length!, 0, 1)
  }
  const sign = Math.sign(theta)
  const centre = offset(p, p.yaw, 0, p.length! / (theta * DEG))
  const swept = (sign * (direction(centre, q) - p.yaw) + 90 + 720) % 360
  if (swept <= Math.abs(theta)) return swept / Math.abs(theta)
  return distance(p, q) < distance(trackSection(p, 1).center, q) ? 0 : 1
}
function anchored(original: Part, changed: Part, q: Part, deck: Course, above: number) {
  let x: number, z: number, yaw: number
  if (
    original.kind === 'contour' ||
    original.kind === 'green' ||
    original.kind === 'cross' ||
    original.kind === 'fork'
  ) {
    const a = original.yaw * DEG
    const l = original.kind === 'green' ? 'width' : 'length'
    const forward =
      (((q.x - original.x) * Math.sin(a) - (q.z - original.z) * Math.cos(a)) * changed[l]!) /
      original[l]!
    const across =
      (((q.x - original.x) * Math.cos(a) + (q.z - original.z) * Math.sin(a)) * changed.width!) /
      original.width!
    ;({ x, z } = offset(changed, changed.yaw, forward, across))
    yaw = changed.yaw - original.yaw
  } else {
    const t = station(original, q)
    const start = trackSection(original, t)
    const end = trackSection(changed, t)
    const a = start.yaw * DEG
    const shift = (q.x - start.center.x) * Math.cos(a) + (q.z - start.center.z) * Math.sin(a)
    ;({ x, z } = offset(end.center, end.yaw, 0, (shift * changed.width!) / original.width!))
    yaw = end.yaw - start.yaw
  }
  const f = floorAt(deck, x, z)
  if (!f) return
  return { ...q, x, z, y: planeY(f, x, z) + above, yaw: normalAngle(q.yaw + yaw) }
}

type Branch = { socket: number; parts: Part[] }
interface Mounted {
  p: Part
  above: number
}

/** Compute the connection graph once when the handle is grabbed. Remove the
 * edited part and find components that meet ONE of its sockets. A loop joining
 * two ends cannot move rigidly. It must be reshaped with linking turned off. */
export class Reshape {
  private branches: Branch[] = []
  private mounts: Mounted[] = []
  readonly attached = new Set<string>()
  private sockets: Socket[]
  closed = false
  constructor(
    readonly course: Course,
    readonly source: Part,
  ) {
    this.sockets = socketsFor(source)
    if (!this.sockets.length && source.kind !== 'contour') return
    const adjacent = new Map<string, Set<string>>()
    const touch = new Map<string, Set<number>>()
    const others = course.sockets.filter((q) => q.id !== source.id)
    for (const a of others) {
      if (!adjacent.has(a.id)) {
        adjacent.set(a.id, new Set())
        touch.set(a.id, new Set())
      }
      this.sockets.forEach((s, i) => {
        if (flatSocket(s, a)) touch.get(a.id)!.add(i)
      })
      for (const b of others) if (flatSocket(a, b)) adjacent.get(a.id)!.add(b.id)
    }
    const seen = new Set<string>()
    const byId = new Map<string, Branch>()
    for (const [id, contacts] of touch) {
      if (seen.has(id) || !contacts.size) continue
      const group = new Set([id])
      const ports = new Set<number>()
      for (const key of group) {
        seen.add(key)
        for (const pin of touch.get(key)!) ports.add(pin)
        for (const other of adjacent.get(key)!) group.add(other)
      }
      if (ports.size !== 1) {
        this.closed = true
        continue
      }
      const branch: Branch = { socket: [...ports][0], parts: [] }
      this.branches.push(branch)
      for (const key of group) byId.set(key, branch)
    }
    for (const p of course.hole.parts) {
      if (p.id === source.id) continue
      let branch = byId.get(p.id)
      if (!isTrack(p)) {
        const f = floorAt(course, p.x, p.z, p.y + 0.04)
        if (!f) continue
        const above = p.y - planeY(f, p.x, p.z)
        if (Math.abs(above) > 0.04) continue
        if (f.owner.id === source.id) {
          this.mounts.push({ p, above })
          this.attached.add(p.id)
          continue
        }
        branch = byId.get(f.owner.id)
      }
      if (branch) {
        branch.parts.push(p)
        this.attached.add(p.id)
      }
    }
  }
  get available() {
    return !this.closed && this.attached.size > 0
  }
  /** Shape mode measures from the part's normal origin. An edge drag
   * supplies the moving side so the opposite world-space edge stays fixed. */
  change(key: Dimension, value: number, follow: boolean, side?: -1 | 1) {
    if (!Number.isFinite(value) || !dimensions(this.source).includes(key)) return
    const v = constrain(this.source, key, value)
    const root: Part = { ...this.source, [key]: v }
    if (side && (key === 'width' || key === 'length')) {
      const delta = v - dimensionValue(this.source, key)
      // Lane coordinates are at the inlet. Rails, patches and obstacles
      // have a centre origin and move half the distance of the hand.
      const inlet = isTrack(root) && root.kind !== 'green' && root.kind !== 'contour'
      const along = key === 'length' ? (inlet ? (side === 1 ? 0 : -delta) : side * delta * 0.5) : 0
      const across = key === 'width' ? side * delta * 0.5 : 0
      const moved = offset(this.source, root.yaw, along, across)
      root.x = moved.x
      root.z = moved.z
      if (!withinBounds(root)) return
    }
    if (key === 'width' && root.edgeWidth != null) root.edgeWidth = Math.min(root.edgeWidth, v * 0.85)
    if (!follow || !this.available)
      return v === dimensionValue(this.source, key) ? [this.source] : [root]
    if (v === dimensionValue(this.source, key))
      return this.course.hole.parts.filter((p) => p.id === this.source.id || this.attached.has(p.id))
    const result = [root]
    const sockets = socketsFor(root)
    for (const b of this.branches) {
      const a = this.sockets[b.socket],
        z = a.edge === undefined ? sockets[b.socket] : sockets.find((q) => q.edge === a.edge)
      if (!z) return
      const dx = z.x - a.x,
        dz = z.z - a.z,
        dy = z.y - a.y
      const angle = normalAngle(z.yaw - a.yaw)
      if (Math.hypot(dx, dz, dy, angle) < 1e-10) {
        result.push(...b.parts)
        continue
      }
      result.push(...moveBy(angle === 0 ? b.parts : rotateAround(b.parts, angle, a), dx, dz, dy))
    }
    if (this.mounts.length) {
      const deck = compile({ ...this.course.hole, parts: [root] })
      const start = normalize(this.source),
        end = normalize(root)
      for (const { p, above } of this.mounts) {
        const updated = anchored(start, end, p, deck, above)
        if (!updated) return
        result.push(updated)
      }
    }
    if (result.every(withinBounds)) return result
  }
}
