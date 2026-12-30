import * as T from 'three'
import { culm } from './objects/culm'
import { mitredBoards, moulding, type Cuts } from './objects/moulding'
import type { Finish } from './surfaces/finish'
import { blend, point, type Point } from '../course/model'
export const v3 = (p: Point) => new T.Vector3(p.x, p.y, p.z)
export const UP = new T.Vector3(0, 1, 0)
export type Paint = T.ColorRepresentation
export const tint = (color: Paint, value = 1) => new T.Color(color).multiplyScalar(value)
export const place = (p: Point, x = 0, y = 0, z = 0) => point(p.x + x, p.y + y, p.z + z)
type Form =
  | 'rail'
  | 'lip'
  | 'bush'
  | 'clod'
  | 'crown'
  | 'block'
  | 'box'
  | 'rod'
  | 'taper'
  | 'cane'
  | 'culm'
  | 'cone'
  | 'stone'
  | 'leaf'
  | 'orb'
  | 'sphere'
  | 'hex'
  | 'halfRound'
  | 'round'
const shape = (kind: Form, count = 1) => {
  // Retain every placed object. Reduce tessellation only where hundreds of
  // decorative instances would otherwise dominate an entire mobile frame.
  if (count > 448) {
    if (kind === 'crown' || kind === 'bush') return irregular(0.108, 0.91, 8, 5)
    if (kind === 'clod' || kind === 'block')
      return irregular(kind === 'clod' ? 0.113 : 0.05, kind === 'clod' ? 0.55 : 0.29, 8, 6)
    if (kind === 'orb') return new T.IcosahedronGeometry(0.5, 0)
    if (kind === 'round') return new T.CylinderGeometry(0.5, 0.5, 1, 12)
    if (kind === 'taper' || kind === 'rod')
      return new T.CylinderGeometry(kind === 'taper' ? 0.39 : 0.5, 0.5, 1, 6)
  }
  // Dense fields of shoreline boulders and small firepit stones can keep
  // their irregular silhouette with fewer subdivisions.
  if (kind === 'clod' && count > 96) return irregular(0.123, 0.57, 10, 7)
  switch (kind) {
    case 'rail':
    case 'lip':
      return moulding(kind === 'lip')
    case 'bush':
      return count > 128 ? irregular(0.12, 0.92, 9, 6) : irregular(0.139, 0.91, 12, 8)
    case 'crown':
      return count > 128 ? irregular(0.13, 0.89, 12, 8) : irregular(0.145, 0.88, 16, 11)
    case 'clod':
      return irregular(0.123, 0.57)
    case 'block':
      return irregular(0.05, 0.29)
    case 'box':
      return new T.BoxGeometry()
    case 'rod':
      return new T.CylinderGeometry(0.5, 0.5, 1, count < 60 ? 16 : 8)
    case 'round':
      return new T.CylinderGeometry(0.5, 0.5, 1, 24)
    case 'halfRound':
      // +X half of a vertical cylinder. Its diameter meets the end of a
      // rectangular beam, so the two top faces never cover the same area.
      return new T.CylinderGeometry(0.5, 0.5, 1, 16, 1, false, 0, Math.PI)
    case 'hex': {
      const col = new T.CylinderGeometry(0.483, 0.5, 1, 6).toNonIndexed()
      col.computeVertexNormals()
      return col
    }
    case 'cane':
    case 'culm':
      return culm(kind === 'culm' && count <= 180)
    case 'taper':
      return new T.CylinderGeometry(0.39, 0.5, 1, count < 64 ? 16 : 8)
    case 'cone':
      return new T.ConeGeometry(0.5, 1, 8)
    case 'stone':
      return new T.DodecahedronGeometry(0.5, 0)
    case 'leaf':
      return new T.IcosahedronGeometry(0.55, 0)
    case 'sphere':
      return new T.SphereGeometry(0.5, 24, 16)
    case 'orb':
      return new T.IcosahedronGeometry(0.5, 1)
  }
}
// Warp a continuous unit sphere before instancing it. Random rotations and
// non-uniform axes keep rocks and tree crowns from sharing a single silhouette.
function irregular(rough: number, rounding: number, w = 13, h = 9) {
  const g = new T.SphereGeometry(0.5, w, h)
  const p = g.getAttribute('position')
  // Keep the wavelengths of the lobes longer than the mesh spacing,
  // particularly on the small shrubs in the distance.
  const frequency = rounding > 0.8 ? Math.min(0.81, w / 17) : 1
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const displacement =
      1 +
      rough *
        (0.66 * Math.sin((x * 17 + y * 9) * frequency) +
          0.49 * Math.sin((y * 12 - z * 18) * frequency) +
          0.45 * Math.sin((z * 12 + x * 9) * frequency))
    const curve = (a: number) => Math.sign(a) * 0.5 * (2 * Math.abs(a)) ** rounding * displacement
    p.setXYZ(i, curve(x), curve(y), curve(z))
  }
  g.computeVertexNormals()
  // SphereGeometry duplicates the longitude seam and both poles for UVs.
  // Share the lighting across those splits after displacing the surface.
  const normal = g.getAttribute('normal')
  const average = new T.Vector3(),
    v = new T.Vector3()
  for (let row = 0; row <= h; row++) {
    const first = row * (w + 1)
    const step = row === 0 || row === h ? 1 : w
    average.set(0, 0, 0)
    for (let i = first; i <= first + w; i += step) average.add(v.fromBufferAttribute(normal, i))
    average.normalize()
    for (let i = first; i <= first + w; i += step) normal.setXYZ(i, average.x, average.y, average.z)
  }
  return g
}
interface Instance {
  transform: T.Matrix4
  color: T.Color
  cuts?: Cuts
}
/** Small procedural modelling vocabulary. Each shape bucket is a single GPU draw. */
export class Art {
  constructor(private readonly skin: Finish | Partial<Record<Form | 'mesh', Finish>> = 'paint') {}
  private buckets = new Map<Form, Instance[]>()
  private vertices: number[] = []
  private colors: number[] = []
  private rotation = new T.Quaternion()
  private angle = new T.Euler()
  put(kind: Form, p: Point, w: number, h: number, l: number, color: Paint, yaw = 0, rx = 0, rz = 0) {
    this.rotation.setFromEuler(this.angle.set(rx, -yaw, rz, 'YXZ'))
    this.add(kind, p, w, h, l, color, this.rotation)
  }
  board(
    kind: 'rail' | 'lip' | 'box',
    p: Point,
    w: number,
    h: number,
    l: number,
    color: Paint,
    yaw: number,
    rx: number,
    cuts?: Cuts,
  ) {
    this.rotation.setFromEuler(this.angle.set(rx, -yaw, 0, 'YXZ'))
    const row = this.add(kind, p, w, h, l, color, this.rotation)
    if (row && cuts) row.cuts = cuts
  }
  private add(kind: Form, p: Point, w: number, h: number, l: number, color: Paint, q: T.Quaternion) {
    if (w < 1e-6 || h < 1e-6 || l < 1e-6) return
    let bucket = this.buckets.get(kind)
    if (!bucket) {
      bucket = []
      this.buckets.set(kind, bucket)
    }
    const row: Instance = {
      transform: new T.Matrix4().compose(v3(p), q, new T.Vector3(w, h, l)),
      color: tint(color),
    }
    bucket.push(row)
    return row
  }
  beam(a: Point, b: Point, width: number, color: Paint, kind: Form = 'rod', depth = width) {
    const vector = v3(b).sub(v3(a)),
      len = vector.length()
    this.rotation.setFromUnitVectors(UP, vector.normalize())
    this.add(kind, blend(a, b, 0.5), width, len, depth, color, this.rotation)
  }
  tri(a: Point, b: Point, c: Point, color: Paint, colorB = color, colorC = color) {
    this.vertices.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z)
    for (const paint of [color, colorB, colorC]) {
      const col = tint(paint)
      this.colors.push(col.r, col.g, col.b)
    }
  }
  quad(a: Point, b: Point, c: Point, d: Point, color: Paint, top = color) {
    this.tri(a, b, d, color, color, top)
    this.tri(d, b, c, top, color, top)
  }
  /** Place a repeated sculpture inside this batch without separate draw calls. */
  stamp(template: Art, origin: Point, scale: number, yaw: number, flip = false) {
    const basis = new T.Matrix4().makeRotationY(-yaw)
    basis
      .scale(new T.Vector3((flip ? -1 : 1) * scale, scale, scale))
      .setPosition(origin.x, origin.y, origin.z)
    const tmp = new T.Vector3()
    const mirror = new T.Matrix4().makeScale(-1, 1, 1)
    for (const [kind, bucket] of template.buckets) {
      let out = this.buckets.get(kind)
      if (!out) {
        out = []
        this.buckets.set(kind, out)
      }
      for (const row of bucket) {
        const transform = new T.Matrix4().multiplyMatrices(basis, row.transform)
        // Instance matrices need a positive determinant for correct normals.
        if (flip) transform.multiply(mirror)
        out.push({ transform, color: row.color })
      }
    }
    for (let i = 0; i < template.vertices.length; i += 3) {
      tmp.fromArray(template.vertices, i).applyMatrix4(basis)
      this.vertices.push(tmp.x, tmp.y, tmp.z)
    }
    for (const c of template.colors) this.colors.push(c)
  }
  /** Bake one small rigid assembly for repeated animated instances. */
  rigidGeometry() {
    const positions = [...this.vertices],
      colors = [...this.colors]
    const q = new T.Vector3()
    for (const [kind, bucket] of this.buckets) {
      const geometry = shape(kind),
        indices = geometry.index,
        vertices = geometry.getAttribute('position')
      const n = indices?.count ?? vertices.count
      for (const row of bucket) {
        for (let i = 0; i < n; i++) {
          q.fromBufferAttribute(vertices, indices ? indices.getX(i) : i).applyMatrix4(row.transform)
          positions.push(q.x, q.y, q.z)
          colors.push(row.color.r, row.color.g, row.color.b)
        }
      }
      geometry.dispose()
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geometry.computeVertexNormals()
    return geometry
  }
  build(cast = true, lit = true) {
    const g = new T.Group()
    const paints = new Map<Finish, T.Material>()
    const paint = (kind: Form | 'mesh') => {
      const finish = typeof this.skin === 'string' ? this.skin : (this.skin[kind] ?? 'paint')
      let m = paints.get(finish)
      if (!m) {
        m = lit ? new T.MeshLambertMaterial() : new T.MeshBasicMaterial()
        if (lit) m.userData.finish = finish
        paints.set(finish, m)
      }
      return m
    }
    for (const [kind, bucket] of this.buckets) {
      if ((kind === 'box' || kind === 'rail' || kind === 'lip') && bucket.some((row) => row.cuts)) {
        const profile = shape(kind)
        const mat = paint(kind).clone()
        mat.vertexColors = true
        mat.userData.stems = true
        const mesh = new T.Mesh(mitredBoards(profile, bucket, mat.userData.finish === 'rail'), mat)
        profile.dispose()
        mesh.castShadow = cast
        mesh.receiveShadow = cast
        g.add(mesh)
        continue
      }
      const mesh = new T.InstancedMesh(shape(kind, bucket.length), paint(kind), bucket.length)
      bucket.forEach((v, i) => {
        mesh.setMatrixAt(i, v.transform)
        mesh.setColorAt(i, v.color)
      })
      mesh.castShadow = cast
      mesh.receiveShadow = cast
      g.add(mesh)
    }
    if (this.vertices.length) {
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(this.vertices, 3))
      geo.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
      geo.computeVertexNormals()
      const m = paint('mesh').clone()
      m.vertexColors = true
      m.side = T.DoubleSide
      const mesh = new T.Mesh(geo, m)
      mesh.castShadow = cast
      mesh.receiveShadow = cast
      g.add(mesh)
    }
    return g
  }
}
/** Let Three attach the new materials to existing shader programs before
 * it drops the old references. Only the outgoing draw's materials wait.
 * Geometry, instance buffers, shadows and owned maps are freed as usual. */
