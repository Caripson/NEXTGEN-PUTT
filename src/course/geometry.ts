import {
  DEG,
  direction,
  distance,
  END,
  LEFT,
  RIGHT,
  START,
  blend,
  clamp,
  isArc,
  isTrack,
  offset,
  part,
  point,
  type Hole,
  type Part,
  type Point,
  type Surface,
  type Trim,
} from './model'

import { leaves, maximumDriveArm, orbit, pendulum, pendulumFrame, type MovingBar } from './kinematics'
import { contourMesh, outline, knots, inPatch } from './contour'
import { area, triangulate } from './triangulate'
import {
  curb,
  isRotating,
  moverRadius,
  passage,
  slidePosition,
  sliderRadius,
  rotorRadius,
  gateRadius,
  vertices,
} from './obstacles'

export const R = 0.055
export const CUP = 0.161
export const RAIL = 0.055
export const DECK = 0.16
// Keep the entire pocket inside its own deck, even above another lane.
export const CUP_DEPTH = DECK - 0.002
export const WATER = -0.96
export interface Socket extends Point {
  edge?: number
  yaw: number
  id: string
  width: number
}
export interface Face {
  a: Point
  b: Point
  c: Point
  dx: number
  dz: number
  ux: number
  uz: number
  vx: number
  vz: number
  owner: Part
  surface: Surface
  roof: boolean
}
export interface Wall {
  velocity?: Point
  a: Point
  b: Point
  height: number
  radius: number
  trim: Trim
  owner: Part
  vx: number
  vz: number
  invLength2: number
}
export interface Section {
  left: Point
  right: Point
  center: Point
  yaw: number
}
export interface Strip {
  sections: Section[]
  owner: Part
}
export interface Cell {
  faces: Face[]
  walls: Wall[]
  patches: Part[]
}
interface Bounds {
  minX: number
  maxX: number
  minY: number
  maxY: number
  minZ: number
  maxZ: number
}
interface Reach {
  part: Part
  index: number
  radius: number
}
export interface Course {
  hole: Hole
  tee: Part
  cup: Part
  faces: Face[]
  walls: Wall[]
  strips: Strip[]
  sockets: Socket[]
  movers: Part[]
  reaches: Reach[]
  movingGrid?: Map<number, Reach[]>
  grid: Map<number, Cell>
  coatings: Map<string, Part>
  bounds: Bounds
  maxMovingSpeed: number
}
export function normalize(p: Part): Part {
  return { ...part(p.kind, p.id), ...p }
}
export function trackSection(original: Part, t: number): Section {
  const p = normalize(original)
  const l = p.length ?? 4,
    w = p.width ?? 2.4
  const turn = isArc(p) ? (p.turn ?? 0) : 0
  let f = l * t,
    right = 0
  if (Math.abs(turn) > 0.001) {
    const r = l / (turn * DEG)
    f = r * Math.sin(t * turn * DEG)
    right = r * (1 - Math.cos(t * turn * DEG))
  }
  let h = (p.rise ?? 0) * (p.kind === 'ramp' ? t * t : t)
  if (p.kind === 'hill') h += (p.height ?? 0) * Math.sin(Math.PI * t) ** 2
  const tilt = (p.bank ?? 0) * Math.sin(t * Math.PI) * (Math.sign(turn) || 1)
  const c = offset(p, p.yaw, f, right, h)
  const yaw = p.yaw + turn * t
  return {
    center: c,
    yaw,
    left: offset(c, yaw, 0, -w / 2, (tilt * w) / 2),
    right: offset(c, yaw, 0, w / 2, (-tilt * w) / 2),
  }
}

