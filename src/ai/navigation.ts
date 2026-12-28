import {
  R,
  cellAt,
  contains,
  floorAt,
  nearestOnWall,
  patchAt,
  planeY,
  trackSection,
  type Course,
} from '../course/geometry'
import { underfoot } from '../course/contour'
import { DEG, blend, distance, point, type Point } from '../course/model'

interface Node extends Point {
  edges: { to: Node; length: number }[]
  cost: number
  next?: Node
  weight: number
  settled: boolean
}
interface QueueItem {
  node: Node
  distance: number
}
class Queue {
  private heap: QueueItem[] = []
  push(node: Node) {
    const value = { node, distance: node.cost }
    let i = this.heap.length
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (this.heap[parent].distance <= value.distance) break
      this.heap[i] = this.heap[parent]
      i = parent
    }
    this.heap[i] = value
  }
  pop() {
    const a = this.heap
    if (!a.length) return
    const result = a[0],
      last = a.pop()!
    if (a.length) {
      let i = 0
      while (i * 2 + 1 < a.length) {
        let j = i * 2 + 1
        if (j + 1 < a.length && a[j + 1].distance < a[j].distance) j++
        if (a[j].distance >= last.distance) break
        a[i] = a[j]
        i = j
      }
      a[i] = last
    }
    return result.node
  }
}
function blocked(c: Course, p: Point, pad = 0) {
  const cell = cellAt(c, p.x, p.z)
  if (!cell) return true
  for (const w of cell.walls) {
    const q = nearestOnWall(w, p.x, p.z)
    if (p.y < w.a.y - 2 && p.y < w.b.y - 2) continue
    if (q.y + w.height < p.y || q.y > p.y + 2 * R) continue
    if ((p.x - q.x) ** 2 + (p.z - q.z) ** 2 < (R + w.radius + pad) ** 2) return true
  }
  return patchAt(c, p.x, p.y, p.z)?.kind === 'water'
}
/** An ordinary path query only considers the current layer. Jump links are separate. */
export function clear(c: Course, a: Point, b: Point) {
  const n = Math.ceil(distance(a, b) / 0.115)
  for (let i = 1; i < n; i++) {
    const p = blend(a, b, i / n)
    const f = floorAt(c, p.x, p.z, p.y + 0.37)
    if (!f) return false
    const y = planeY(f, p.x, p.z)
    if (Math.abs(y - p.y) > 0.45) return false
    p.y = y
    if (blocked(c, p)) return false
  }
  return true
}
function nearLink(c: Course, a: Node, b: Node) {
  const distanceXZ = distance(a, b)
  if (Math.abs(a.y - b.y) > distanceXZ * 0.99 + 0.038) return
  const n = Math.ceil(distanceXZ / 0.139)
  for (let i = 1; i < n; i++) {
    const p = blend(a, b, i / n)
    const f = floorAt(c, p.x, p.z, p.y + 0.058)
    if (!f || Math.abs(planeY(f, p.x, p.z) - p.y) > 0.069 || blocked(c, p)) return
  }
  const len = Math.hypot(distanceXZ, b.y - a.y) * 0.5 * (a.weight + b.weight)
  a.edges.push({ to: b, length: len })
  b.edges.push({ to: a, length: len })
}
function makeNode(p: Point, weight = 1): Node {
  return { ...point(p.x, p.y, p.z), edges: [], weight, settled: false, cost: Infinity }
}
/** Layered lattice + reverse Dijkstra. No course IDs, solutions or authored waypoints. */
export class Navigation {
  private nodes: Node[] = []
  private columns = new Map<number, Node[]>()
  readonly spacing: number
  private pin: Node
  jumps: { start: Point; end: Point; land: Point }[] = []
  private key(x: number, z: number) {
    return x + z * 2048
  }
  constructor(public course: Course) {
    const c = course
    const area = c.faces.reduce(
      (sum, f) =>
        sum + Math.abs((f.b.x - f.a.x) * (f.c.z - f.a.z) - (f.c.x - f.a.x) * (f.b.z - f.a.z)) / 2,
      0,
    )
    const step = (this.spacing = Math.max(0.36, Math.sqrt(area / 4500)))
    for (const f of c.faces) {
      if (f.roof) continue
      const x0 = Math.ceil(Math.min(f.a.x, f.b.x, f.c.x) / step),
        x1 = Math.floor(Math.max(f.a.x, f.b.x, f.c.x) / step)
      const z0 = Math.ceil(Math.min(f.a.z, f.b.z, f.c.z) / step),
        z1 = Math.floor(Math.max(f.a.z, f.b.z, f.c.z) / step)
      for (let i = x0; i <= x1; i++)
        for (let j = z0; j <= z1; j++) {
          const x = i * step,
            z = j * step
          if (!contains(f, x, z)) continue
          const y = planeY(f, x, z),
            key = this.key(i, j)
          const column = this.columns.get(key) ?? []
          if (column.some((v) => Math.abs(v.y - y) < 0.12)) continue
          const p = point(x, y, z)
          if (blocked(c, p, 0.018)) continue
          let weight = blocked(c, p, 0.195) ? 1.16 : 1
          const finish = underfoot(patchAt(c, x, y, z), f.surface)
          if (finish === 'sand') weight += 1.17
          if (finish === 'rough') weight += 0.48
          const v = makeNode(p, weight)
          this.nodes.push(v)
          column.push(v)
          this.columns.set(key, column)
        }
    }
    this.pin = makeNode(c.cup)
    for (const a of this.nodes) {
      const i = Math.round(a.x / step),
        j = Math.round(a.z / step)
      for (const [di, dj] of [
        [1, 0],
        [0, 1],
        [1, 1],
        [1, -1],
      ]) {
        const column = this.columns.get(this.key(i + di, j + dj))
        if (column) for (const b of column) nearLink(c, a, b)
      }
      if (distance(a, this.pin) < step * 1.93) nearLink(c, a, this.pin)
    }
    for (const p of c.hole.parts)
      if (p.kind === 'ramp' && p.rise !== 0) {
        const end = trackSection(p, 1).center,
          entry = trackSection(p, 0.69).center
        const v = this.closest(entry, false)
        if (!v) continue
        let best: Node | undefined,
          cost = Infinity
        const sin = Math.sin(p.yaw * DEG),
          cos = Math.cos(p.yaw * DEG)
        for (const q of this.nodes) {
          const x = q.x - end.x,
            z = q.z - end.z
          const along = x * sin - z * cos,
            cross = Math.abs(x * cos + z * sin)
          if (along < 0.28 || along > 11 || cross > 0.34 + along * 0.19 || q.y > end.y + 1) continue
          const score = along + cross * 3
          if (score < cost) {
            best = q
            cost = score
          }
        }
        if (best) {
          // Reverse edge: a launch can reach the landing, not the other way round.
          best.edges.push({ to: v, length: distance(v, best) + 2.4 })
          this.jumps.push({ start: point(p.x, p.y, p.z), end, land: point(best.x, best.y, best.z) })
        }
      }
    this.pin.cost = 0
    const queue = new Queue()
    queue.push(this.pin)
    for (let v = queue.pop(); v; v = queue.pop()) {
      if (v.settled) continue
      v.settled = true
      for (const edge of v.edges) {
        const n = edge.to,
          d = v.cost + edge.length
        if (d < n.cost) {
          n.cost = d
          n.next = v
          queue.push(n)
        }
      }
    }
  }
  private closest(p: Point, reachable = true) {
    const step = this.spacing,
      x = Math.round(p.x / step),
      z = Math.round(p.z / step)
    let best: Node | undefined,
      score = Infinity
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        const column = this.columns.get(this.key(x + i, z + j))
        if (!column) continue
        for (const n of column) {
          if (reachable && !Number.isFinite(n.cost)) continue
          const d = (n.x - p.x) ** 2 + (n.z - p.z) ** 2 + 4 * (n.y - p.y) ** 2
          if (d < score) {
            score = d
            best = n
          }
        }
      }
    return best
  }
  estimate(p: Point) {
    const direct = distance(p, this.pin)
    if (direct < 1.2 && Math.abs(p.y - this.pin.y) < 0.22 && clear(this.course, p, this.pin))
      return direct
    const n = this.closest(p)
    if (!n) return direct + 10
    return n.cost + distance(p, n) + Math.abs(n.y - p.y)
  }
  route(p: Point) {
    const route: Point[] = []
    for (let v = this.closest(p); v && route.length < 600; v = v.next) route.push(point(v.x, v.y, v.z))
    if (!route.length) route.push(point(this.pin.x, this.pin.y, this.pin.z))
    return route
  }
  targets(p: Point) {
    const path = this.route(p)
    const list: Point[] = []
    let farthest: Point | undefined
    for (const v of path) {
      if (distance(v, p) < 0.65) continue
      if (!clear(this.course, p, v)) break
      farthest = v
    }
    if (farthest) list.push(farthest)
    for (const f of [0.33, 0.53, 0.73, 0.88, 0.18, 1]) {
      const v = path[Math.floor((path.length - 1) * f)]
      if (distance(p, v) > 0.98 && list.every((q) => distance(v, q) > 0.58)) list.push(v)
    }
    return list
  }
}
