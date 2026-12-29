import * as T from 'three'
import { DEG, offset, point, type Point } from '../../course/model'
import { Art, tint, place, v3 } from '../art'

const glass = '#182f51'
const steel = '#9bafc9'
const white = '#e5f4ff'
const hub = 0.531
const rim = 0.433
const turn = 2 * Math.PI
const cabins = (fine: boolean) => (fine ? 28 : 12)

/** A double rim is laced with diagonal braces. Its luminous seams rotate
 * with the frame. The passenger cars use a second upright transform. */
function frame(fine: boolean) {
  const panel = new Art()
  const n = cabins(fine) * (fine ? 3 : 2)
  const at = (i: number, r: number, z: number) =>
    point(Math.cos((turn * i) / n) * r, Math.sin((turn * i) / n) * r, z)
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? -1 : 1
    for (const k of fine ? [-1, 1] : [0]) {
      const wall = k * 0.017
      panel.beam(at(i, rim, wall), at(i + 1, rim, wall), fine ? 0.008 : 0.012, white, 'box')
      if (fine) {
        panel.beam(at(i, rim - 0.027, wall), at(i + 1, rim - 0.027, wall), 0.0045, '#c7e4ff', 'box')
        panel.beam(
          at(i, rim - (i % 2 ? 0.027 : 0), wall),
          at(i + 1, rim - (i % 2 ? 0 : 0.027), wall),
          0.0025,
          '#8abbee',
          'box',
        )
        if (i % 3 === 0) panel.beam(at(i, rim, wall), at(i, rim, -wall), 0.005, steel, 'box')
      }
    }
    if (fine ? i % 3 === 0 : i % 2 === 0)
      panel.beam(
        at(i + (fine ? s * 13 : 0), 0.024, s * 0.033),
        at(i, rim, fine ? -s * 0.015 : 0),
        fine ? 0.0029 : 0.0048,
        '#98aacc',
        'box',
      )
  }
  return panel.rigidGeometry()
}
function car(fine: boolean) {
  const art = new Art()
  const w = fine ? 0.044 : 0.068
  const p = point()
  art.put('box', p, w, 0.034, 0.068, glass)
  art.put('box', place(p, 0, 0.002), w + 0.002, 0.016, 0.069, fine ? '#ffe9b8' : '#ffc489')
  if (fine) {
    for (const s of [-1, 1]) {
      art.put('box', place(p, 0, 0.016 * s), w + 0.003, 0.006, 0.072, white)
      art.put('box', place(p, s * w * 0.29), 0.002, 0.032, 0.071, steel)
    }
  }
  return art.rigidGeometry()
}

interface Wheel {
  origin: T.Vector3
  h: number
  angle: number
  phase: number
  rate: number
  paint: T.Color
  fine: boolean
}
interface Batch {
  rows: Wheel[]
  ring: T.InstancedMesh<T.BufferGeometry, T.MeshBasicMaterial>
  cars: T.InstancedMesh<T.BufferGeometry, T.MeshBasicMaterial>
  count: number
}

export class ObservationWheels {
  private entries: Wheel[] = []
  private draws: Batch[] = []
  private euler = new T.Euler(0, 0, 0, 'YXZ')
  private upright = new T.Matrix4()
  private matrix = new T.Matrix4()
  private q = new T.Vector3()
  private size = new T.Vector3()
  get count() {
    return this.entries.length
  }
  add(
    art: Art,
    p: Point,
    yaw: number,
    h: number,
    fine: boolean,
    accent = '#50ddff',
    speed = 3,
    phase = 0,
  ) {
    const at = (x: number, y: number, z = 0) => offset(p, yaw, -z * h, x * h, y * h)
    const a = yaw * DEG
    const base = '#37495e'
    art.put('box', at(0, 0.022), 0.627 * h, 0.052 * h, 0.285 * h, base, a)
    art.put('box', at(0, 0.053), 0.381 * h, 0.032 * h, 0.19 * h, steel, a)
    art.put('box', at(0, 0.076), 0.363 * h, 0.029 * h, 0.167 * h, glass, a)
    art.beam(at(0, hub, -0.107), at(0, hub, 0.107), 0.054 * h, base, fine ? 'round' : 'box')
    for (const s of [-1, 1]) {
      for (const k of [-1, 1]) {
        art.beam(
          at(0, hub, s * 0.079),
          at(k * 0.235, 0.033, s * 0.113),
          h * 0.03,
          steel,
          fine ? 'rod' : 'box',
        )
        if (fine) {
          art.beam(at(0, hub, s * 0.083), at(k * 0.165, 0.033, s * 0.113), h * 0.012, white)
          art.put('box', at(0.23 * k, 0.068, 0.112 * s), h * 0.077, h * 0.083, h * 0.056, white, a)
        }
      }
      if (fine) art.beam(at(0, hub, s * 0.102), at(0, hub, s * 0.113), 0.072 * h, accent, 'round')
    }
    this.entries.push({
      origin: v3(at(0, hub)),
      angle: -a,
      rate: speed * DEG,
      phase: phase * DEG,
      h,
      paint: tint(accent),
      fine,
    })
  }

  build() {
    const group = new T.Group()
    for (const fine of [true, false]) {
      const rows = this.entries.filter((r) => r.fine === fine)
      if (!rows.length) continue
      const count = cabins(fine)
      const build = (geometry: T.BufferGeometry, n: number) => {
        const mesh = new T.InstancedMesh(geometry, new T.MeshBasicMaterial({ vertexColors: true }), n)
        mesh.userData.shutter = true
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        // The entire orbit, rather than its initial phase, is the culling envelope.
        mesh.boundingSphere = new T.Sphere()
        for (const row of rows) mesh.boundingSphere.union(new T.Sphere(row.origin, row.h * 0.53))
        group.add(mesh)
        return mesh
      }
      const ring = build(frame(fine), rows.length)
      const cars = build(car(fine), rows.length * count)
      ring.name = 'Observation rim'
      cars.name = 'Level cabins'
      rows.forEach((v, i) => ring.setColorAt(i, v.paint))
      this.draws.push({ ring, cars, count, rows })
    }
    this.update(0)
    return group
  }
  update(seconds: number, light = 0.76) {
    for (const { ring, cars, count, rows } of this.draws) {
      ring.material.color.setScalar(0.58 + 1.23 * light)
      cars.material.color.setScalar(0.66 + 0.81 * light)
      rows.forEach((v, i) => {
        const phase = v.phase + v.rate * seconds
        this.size.setScalar(v.h)
        this.euler.set(0, v.angle, phase, 'YXZ')
        this.matrix.makeRotationFromEuler(this.euler).scale(this.size).setPosition(v.origin)
        ring.setMatrixAt(i, this.matrix)
        this.upright.makeRotationY(v.angle).scale(this.size)
        for (let j = 0; j < count; j++) {
          const a = (j * turn) / count
          this.q.set(Math.cos(a) * rim, Math.sin(a) * rim, 0).applyMatrix4(this.matrix)
          this.upright.setPosition(this.q)
          cars.setMatrixAt(i * count + j, this.upright)
        }
      })
      ring.instanceMatrix.needsUpdate = cars.instanceMatrix.needsUpdate = true
    }
  }
}