export function socketsFor(original: Part): Socket[] {
  const p = normalize(original)
  const w = p.width ?? 2.4,
    l = p.length ?? 4
  function socket(at: Point, yaw: number, width = w): Socket {
    return { ...point(at.x, at.y, at.z), id: p.id, yaw, width }
  }
  if (!isTrack(p)) return []
  if (p.kind === 'contour') {
    const boundary = outline(p)
    const edges = knots(p)
    const sign = area(boundary) < 0 ? 1 : -1
    const openings: Socket[] = []
    for (let i = 0; i < edges.length; i++) {
      const a = boundary[i],
        b = boundary[(i + 1) % edges.length]
      const span = distance(a, b)
      if (!edges[i].rail && span >= 0.35)
        openings.push({ ...socket(blend(a, b, 0.5), direction(a, b) + sign * 90, span), edge: i })
    }
    return openings
  }
  if (p.kind === 'green') {
    // Snap the full open chord to the previous edge, not a single tangent point.
    const half = (clamp(360 - Math.abs(p.turn ?? 280), 0, 180) * DEG) / 2
    return [socket(offset(p, p.yaw, (-w / 2) * Math.cos(half)), p.yaw + 180, w * Math.sin(half))]
  }
  const end = trackSection(p, 1)
  const sockets = [socket(p, p.yaw + 180), socket(end.center, end.yaw)]
  if (p.kind === 'fork' || p.kind === 'cross') {
    if (p.kind === 'cross' || !p.mirror)
      sockets.push(socket(offset(p, p.yaw, l / 2, l / 2), p.yaw + 90))
    if (p.kind === 'cross' || p.mirror)
      sockets.push(socket(offset(p, p.yaw, l / 2, -l / 2), p.yaw - 90))
  }
  return sockets
}
const CELL = 1.5
const key = (x: number, z: number) => Math.floor(x / CELL) + 512 * Math.floor(z / CELL)
export function cellAt(course: Course, x: number, z: number) {
  return course.grid.get(key(x, z))
}
// A mover can pass over a gap in the floor. Keep the same grid coordinates
// without extending the visible course bounds or inserting phantom floors.
const empty: readonly Reach[] = []
export const movingMargin = 0.25
export function movingNear(c: Course, b: Point): readonly Reach[] {
  return c.movingGrid ? (c.movingGrid.get(key(b.x, b.z)) ?? empty) : c.reaches
}
function addMover(c: Course, p: Part) {
  const radius = moverRadius(p)
  c.reaches.push({ part: p, index: c.movers.length, radius })
  c.movers.push(p)
  const arm = maximumDriveArm(p)
  c.maxMovingSpeed = Math.max(c.maxMovingSpeed, Math.abs((p.speed ?? 0) * DEG) * arm)
  return radius
}
function indexMotion(c: Course) {
  // The originals have at most three moving obstacles. A short linear
  // scan there costs less than a map lookup. Larger Studio holes benefit
  // from rejecting entire groups before doing any contact calculations.
  if (c.reaches.length <= 3) return
  const grid = new Map<number, Reach[]>()
  for (const body of c.reaches) {
    const { x, z } = body.part
    const radius = body.radius + movingMargin
    const maxX = Math.floor((x + radius) / CELL),
      maxZ = Math.floor((z + radius) / CELL)
    for (let i = Math.floor((z - radius) / CELL); i <= maxZ; i++)
      for (let j = Math.floor((x - radius) / CELL); j <= maxX; j++) {
        const k = j + i * 512
        const hits = grid.get(k)
        if (hits) hits.push(body)
        else grid.set(k, [body])
      }
  }
  c.movingGrid = grid
}
/** Faces whose grid cells meet an axis-aligned rectangle. The same face
 * can touch several cells. Min/max queries need no allocation or dedup. */
