import {
  CUP,
  R,
  WATER,
  compile,
  contains,
  floorAt,
  nearestOnWall,
  normalize,
  patchAt,
  planeY,
  type Course,
} from './geometry'
import { DEG, distance, isArc, isTrack, offset, type Hole, type Part } from './model'
import { insideWedge, isMovingTool, isPassage, moverRadius } from './obstacles'
import { MAX_PARTS } from './format'

export type IssueKey =
  | 'oneTee'
  | 'oneCup'
  | 'empty'
  | 'outside'
  | 'buried'
  | 'size'
  | 'tight'
  | 'steep'
  | 'narrow'
  | 'blocked'
  | 'overlap'
  | 'disconnected'
  | 'jump'
  | 'exposed'
  | 'support'
  | 'tooClose'
  | 'moving'
export interface Issue {
  key: IssueKey
  id?: string
  fatal: boolean
}
const marker = (s: Course, m: Part) => {
  const r = m.kind === 'cup' ? CUP : R
  for (let i = 0; i < 9; i++) {
    const p = offset(m, i * 45, i === 8 ? 0 : r)
    const f = floorAt(s, p.x, p.z, m.y + 0.03)
    if (
      !f ||
      Math.abs(planeY(f, p.x, p.z) - m.y) > 0.026 ||
      patchAt(s, p.x, m.y, p.z)?.kind === 'water'
    )
      return 'outside'
    for (const w of s.walls) {
      if (
        w.owner.kind === 'wedge' &&
        m.y < w.a.y + w.height &&
        m.y + 0.1 > w.a.y &&
        insideWedge(w.owner, p)
      )
        return 'blocked'
      const q = nearestOnWall(w, p.x, p.z)
      if (distance(p, q) < w.radius + 0.006 && m.y < q.y + w.height && m.y + 0.1 > q.y) return 'blocked'
    }
  }
}
/** Reachability hints are conservative. Only an actual completed test awards proof. */
export function validate(hole: Hole, c = compile(hole)): Issue[] {
  const issues: Issue[] = []
  const add = (key: IssueKey, id?: string, fatal = true) => {
    if (!issues.some((i) => i.id === id && i.key === key)) issues.push({ key, id, fatal })
  }
  for (const kind of ['tee', 'cup'] as const) {
    const candidates = hole.parts.filter((p) => p.kind === kind)
    if (candidates.length !== 1) add(kind === 'tee' ? 'oneTee' : 'oneCup', candidates[1]?.id)
    for (const p of candidates) {
      const problem = marker(c, p)
      if (problem) add(problem, p.id)
    }
  }
  if (distance(c.tee, c.cup) < CUP + R + 0.04 && Math.abs(c.tee.y - c.cup.y) < 0.2)
    add('tooClose', c.cup.id)
  const { minX, minZ, maxX, maxZ } = c.bounds
  if (maxX - minX > 130 || maxZ - minZ > 130 || hole.parts.length > MAX_PARTS) add('size')
  if (!c.faces.length) add('empty')
  for (const raw of hole.parts) {
    const p = normalize(raw)
    if (p.drape && !c.coatings.has(p.id)) add('support', p.id)
    if (
      isMovingTool(p.kind) &&
      p.speed &&
      distance(c.tee, p) < moverRadius(p) + R + 0.1 &&
      Math.abs(c.tee.y - p.y) < 0.12
    )
      add('moving', p.id)
    if (p.kind === 'pendulum' && (p.height! < 0.42 || p.width! < 0.35)) add('narrow', p.id)
    if (isPassage(p.kind) && (p.height! < 0.33 || p.width! < 0.21 || p.length! < 0.24))
      add('narrow', p.id)
    if (!isTrack(p)) continue
    if (p.width! < 0.35) add('narrow', p.id)
    if (isArc(p) && (Math.abs((p.turn ?? 0) * DEG) * p.width!) / 2 >= p.length! - 0.05)
      add('tight', p.id)
    if ((p.kind === 'cross' || p.kind === 'fork') && p.width! >= p.length!) add('tight', p.id)
    if (p.kind === 'tunnel' && p.height! < 0.33) add('narrow', p.id)
    if (p.kind === 'ramp') {
      const end = c.sockets.find((s) => s.id === p.id && Math.abs((s.yaw - p.yaw) % 360) < 1)
      if (
        end &&
        !hole.parts.some((land) => {
          if (land.kind !== 'landing') return false
          const d = distance(end, land),
            f = offset(end, end.yaw, d)
          return d < 13 && distance(f, land) < (land.width ?? 2) * 0.7
        })
      )
        add('jump', p.id, false)
    }
  }
  const trackIds = new Set(c.faces.filter((f) => !f.roof).map((f) => f.owner.id))
  const links = new Map<string, Set<string>>()
  const join = (id: string, a: string) => {
    const set = links.get(id) ?? new Set<string>()
    set.add(a)
    links.set(id, set)
  }
  for (const f of c.faces) {
    if (f.roof) continue
    if (Math.min(f.a.y, f.b.y, f.c.y) < WATER + 0.015) add('buried', f.owner.id)
    if (Math.hypot(f.dx, f.dz) > 1.24) add('steep', f.owner.id, false)
  }
  for (const socket of c.sockets) {
    let attached = false
    const p = offset(socket, socket.yaw, 0.025)
    for (const f of c.faces) {
      if (f.roof || f.owner.id === socket.id || !contains(f, p.x, p.z)) continue
      const gap = Math.abs(planeY(f, p.x, p.z) - socket.y)
      if (gap < 0.15 && gap > 0.034) add('overlap', socket.id, false)
      if (gap > 0.034) continue
      attached = true
      join(socket.id, f.owner.id)
      join(f.owner.id, socket.id)
    }
    const original = hole.parts.find((v) => v.id === socket.id)!
    const full = normalize(original)
    if (
      !attached &&
      full.kind !== 'ramp' &&
      full.kind !== 'green' &&
      full.kind !== 'contour' &&
      full.kind !== 'landing' &&
      (full.walls ?? 0) === 3 &&
      trackIds.size > 1 &&
      distance(c.tee, p) > 2 &&
      distance(c.cup, p) > 2
    ) {
      const nearWall = c.walls.some((w) => distance(p, nearestOnWall(w, p.x, p.z)) < w.radius + 0.07)
      if (!nearWall) add('exposed', socket.id, false)
    }
  }
  const start = floorAt(c, c.tee.x, c.tee.z, c.tee.y + 0.05)?.owner.id
  const goal = floorAt(c, c.cup.x, c.cup.z, c.cup.y + 0.05)?.owner.id
  if (start && goal) {
    const visited = new Set([start])
    for (const id of visited) for (const link of links.get(id) ?? []) visited.add(link)
    if (!visited.has(goal)) add('disconnected', goal, false)
    for (const id of trackIds)
      if (!visited.has(id) && !links.has(id) && id !== goal) add('disconnected', id, false)
  }
  return issues
}
export const playable = (hole: Hole) => !validate(hole).some((i) => i.fatal)
