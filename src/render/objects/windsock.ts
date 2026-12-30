import * as T from 'three'
import { clamp, DEG, type Point } from '../../course/model'
import { Art, place } from '../art'
import type { SceneTime, Wind } from '../types'

/** Integrate a light fabric tube in arc length, from its stiff mouth to
 * the trailing end. Changes of gust lift it without stretching it. */
export function sockProfile(n: number, seconds: number, speed: number, phase = 0) {
  const lift = clamp(speed / 4.7, 0, 1)
  let x = 0.113,
    y = 0.896,
    z = 0
  const rows = []
  // Pressure waves travel away from the mouth. The slower component is
  // shared with the gust, the faster folds are local to the fabric.
  // A changing gust must not multiply the elapsed time. That would make
  // the cloth jump farther with every minute of a long or replayed round.
  const time = seconds * 5.61 + lift * 0.75 + 0.26 * Math.sin(1.63 * seconds + phase)
  for (let i = 0; i <= n; i++) {
    const u = i / n
    const free = lift * u ** 0.86
    const advect = time - 7.06 * u + 0.31 * Math.sin(1.37 * seconds + phase)
    const curl =
      Math.sin(advect + phase) * 0.58 +
      Math.sin(advect * 1.72 + phase * 0.6) * 0.31 +
      Math.sin(advect * 2.23 + phase * 1.8) * 0.11
    const droop = (1 - lift) ** 1.37 * (0.87 + 0.652 * u)
    const pitch = Math.sin(Math.min(1, u * 2.7) * Math.PI * 0.5) * (0.057 + droop + 0.28 * free * curl)
    const yaw =
      0.308 *
      free *
      (0.64 * Math.sin(0.762 * advect + phase * 1.6) + 0.36 * Math.sin(advect * 1.61 - phase))
    const a = Math.sin(pitch),
      b = Math.cos(pitch),
      across = (0.072 - 0.043 * u) * (1 - (1 - lift) * 0.52 * Math.min(1, 2.4 * u))
    rows.push({ x, y, z, across, sin: a, cos: b, lateral: Math.sin(yaw), forward: Math.cos(yaw) })
    x += (0.437 / n) * b * Math.cos(yaw)
    y -= (0.437 / n) * a
    z += (0.437 / n) * b * Math.sin(yaw)
  }
  return rows
}