export function visitCells(c: Course, a: Point, b: Point, visit: (cell: Cell) => void) {
  const maxX = Math.floor(Math.max(a.x, b.x) / CELL),
    maxZ = Math.floor(Math.max(a.z, b.z) / CELL)
  for (let z = Math.floor(Math.min(a.z, b.z) / CELL); z <= maxZ; z++) {
    for (let x = Math.floor(Math.min(a.x, b.x) / CELL); x <= maxX; x++) {
      const cell = c.grid.get(x + z * 512)
      if (cell) visit(cell)
    }
  }
}
function include(course: Course, vertices: Point[], pad: number, add: (cell: Cell) => void) {
  const bb = course.bounds
  let x0 = Infinity,
    z0 = Infinity,
    x1 = -Infinity,
    z1 = -Infinity
  for (const p of vertices) {
    x0 = Math.min(x0, p.x - pad)
    x1 = Math.max(x1, p.x + pad)
    z0 = Math.min(z0, p.z - pad)
    z1 = Math.max(z1, p.z + pad)
    bb.minY = Math.min(bb.minY, p.y)
    bb.maxY = Math.max(bb.maxY, p.y)
  }
  bb.minX = Math.min(bb.minX, x0)
  bb.minZ = Math.min(bb.minZ, z0)
  bb.maxX = Math.max(bb.maxX, x1)
  bb.maxZ = Math.max(bb.maxZ, z1)
  for (let z = Math.floor(z0 / CELL); z <= Math.floor(z1 / CELL); z++)
    for (let x = Math.floor(x0 / CELL); x <= Math.floor(x1 / CELL); x++) {
      const k = x + z * 512
      let cell = course.grid.get(k)
      if (!cell) {
        cell = { faces: [], walls: [], patches: [] }
        course.grid.set(k, cell)
      }
      add(cell)
    }
}
function addFace(course: Course, owner: Part, a: Point, b: Point, c: Point, roof = false) {
  const bx = b.x - a.x,
    bz = b.z - a.z,
    cx = c.x - a.x,
    cz = c.z - a.z,
    det = bx * cz - bz * cx
  if (Math.abs(det) < 1e-8) return
  const ux = cz / det,
    uz = -cx / det,
    vx = -bz / det,
    vz = bx / det
  const f: Face = {
    a,
    b,
    c,
    ux,
    uz,
    vx,
    vz,
    dx: (b.y - a.y) * ux + (c.y - a.y) * vx,
    dz: (b.y - a.y) * uz + (c.y - a.y) * vz,
    owner,
    surface: owner.surface ?? 'felt',
    roof,
  }
  course.faces.push(f)
  include(course, [a, b, c], R, (cell) => cell.faces.push(f))
}
export function segment(
  owner: Part,
  a: Point,
  b: Point,
  height: number,
  radius: number,
  trim: Trim,
): Wall {
  const vx = b.x - a.x,
    vz = b.z - a.z
  return {
    a,
    b,
    height,
    radius,
    trim,
    owner,
    vx,
    vz,
    invLength2: 1 / Math.max(1e-12, vx * vx + vz * vz),
  }
}
function addWall(course: Course, owner: Part, a: Point, b: Point, height = 0.18, radius = RAIL) {
  const wall = segment(owner, a, b, height, radius, owner.trim ?? course.hole.conditions.border)
  course.walls.push(wall)
  include(course, [a, b], R + radius + 0.02, (cell) => cell.walls.push(wall))
}
function addStrip(course: Course, p: Part, sections: Section[], mask: number) {
  course.strips.push({ sections, owner: p })
  const first = sections[0],
    last = sections.at(-1)!
  if (mask & START) addWall(course, p, first.left, first.right)
  if (mask & END) addWall(course, p, last.left, last.right)
  for (let i = 1; i < sections.length; i++) {
    const a = sections[i - 1],
      b = sections[i]
    const quad = (owner: Part, al: Point, ar: Point, bl: Point, br: Point) => {
      addFace(course, owner, al, ar, bl)
      addFace(course, owner, ar, br, bl)
    }
    const edge = isArc(p) ? clamp((p.edgeWidth ?? 0) / p.width!, 0, 0.85) : 0
    if (edge > 0) {
      const outsideLeft = (p.turn ?? 0) > 0
      const rough: Part = { ...p, surface: 'rough', color: undefined }
      const boundary = (s: Section) => blend(s.left, s.right, outsideLeft ? edge : 1 - edge)
      const u = boundary(a),
        v = boundary(b)
      quad(outsideLeft ? rough : p, a.left, u, b.left, v)
      quad(outsideLeft ? p : rough, u, a.right, v, b.right)
    } else quad(p, a.left, a.right, b.left, b.right)
    if (p.kind === 'tunnel') {
      const h = p.height ?? 1.25
      const top = (q: Point) => point(q.x, q.y + h, q.z)
      addFace(course, p, top(a.left), top(a.right), top(b.left), true)
      addFace(course, p, top(a.right), top(b.right), top(b.left), true)
    }
    const height = p.kind === 'tunnel' ? p.height : undefined
    if (mask & LEFT) addWall(course, p, a.left, b.left, height)
    if (mask & RIGHT) addWall(course, p, a.right, b.right, height)
  }
}
function junction(course: Course, p: Part) {
  const w = p.width!,
    l = p.length!,
    leg = (l - w) / 2,
    mask = p.walls ?? 3
  const branch = (start: Point, yaw: number, length: number, walls: number) => {
    if (length <= 0) return
    const stripe = { ...p, ...start, kind: 'straight' as const, length, yaw }
    addStrip(course, p, [trackSection(stripe, 0), trackSection(stripe, 1)], walls)
  }
  branch(p, p.yaw, leg, mask & 7)
  const fork = p.kind === 'fork'
  branch(offset(p, p.yaw, leg), p.yaw, w, fork ? mask & (p.mirror ? RIGHT : LEFT) : 0)
  branch(offset(p, p.yaw, leg + w), p.yaw, leg, mask & 11)
  for (const sign of [-1, 1]) {
    if (fork && sign === (p.mirror ? 1 : -1)) continue
    branch(offset(p, p.yaw, l / 2, (sign * w) / 2), p.yaw + 90 * sign, leg, mask & 3)
  }
}
function roundGreen(course: Course, p: Part) {
  const r = p.width! / 2,
    arc = Math.abs(p.turn ?? 280)
  const steps = Math.max(16, Math.ceil(arc / 6))
  const ring = (angle: number) => offset(p, p.yaw + angle, r)
  for (let i = 0; i < steps; i++) {
    const a = ring(arc * (i / steps - 0.5)),
      b = ring(arc * ((i + 1) / steps - 0.5))
    addFace(course, p, p, a, b)
    if ((p.walls ?? 3) & (i < steps / 2 ? LEFT : RIGHT)) addWall(course, p, a, b)
  }
  const front = 360 - arc
  for (let i = 0, n = Math.ceil(front / 6); i < n; i++) {
    const a = ring(arc / 2 + (front * i) / n),
      b = ring(arc / 2 + (front * (i + 1)) / n)
    addFace(course, p, p, a, b)
    if ((p.walls ?? 3) & START) addWall(course, p, a, b)
  }
}
export function patchCorners(p: Part) {
  if (p.outline) return outline(p)
  const w = (p.width ?? 2) / 2,
    l = (p.length ?? 2) / 2
  return [
    offset(p, p.yaw, -l, -w),
    offset(p, p.yaw, -l, w),
    offset(p, p.yaw, l, w),
    offset(p, p.yaw, l, -w),
  ]
}
export function compile(hole: Hole): Course {
  const fallback = part('tee', 'missing')
  const s: Course = {
    hole,
    tee: hole.parts.find((p) => p.kind === 'tee') ?? fallback,
    cup: hole.parts.find((p) => p.kind === 'cup') ?? { ...fallback, z: -4 },
    faces: [],
    walls: [],
    strips: [],
    sockets: [],
    movers: [],
    reaches: [],
    grid: new Map(),
    coatings: new Map(),
    maxMovingSpeed: 0,
    bounds: {
      minX: Infinity,
      minY: Infinity,
      minZ: Infinity,
      maxX: -Infinity,
      maxY: -Infinity,
      maxZ: -Infinity,
    },
  }
  for (const raw of hole.parts) {
    const p = normalize(raw)
    s.sockets.push(...socketsFor(p))
    switch (p.kind) {
      case 'island':
      case 'decor':
        break
      case 'tee':
      case 'cup':
        include(s, [p], 0, () => {})
        break
      case 'sand':
      case 'water':
      case 'inlay':
        include(s, patchCorners(p), 0, (c) => c.patches.push(p))
        break
      case 'rail':
        addWall(
          s,
          p,
          offset(p, p.yaw, -p.length! / 2),
          offset(p, p.yaw, p.length! / 2),
          p.height,
          p.width ? p.width / 2 : RAIL,
        )
        break
      case 'gate': {
        for (const sig of [-1, 1]) {
          const a = offset(p, p.yaw, -p.length! / 2, (p.width! * sig) / 2)
          const b = offset(p, p.yaw, p.length! / 2, (p.width! * sig) / 2)
          addWall(s, p, a, b, p.height, 0.12)
        }
        const lintel = (side: number) => offset(p, p.yaw, 0, (side * p.width!) / 2, p.height! - 0.029)
        addWall(s, p, lintel(-1), lintel(1), 0.219, 0.225)
        if (p.speed) addMover(s, p)
        break
      }
      case 'bumper':
        addWall(s, p, p, p, p.height, p.width! / 2)
        break
      case 'wedge': {
        const points = vertices(p)
        for (let i = 0; i < 3; i++) addWall(s, p, points[i], points[(i + 1) % 3], p.height, curb)
        break
      }
      case 'cave':
      case 'pyramidGate':
      case 'castleGate': {
        const { at, jambs, roof, half, edge, radius } = passage(p)
        const h = p.height!
        for (const { a, b } of jambs) addWall(s, p, a, b, h + DECK, radius)
        for (const { x0, x1, y0, y1 } of roof) {
          for (const z of [-half + edge, half - edge])
            addWall(s, p, at(x0, y0, z), at(x1, y1, z), DECK + h - Math.min(y0, y1), edge)
          const a = at(x0, y0 + DECK, -half),
            b = at(x1, y1 + DECK, -half)
          const d = at(x0, y0 + DECK, half),
            e = at(x1, y1 + DECK, half)
          addFace(s, p, a, b, d, true)
          addFace(s, p, d, b, e, true)
        }
        break
      }
      case 'pendulum': {
        const { post } = pendulumFrame(p)
        const top = (side: number, up: number) =>
          offset(p, p.yaw, 0, side * (p.width! * 0.5 + post), up)
        for (const sign of [-1, 1]) {
          const foot = top(sign, 0)
          addWall(s, p, foot, foot, p.height! + post, post)
        }
        addWall(s, p, top(-1, p.height! - post), top(1, p.height! - post), 2 * post, post)
        addMover(s, p)
        break
      }
      case 'shutters':
      case 'orbit':
      case 'turnstile':
      case 'slider':
      case 'rotor': {
        const radius = addMover(s, p)
        include(s, [p], radius, () => {})
        break
      }
      case 'contour': {
        const { points, triangles, boundary } = contourMesh(p)
        for (const [a, b, c] of triangles) addFace(s, p, points[a], points[b], points[c])
        const edges = knots(p)
        for (let i = 0; i < boundary; i++)
          if (edges[i].rail) addWall(s, p, points[i], points[(i + 1) % boundary])
        break
      }
      case 'green':
        roundGreen(s, p)
        break
      case 'cross':
      case 'fork':
        junction(s, p)
        break
      default: {
        const n = isArc(p)
          ? Math.max(6, Math.ceil(Math.abs(p.turn ?? 0) / 5))
          : p.kind === 'hill'
            ? 32
            : p.kind === 'ramp'
              ? 18
              : p.bank
                ? 16
                : 1
        addStrip(
          s,
          p,
          Array.from({ length: n + 1 }, (_, i) => trackSection(p, i / n)),
          p.walls ?? 3,
        )
      }
    }
  }
  for (const p of hole.parts)
    if (p.drape) {
      const support = paintSupport(s, p)
      if (support) s.coatings.set(p.id, support)
    }
  indexMotion(s)
  if (!Number.isFinite(s.bounds.minX))
    s.bounds = { minX: -2, minY: 0, minZ: -5, maxX: 2, maxY: 0, maxZ: 2 }
  return s
}
export const planeY = (f: Face, x: number, z: number) => f.a.y + (x - f.a.x) * f.dx + (z - f.a.z) * f.dz
export function contains(f: Face, x: number, z: number) {
  x -= f.a.x
  z -= f.a.z
  const u = x * f.ux + z * f.uz,
    v = x * f.vx + z * f.vz
  return u >= -1e-7 && v >= -1e-7 && u + v <= 1.0000001
}
export function floorAt(s: Course, x: number, z: number, ceiling = Infinity): Face | undefined {
  const cell = cellAt(s, x, z)
  let top = -Infinity,
    out: Face | undefined
  if (cell)
    for (const f of cell.faces) {
      if (f.roof || !contains(f, x, z)) continue
      const y = planeY(f, x, z)
      if (y <= ceiling && y > top + 1e-7) {
        out = f
        top = y
      }
    }
  return out
}
// Project a painted hazard onto the deck whose height is closest to the
// chosen level. Bind once per compile, never per ball, so the same projection
// is used by rendering, AI and the solver. Probe triangle interiors when
// the centre of a concave shape lies in its cut-out.
export function paintSupport(s: Course, p: Part) {
  const at = (x: number, z: number) => {
    const cell = cellAt(s, x, z)
    let nearest = Infinity,
      out: Part | undefined
    if (cell)
      for (const f of cell.faces) {
        if (f.roof || f.owner.id === p.id || !contains(f, x, z)) continue
        const d = Math.abs(planeY(f, x, z) - p.y)
        if (d < nearest - 1e-7) {
          out = f.owner
          nearest = d
        }
      }
    return out
  }
  const main = inPatch(p, p.x, p.z) && at(p.x, p.z)
  if (main) return main
  const rim = patchCorners(p)
  for (const [a, b, c] of triangulate(rim)) {
    const host = at((rim[a].x + rim[b].x + rim[c].x) / 3, (rim[a].z + rim[b].z + rim[c].z) / 3)
    if (host) return host
  }
  for (const q of rim) {
    const host = at(q.x, q.z)
    if (host) return host
  }
}
export const PATCH_ABOVE = 0.06,
  PATCH_BELOW = 0.14
