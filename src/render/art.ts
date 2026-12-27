import * as T from 'three'
import { blend, point, type Point } from '../course/model'
export const v3 = (p: Point) => new T.Vector3(p.x, p.y, p.z)
export const UP = new T.Vector3(0, 1, 0)
export type Paint = T.ColorRepresentation
export const tint = (color: Paint, value = 1) => new T.Color(color).multiplyScalar(value)
export const place = (p: Point, x = 0, y = 0, z = 0) => point(p.x + x, p.y + y, p.z + z)
type Form = 'box' | 'rod' | 'taper' | 'cone' | 'stone' | 'leaf' | 'orb' | 'hex' | 'round'
const shape = (kind: Form) => {
  switch (kind) {
    case 'box':
      return new T.BoxGeometry()
    case 'rod':
      return new T.CylinderGeometry(0.5, 0.5, 1, 8)
    case 'round':
      return new T.CylinderGeometry(0.5, 0.5, 1, 24)
    case 'hex':
      return new T.CylinderGeometry(0.5, 0.5, 1, 6)
    case 'taper':
      return new T.CylinderGeometry(0.39, 0.5, 1, 8)
    case 'cone':
      return new T.ConeGeometry(0.5, 1, 8)
    case 'stone':
      return new T.DodecahedronGeometry(0.5, 0)
    case 'leaf':
      return new T.IcosahedronGeometry(0.55, 0)
    case 'orb':
      return new T.IcosahedronGeometry(0.5, 1)
  }
}
interface Instance {
  transform: T.Matrix4
  color: T.Color
}
/** Small procedural modelling vocabulary. Each shape bucket is a single GPU draw. */
export class Art {
  private buckets = new Map<Form, Instance[]>()
  private vertices: number[] = []
  private colors: number[] = []
  private rotation = new T.Quaternion()
  private angle = new T.Euler()
  put(kind: Form, p: Point, w: number, h: number, l: number, color: Paint, yaw = 0, rx = 0, rz = 0) {
    this.rotation.setFromEuler(this.angle.set(rx, -yaw, rz, 'YXZ'))
    this.add(kind, p, w, h, l, color, this.rotation)
  }
  private add(kind: Form, p: Point, w: number, h: number, l: number, color: Paint, q: T.Quaternion) {
    if (w < 1e-6 || h < 1e-6 || l < 1e-6) return
    let bucket = this.buckets.get(kind)
    if (!bucket) {
      bucket = []
      this.buckets.set(kind, bucket)
    }
    bucket.push({
      transform: new T.Matrix4().compose(v3(p), q, new T.Vector3(w, h, l)),
      color: tint(color),
    })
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
  build(cast = true, lit = true) {
    const g = new T.Group()
    const material = lit ? new T.MeshLambertMaterial() : new T.MeshBasicMaterial()
    for (const [kind, bucket] of this.buckets) {
      const mesh = new T.InstancedMesh(shape(kind), material, bucket.length)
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
      const m = material.clone()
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
export function disposeTree(root: T.Object3D) {
  const freed = new Set<unknown>()
  function release(resource: { dispose(): void }) {
    if (!freed.has(resource)) {
      resource.dispose()
      freed.add(resource)
    }
  }
  root.traverse((obj) => {
    if (obj instanceof T.InstancedMesh) release(obj)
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
        for (const v of Object.values(m)) if (v instanceof T.Texture) release(v)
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