export class Windsocks {
  private phase = 0
  private masts: { at: Point; height: number; tone: string }[] = []
  private bands: T.InstancedMesh[] = []
  private position?: T.BufferAttribute
  private normals?: T.BufferAttribute
  private segments = 0
  private sides = 0
  private matrix = new T.Matrix4()
  private scale = new T.Vector3()
  add(kit: Art, at: Point, h: number, tone = '#ff502a') {
    if (!this.masts.length) this.phase = 2.74 * at.x + 0.953 * at.z + 1.64 * at.y
    this.masts.push({ at, height: h, tone })
    const rod = (y: number, width: number, span: number, color: string) =>
      kit.put('rod', place(at, 0, h * y), h * width, h * span, h * width, color)
    rod(0.45, 0.014, 0.9, '#b1b8b8')
    rod(0.021, 0.069, 0.042, '#555258')
    rod(0.083, 0.027, 0.093, '#c59d62')
    rod(0.906, 0.023, 0.062, '#9c9989')
    rod(0.467, 0.019, 0.016, '#b8a06a')
    kit.put('orb', place(at, 0, h * 0.945), h * 0.038, h * 0.038, h * 0.038, '#edc879')
  }
  build() {
    const group = new T.Group()
    if (!this.masts.length) return group
    const dense = this.masts.length <= 32
    const n = (this.segments = dense ? 30 : 10)
    const sides = (this.sides = dense ? 18 : 8)
    const bodies: number[][] = [[], []]
    for (let i = 0; i < n; i++)
      for (let j = 0; j < sides; j++) {
        const a = i * sides + j,
          b = i * sides + ((j + 1) % sides)
        bodies[Math.floor((i * 5) / n) % 2].push(a, b, a + sides, b, b + sides, a + sides)
      }
    // The leading ring and four bridles rotate with the wind, but remain
    // taut as the tail falls. They share the pale stripe draw call.
    const o = (n + 1) * sides
    this.position = new T.BufferAttribute(new Float32Array((o + sides * 2 + 24) * 3), 3).setUsage(
      T.DynamicDrawUsage,
    )
    this.normals = new T.BufferAttribute(new Float32Array((o + sides * 2 + 24) * 3), 3).setUsage(
      T.DynamicDrawUsage,
    )
    for (let j = 0; j < sides; j++) {
      const a = j,
        b = (j + 1) % sides,
        angle = (j * 2 * Math.PI) / sides
      const c = Math.cos(angle),
        s = Math.sin(angle)
      this.position.setXYZ(o + j, 0.105, 0.896 + 0.073 * c, 0.073 * s)
      this.normals.setXYZ(o + j, -0.15, c, s)
      bodies[1].push(o + a, o + b, a, o + b, b, a)
      // Rolled trailing hem. It follows the last ring instead of ending
      // the fabric on a rigid, flat cut through the tube.
      const end = n * sides,
        hem = o + sides
      bodies[1].push(end + a, end + b, hem + a, end + b, hem + b, hem + a)
    }
    // A flat triangle disappears when seen edge on. Use narrow three-sided
    // cord instead so that the bridles actually reach the pivot from any eye.
    for (let i = 0; i < 4; i++) {
      const j = o + 2 * sides + i * 6
      const t = (i + 0.5) * Math.PI * 0.5,
        c = Math.cos(t),
        s = Math.sin(t)
      for (let k = 0; k < 3; k++) {
        const angle = (k * 2 * Math.PI) / 3
        const a = Math.sin(angle),
          b = Math.cos(angle)
        const nx = -a * 0.57,
          ny = c * a * 0.82 - s * b,
          nz = s * a * 0.82 + c * b
        for (let l = 0; l <= 1; l++) {
          this.position.setXYZ(
            j + k + l * 3,
            0.105 * l + nx * 0.00265,
            0.901 + l * (c * 0.073 - 0.005) + ny * 0.00265,
            s * 0.073 * l + nz * 0.00265,
          )
          this.normals.setXYZ(j + k + l * 3, nx, ny, nz)
        }
        const u = j + k,
          v = j + ((k + 1) % 3)
        bodies[1].push(u, v, u + 3, v, v + 3, u + 3)
      }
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
    const profile = sockProfile(this.segments, seconds, w.speed, this.phase)
    const t = seconds
    const flutter = Math.min(1, w.speed)
    const hem = (this.segments + 2) * sides
    for (let j = 0; j < sides; j++) {
      const a = (j * Math.PI * 2) / sides,
        c = Math.cos(a),
        s = Math.sin(a)
      for (let i = 0; i < profile.length; i++) {
        const row = profile[i],
          index = i * sides + j
        const u = i / this.segments
        const argument = 6.37 * u - t * 5.2 + this.phase
        const fold =
          flutter * u * (0.066 * Math.sin(a * 3 + argument) + 0.043 * Math.cos(a * 5 - argument * 0.86))
        const r = row.across * (1 + fold)
        const dx = row.sin * c * row.forward - s * row.lateral,
          dy = row.cos * c,
          dz = row.sin * c * row.lateral + s * row.forward
        const tx = row.cos * row.forward,
          ty = -row.sin,
          tz = row.cos * row.lateral
        const edge =
          flutter *
          u ** 4 *
          (0.0038 * Math.sin(a * 3 + argument) + 0.0018 * Math.cos(a * 5 + argument * 1.41))
        const x = row.x + r * dx + edge * tx,
          y = row.y + r * dy + edge * ty,
          z = row.z + r * dz + edge * tz
        p.setXYZ(index, x, y, z)
        normal.setXYZ(index, dx + 0.095 * tx, dy + 0.095 * ty, dz + 0.095 * tz)
        if (i === this.segments) {
          p.setXYZ(
            hem + j,
            x + 0.004 * tx + 0.0014 * dx,
            y + 0.004 * ty + 0.0014 * dy,
            z + 0.004 * tz + 0.0014 * dz,
          )
          normal.setXYZ(hem + j, dx - 0.35 * tx, dy - 0.35 * ty, dz - 0.35 * tz)
        }
      }
    }
    p.needsUpdate = normal.needsUpdate = true
    // In still air the two vector components can both be signed zero.
    const yaw = w.speed < 1e-5 ? (90 - w.bearing) * DEG : Math.atan2(-w.z, w.x)
    for (const [index, { at, height }] of this.masts.entries()) {
      const sway =
        Math.min(0.104, w.speed * 0.024) *
        (0.63 * Math.sin(2.19 * t + at.x + at.z) + 0.37 * Math.cos(3.77 * t + this.phase))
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