export function patchAt(s: Course, x: number, y: number, z: number): Part | undefined {
  const cell = cellAt(s, x, z)
  if (cell)
    // Equal-height relief is drawn in file order. The most recent brush
    // stroke covers earlier strokes, including a return to short felt.
    for (let i = cell.patches.length - 1; i >= 0; i--) {
      const p = cell.patches[i]
      if (p.drape) {
        const owner = s.coatings.get(p.id)
        if (!owner || !inPatch(p, x, z)) continue
        for (const f of cell.faces) {
          if (
            !f.roof &&
            f.owner.id === owner.id &&
            contains(f, x, z) &&
            Math.abs(planeY(f, x, z) - y) < 0.019
          )
            return p
        }
        continue
      }
      if (y > p.y + PATCH_ABOVE || y < p.y - PATCH_BELOW) continue
      if (inPatch(p, x, z)) return p
    }
}
export const phaseAt = (p: Part, seconds: number) => (p.phase ?? 0) + (p.speed ?? 0) * seconds
function bar(p: Part, motion: MovingBar): Wall {
  const { a, b, radius, velocity } = motion
  const wall = segment(p, a, b, p.height!, radius, p.trim ?? 'rubber')
  wall.velocity = velocity
  return wall
}

/** Horizontal sections used by colliders, thumbnails and Studio. A pendulum's
 * sphere and rod use their full 3D distances in the contact solver. */
