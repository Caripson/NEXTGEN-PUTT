import * as T from 'three'
import { clamp, DEG, type Point } from '../../course/model'
import { Art, place } from '../art'
import type { SceneTime, Wind } from '../types'

/** Integrate a light fabric tube in arc length, from its stiff mouth to
 * the trailing end. Changes of gust lift it without stretching it. */
export function sockProfile(n: number, seconds: number, speed: number) {
  const lift = clamp(speed / 4.7, 0, 1)
  let x = 0.115,
    y = 0.896,
    z = 0
  const rows = []
  for (let i = 0; i <= n; i++) {
    const u = i / n
    const pulse = lift * (0.29 + 0.71 * u)
    const phase = 8.14 * u - seconds * 6.13
    const pitch =
      Math.sin(Math.min(1, u * 2.7) * Math.PI * 0.5) *
      (0.057 + (1 - lift) ** 1.35 * (0.83 + 0.628 * u) + pulse * 0.146 * Math.sin(phase))
    const yaw = 0.24 * pulse * Math.sin(0.82 * phase + 1.23)
    const a = Math.sin(pitch),
      b = Math.cos(pitch)
    const across = (0.091 - 0.05 * u) * (1 - (1 - lift) * 0.43 * Math.min(1, 2.4 * u))
    rows.push({ x, y, z, across, sin: i ? a : 0, cos: i ? b : 1 })
    x += (0.437 / n) * b * Math.cos(yaw)
    y -= (0.437 / n) * a
    z += (0.437 / n) * b * Math.sin(yaw)
  }
  return rows
}

export class Windsocks {
  private masts: { at: Point; height: number; tone: string }[] = []
  private bands: T.InstancedMesh[] = []
  private position?: T.BufferAttribute
  private normals?: T.BufferAttribute
  private segments = 0
  private sides = 0
  private matrix = new T.Matrix4()
  private scale = new T.Vector3()
  add(kit: Art, at: Point, h: number, tone = '#ff502a') {
    this.masts.push({ at, height: h, tone })
    const rod = (y: number, width: number, span: number, color: string) =>
      kit.put('rod', place(at, 0, h * y), h * width, h * span, h * width, color)
    rod(0.45, 0.014, 0.9, '#b1b8b8')
    rod(0.021, 0.069, 0.042, '#555258')
    rod(0.083, 0.027, 0.093, '#c59d62')
    rod(0.906, 0.023, 0.062, '#475359')
    rod(0.467, 0.019, 0.016, '#375263')
    kit.put('orb', place(at, 0, h * 0.945), h * 0.038, h * 0.038, h * 0.038, '#edc879')
  }
  build() {
    const group = new T.Group()
    if (!this.masts.length) return group
    const dense = this.masts.length <= 32
    const n = (this.segments = dense ? 20 : 10)
    const sides = (this.sides = dense ? 14 : 8)
    const bodies: number[][] = [[], []]
    for (let i = 0; i < n; i++)
      for (let j = 0; j < sides; j++) {
        const a = i * sides + j,
          b = i * sides + ((j + 1) % sides)
        bodies[Math.floor((i * 5) / n) % 2].push(a, a + sides, b, b, a + sides, b + sides)
      }
    // The leading ring and four bridles rotate with the wind, but remain
    // taut as the tail falls. They share the pale stripe draw call.
    const o = (n + 1) * sides
    this.position = new T.BufferAttribute(new Float32Array((o + sides + 12) * 3), 3).setUsage(
      T.DynamicDrawUsage,
    )
    this.normals = new T.BufferAttribute(new Float32Array((o + sides + 12) * 3), 3).setUsage(
      T.DynamicDrawUsage,
    )
    for (let j = 0; j < sides; j++) {
      const a = j,
        b = (j + 1) % sides,
        angle = (j * 2 * Math.PI) / sides
      const c = Math.cos(angle),
        s = Math.sin(angle)
      this.position.setXYZ(o + j, 0.105, 0.896 + 0.092 * c, 0.092 * s)
      this.normals.setXYZ(o + j, -0.15, c, s)
      bodies[1].push(a, b, o + a, b, o + b, o + a)
    }
    for (let i = 0; i < 4; i++) {
      const j = o + sides + i * 3
      const t = i * Math.PI * 0.5,
        c = Math.cos(t),
        s = Math.sin(t)
      this.position.setXYZ(j, 0.0, 0.908, 0)
      for (const a of [-1, 1])
        this.position.setXYZ(
          j + (a === 1 ? 1 : 2),
          0.106,
          0.896 + c * 0.092 - s * 0.0025 * a,
          s * 0.092 + c * 0.0025 * a,
        )
      for (let k = 0; k < 3; k++) this.normals.setXYZ(j + k, 0, c, s)
      bodies[1].push(j, j + 1, j + 2)
    }
    this.bands = bodies.map((ids, i) => {
      const g = new T.BufferGeometry()
      g.setAttribute('position', this.position!)
      g.setAttribute('normal', this.normals!)
      g.setIndex(ids)
      const mat = new T.MeshLambertMaterial({ side: T.DoubleSide, color: i ? 0xfff6d5 : 0xffffff })
      mat.userData.finish = 'cloth'
      const mesh = new T.InstancedMesh(g, mat, this.masts.length)
      mesh.castShadow = mesh.receiveShadow = this.masts.length < 48
      mesh.frustumCulled = false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      if (!i) this.masts.forEach(({ tone }, index) => mesh.setColorAt(index, new T.Color(tone)))
      group.add(mesh)
      return mesh
    })
    this.wave({ speed: 3.87, x: 3.87, z: 0, bearing: 90 }, 0)
    return group
  }
  private wave(w: Wind, seconds: number) {
    const { position: p, normals: normal, sides } = this
    if (!p || !normal) return
    const profile = sockProfile(this.segments, seconds, w.speed)
    for (let j = 0; j < sides; j++) {
      const a = (j * Math.PI * 2) / sides,
        c = Math.cos(a),
        s = Math.sin(a)
      for (let i = 0; i < profile.length; i++) {
        const row = profile[i],
          index = i * sides + j
        const r =
          row.across *
          (1 +
            0.051 *
              (i / this.segments) *
              Math.sin(
                4 * a - i * 0.51 + Math.min(1, w.speed) * 2.85 * Math.sin(2.1 * seconds - i * 0.12),
              ))
        p.setXYZ(index, row.x + r * row.sin * c, row.y + row.cos * r * c, row.z + s * r)
        normal.setXYZ(index, row.sin * c + 0.11 * row.cos, row.cos * c - 0.11 * row.sin, s)
      }
    }
    p.needsUpdate = normal.needsUpdate = true
    // In still air the two vector components can both be signed zero.
    const yaw = w.speed < 1e-5 ? (90 - w.bearing) * DEG : Math.atan2(-w.z, w.x)
    for (const [index, { at, height }] of this.masts.entries()) {
      const sway = Math.min(0.11, w.speed * 0.032) * Math.sin(3.21 * seconds + at.x + at.z)
      this.matrix
        .makeRotationY(yaw + sway)
        .scale(this.scale.setScalar(height))
        .setPosition(at.x, at.y, at.z)
      for (const m of this.bands) m.setMatrixAt(index, this.matrix)
    }
    for (const m of this.bands) m.instanceMatrix.needsUpdate = true
  }
  update(t: SceneTime) {
    this.wave(t.wind, t.reduced ? 0 : t.seconds)
  }
}
