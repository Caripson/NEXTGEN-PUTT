import { Points, Mesh, Plane, Vector3, type Object3D, type Material } from 'three'
import { DECK, R, type Course } from '../course/geometry'
import { designBounds, objects } from '../course/objects'
import { DEG, LEFT, RIGHT, type Part, type Place, type Point } from '../course/model'

export { groundShift } from '../course/shore'

/** The skyline generates towers under axis-aligned rooftop straights. Err
 * towards an unsupported bridge if a lower playable triangle spans the site. */
export function clearFoundation(c: Course, p: Part) {
  if (p.yaw !== 0 || !p.width || !p.length) return false
  const x = p.x,
    half = p.width * 0.5
  const front = p.z - p.length
  for (const { a, b, c: d, owner } of c.faces) {
    if (owner.id === p.id || Math.min(a.y, b.y, d.y) > p.y - DECK) continue
    if (Math.max(a.x, b.x, d.x) <= x - half || Math.min(a.x, b.x, d.x) >= x + half) continue
    if (Math.max(a.z, b.z, d.z) <= front || Math.min(a.z, b.z, d.z) >= p.z) continue
    return false
  }
  return true
}

// The LED and the light it casts onto the lane share a colour.
export function stripColour(place: Place, side: number) {
  return place === 'tokyo' ? (side < 0 ? '#62ffff' : '#fd649f') : '#65f6f7'
}

// A terrace light is attached to a physical rail. Opening a side in the
// editor must also remove the luminous strip, spill and planter on that side.
export function terraces(c: Course) {
  const edges = new Map<Part, number[]>()
  if (!['singapore', 'tokyo'].includes(c.hole.conditions.place)) return edges
  for (const { owner } of c.strips) {
    if (
      owner.kind !== 'straight' ||
      owner.y <= 1 ||
      owner.rise ||
      owner.bank ||
      !clearFoundation(c, owner)
    )
      continue
    const walls = owner.walls ?? 3
    const sides: number[] = []
    if (walls & LEFT) sides.push(-1)
    if (walls & RIGHT) sides.push(1)
    edges.set(owner, sides)
  }
  return edges
}

/** Leave space for the author's islands and monuments without changing
 * collision bounds or the play camera's zoom. */
export function sceneryBounds(c: Course) {
  return designBounds(c, true)
}

/** In a short chase view the camera can pass inside a house, a tree or a
 * monument. Clip only the foreground of the decorative meshes in the main
 * colour pass. Keep the uncut models for shadows, reflections and inspection.
 * A vertical plane preserves the complete silhouettes behind the ball. */
export class SceneryCut {
  readonly plane = new Plane(new Vector3(0, 0, 1), 10000)
  private readonly solids: { p: Part; height: number; radius: number; cos: number; sin: number }[] = []
  constructor(decorations: Object3D, parts: Part[]) {
    for (const p of parts) {
      if (!p.decor) continue
      const { group, height: standard, radius } = objects[p.decor]
      if (
        group !== 'buildings' &&
        group !== 'terrain' &&
        p.decor !== 'steamer' &&
        p.decor !== 'rorbu' &&
        p.decor !== 'neonSign' &&
        p.decor !== 'skyTrain' &&
        p.decor !== 'iceberg' &&
        p.decor !== 'hedge' &&
        p.decor !== 'fire'
      )
        continue
      const height = p.height ?? standard
      const angle = p.yaw * DEG
      this.solids.push({
        p,
        height,
        radius: radius * height,
        cos: Math.cos(angle),
        sin: Math.sin(angle),
      })
    }
    const planes = [this.plane]
    decorations.traverse((node) => {
      if (node instanceof Mesh || node instanceof Points) {
        for (const mat of Array.isArray(node.material) ? node.material : [node.material]) {
          // A material can be shared by all the trunks in a grove.
          if (mat.clippingPlanes?.includes(this.plane)) continue
          mat.clippingPlanes = mat.clippingPlanes?.length ? [...mat.clippingPlanes, ...planes] : planes
        }
      }
    })
  }
  off() {
    this.plane.constant = 10000
  }
  follow(eye: Point, ball: Point, clearance = R * 1.6) {
    const n = this.plane.normal
    n.set(ball.x - eye.x, 0, ball.z - eye.z)
    if (n.lengthSq() < 1e-6) n.set(0, -1, 0)
    else n.normalize()
    let gap = clearance
    // A very large prop may straddle the playing surface. Cut past its full
    // footprint so the interior of a stepped pyramid is never left in mid-air.
    for (const { p, height, radius, cos, sin } of this.solids) {
      if (ball.y < p.y - R || ball.y > p.y + height + R) continue
      const x = p.x - ball.x,
        z = p.z - ball.z
      if (Math.abs(x * cos + z * sin) > radius + R || Math.abs(x * sin - z * cos) > radius + R) continue
      const half = radius * (Math.abs(n.x * cos + n.z * sin) + Math.abs(n.x * sin - n.z * cos))
      gap = Math.max(gap, x * n.x + z * n.z + half + R)
    }
    this.plane.constant = -(n.x * ball.x + n.y * ball.y + n.z * ball.z) - gap
  }
}

/** Narrow freestanding objects should never be sliced in half by the
 * foreground plane. Fade the entire assembly only when it crosses the
 * line to the ball. The depth pass for shadows still sees the model. */
export class MarkerVisibility {
  private markers: {
    head: Point
    tail: Point
    materials: Material[]
  }[] = []
  add(root: Object3D, at: Point, height: number) {
    const materials = new Set<Material>()
    root.traverse((node) => {
      if (!(node instanceof Mesh)) return
      for (const m of Array.isArray(node.material) ? node.material : [node.material]) {
        m.transparent = true
        m.forceSinglePass = true
        materials.add(m)
      }
    })
    const head = { ...at, y: at.y + height * 0.896 }
    const tail = { ...head }
    this.markers.push({ head, tail, materials: [...materials] })
    return tail
  }
  private opacity(materials: Material[], amount: number) {
    for (const m of materials) {
      m.opacity = amount
      m.depthWrite = amount > 0.97
      m.colorWrite = amount > 0
    }
  }
  off() {
    for (const marker of this.markers) this.opacity(marker.materials, 1)
  }
  follow(eye: Point, ball: Point) {
    const dx = ball.x - eye.x,
      dy = ball.y - eye.y,
      dz = ball.z - eye.z
    const horizontal = dx * dx + dz * dz
    const span = horizontal + dy * dy
    const gap = (x: number, y: number, z: number, pole = false) => {
      x -= eye.x
      y -= eye.y
      z -= eye.z
      const u = Math.max(
        0,
        Math.min(
          1,
          (x * dx + z * dz + (pole ? 0 : y * dy)) / Math.max(0.000001, pole ? horizontal : span),
        ),
      )
      return Math.hypot(x - u * dx, z - u * dz, pole ? Math.min(0, y - u * dy) : y - u * dy)
    }
    for (const { head, tail, materials } of this.markers) {
      let separation = gap(head.x, head.y, head.z, true)
      for (let i = 0; i <= 4; i++) {
        const f = i * 0.25
        const d = gap(
          head.x + (tail.x - head.x) * f,
          head.y + (tail.y - head.y) * f,
          head.z + (tail.z - head.z) * f,
        )
        separation = Math.min(separation, d - 0.155)
      }
      const t = Math.max(0, Math.min(1, (separation - 0.16) / 0.49))
      this.opacity(materials, t * t * (3 - 2 * t))
    }
  }
}