export function movingWalls(p: Part, seconds: number, y: number): Wall[] {
  const angle = phaseAt(p, seconds)
  if (p.kind === 'shutters') return leaves(p, angle).map((m) => bar(p, m))
  if (p.kind === 'orbit') return [bar(p, orbit(p, angle))]
  if (p.kind === 'pendulum') {
    const { centre, radius } = pendulum(p, angle)
    const slice = (R + radius) ** 2 - (y - centre.y) ** 2
    if (slice <= 0) return []
    const at = point(centre.x, y, centre.z)
    // The overlap test expands every wall by one ball radius.
    return [segment(p, at, at, R, Math.sqrt(slice) - R, p.trim ?? 'brass')]
  }
  if (isRotating(p.kind)) {
    const blade = (yaw: number) =>
      segment(
        p,
        offset(p, yaw, -p.length! / 2),
        offset(p, yaw, p.length! / 2),
        p.height!,
        rotorRadius,
        p.trim ?? 'rubber',
      )
    const yaw = p.yaw + angle
    return p.kind === 'rotor' ? [blade(yaw)] : [blade(yaw), blade(yaw + 90)]
  }
  if (p.kind === 'slider') {
    const a = slidePosition(p, angle)
    return [
      segment(
        p,
        offset(a, p.yaw, 0, -p.length! / 2),
        offset(a, p.yaw, 0, p.length! / 2),
        p.height!,
        sliderRadius,
        p.trim ?? 'rubber',
      ),
    ]
  }
  // Clip each windmill blade against the ball's horizontal slice.
  const result: Wall[] = []
  const h = p.height!,
    axis = p.y + h
  for (let i = 0; i < 4; i++) {
    const a = (angle + i * 90) * DEG,
      c = Math.cos(a),
      r = h - 0.02
    if (Math.abs(c) < 1e-5) continue
    const t = (axis - y) / (r * c)
    if (t < 0 || t > 1 + R / r) continue
    const at = offset(p, p.yaw, 0, Math.sin(a) * r * clamp(t, 0, 1))
    result.push(segment(p, at, at, h * 2, gateRadius, p.trim ?? 'wood'))
  }
  return result
}
export function nearestOnWall(w: Wall, x: number, z: number) {
  const k = clamp(((x - w.a.x) * w.vx + (z - w.a.z) * w.vz) * w.invLength2, 0, 1)
  return blend(w.a, w.b, k)
}