export class PendingMaterials {
  private materials = new Set<T.Material>()
  add(material: T.Material) {
    this.materials.add(material)
  }
  release() {
    if (!this.materials.size) return
    for (const material of this.materials) material.dispose()
    this.materials.clear()
  }
}
export function disposeTree(root: T.Object3D, pending?: PendingMaterials) {
  const freed = new Set<unknown>()
  function release(resource: { dispose(): void }) {
    if (!freed.has(resource)) {
      if (pending && resource instanceof T.Material) pending.add(resource)
      else resource.dispose()
      freed.add(resource)
    }
  }
  root.traverse((obj) => {
    if (obj instanceof T.InstancedMesh) release(obj)
    if (obj.customDepthMaterial) release(obj.customDepthMaterial)
    if (obj instanceof T.Light && 'shadow' in obj && obj.shadow) release(obj.shadow as T.LightShadow)
    if (
      obj instanceof T.Mesh ||
      obj instanceof T.Line ||
      obj instanceof T.Points ||
      obj instanceof T.Sprite
    ) {
      if (!(obj instanceof T.Sprite)) release(obj.geometry)
      const mats: T.Material[] = Array.isArray(obj.material) ? obj.material : [obj.material]
      for (const m of mats) {
        for (const v of Object.values(m)) if (v instanceof T.Texture && !v.userData.shared) release(v)
        release(m)
      }
    }
  })
  root.removeFromParent()
}
export function texture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  draw(ctx)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
export function radialTexture(stops: [number, string][]) {
  return texture(128, 128, (ctx) => {
    const f = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [u, color] of stops) f.addColorStop(u, color)
    ctx.fillStyle = f
    ctx.fillRect(0, 0, 128, 128)
  })
}
export function glow(map: T.Texture, at: Point, color: Paint, size: number) {
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map,
      color,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  sprite.scale.setScalar(size)
  sprite.position.copy(v3(at))
  return sprite
}
export function markLayer(root: T.Object3D, layer: number) {
  root.traverse((obj) => obj.layers.set(layer))
}
