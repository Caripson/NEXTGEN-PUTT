import * as T from 'three'
import { DEG, offset, point, type Point } from '../../course/model'
import { Art, place, tint, v3 } from '../art'
function tower(art: Art, p: Point, yaw: number, size: number, wall = '#ad5938', elaborate = true) {
  const at = (x: number, y: number, z = 0) => offset(p, yaw, -size * z, x * size, y * size)
  const oak = '#3d3130',
    cream = '#f3dfaf'
  art.put('taper', at(0, 0.35), size * 0.55, size * 0.7, size * 0.55, wall, yaw * DEG)
  art.put('taper', at(0, 0.78), size * 0.43, size * 0.31, size * 0.43, '#876047', yaw * DEG)
  art.put('orb', at(0, 0.97), size * 0.42, size * 0.29, size * 0.43, '#393435', yaw * DEG)
  if (elaborate)
    for (let i = 0; i < 9; i++) {
      const u = i * 0.023
      art.put(
        'round',
        at(0, 0.964 + u),
        size * (0.469 - (0.151 * i) / 9 - (0.054 * i * i) / 81),
        size * 0.025,
        size * (0.45 - 0.023 * i),
        tint('#4a4841', 1 - 0.059 * i),
      )
    }
  for (const s of [-1, 1]) {
    art.beam(at(s * 0.138, 0.666, -0.31), at(s * 0.048, 0.894, -0.34), 0.018 * size, oak)
    art.beam(at(s * 0.048, 0.892, -0.34), at(s * 0.03, 1.128, -0.215), 0.014 * size, oak)
  }
  art.put('rod', at(0, 0.68), size * 0.62, size * 0.047, size * 0.62, oak)
  art.put('box', at(0, 0.12, 0.267), size * 0.133, size * 0.22, size * 0.036, cream, yaw * DEG)
  art.put('box', at(0, 0.12, 0.284), size * 0.099, size * 0.2, size * 0.024, '#283f38', yaw * DEG)
  if (elaborate) {
    // The white timber door, its two flanking planks and the gallery
    // are built on the tower, outside the swept radius of the sails.
    const plank = (x: number, y: number, z: number, w: number, h: number, l: number, c: string) =>
      art.put('box', at(x, y, z), size * w, size * h, size * l, c, yaw * DEG)
    for (let i = 0; i < 5; i++)
      plank((i - 2) * 0.018, 0.12, 0.297, 0.0173, 0.192, 0.005, i % 2 ? '#2f574a' : '#355941')
    for (const y of [0.054, 0.139, 0.197]) plank(0, y, 0.303, 0.094, 0.007, 0.006, oak)
    for (const s of [-1, 1]) {
      art.beam(at(s * 0.076, 0.224, 0.28), at(0, 0.255, 0.28), size * 0.011, cream, 'box')
      art.beam(at(s * 0.076, 0.224, 0.31), at(0, 0.255, 0.31), size * 0.007, oak)
    }
    art.put('orb', at(0.032, 0.119, 0.306), size * 0.012, size * 0.012, size * 0.01, '#f8cb78')
    art.put('round', at(0, 1.158), size * 0.268, size * 0.014, size * 0.246, oak)
    art.put('orb', at(0, 1.146), size * 0.266, size * 0.077, size * 0.249, '#433730')
    art.put('rod', at(0, 1.194), size * 0.022, size * 0.044, size * 0.022, '#814029')
    art.put('orb', at(0, 1.222), size * 0.036, size * 0.037, size * 0.036, '#e1ac55')
    for (let i = 0; i < 16; i++) {
      const q = offset(at(0, 0.695), i * 22.5, 0.293 * size)
      art.beam(q, place(q, 0, size * 0.108), 0.012 * size, cream)
      art.beam(
        offset(at(0, 0.577), i * 22.5, 0.213 * size),
        offset(at(0, 0.657), i * 22.5, 0.278 * size),
        0.013 * size,
        oak,
        'box',
      )
      art.beam(
        place(q, 0, size * 0.048),
        offset(at(0, 0.743), (i + 1) * 22.5, 0.293 * size),
        0.006 * size,
        cream,
        'box',
      )
      art.beam(
        place(q, 0, size * 0.107),
        offset(at(0, 0.802), (i + 1) * 22.5, 0.293 * size),
        0.009 * size,
        cream,
      )
    }
  }
  for (const y of [0.36, 0.55, 0.872])
    for (let i = 0; i < 6; i += elaborate ? 1 : 2) {
      const q = offset(at(0, y), i * 60 + yaw, (0.278 - 0.084 * y) * size)
      art.put('box', q, size * 0.09, size * 0.123, size * 0.026, cream, (i * 60 + yaw) * DEG)
      const heading = i * 60 + yaw
      art.put('box', q, size * 0.064, size * 0.097, size * 0.03, '#292632', heading * DEG)
      const pane = offset(q, heading, 0.016 * size)
      art.put('box', pane, size * 0.0035, size * 0.101, size * 0.006, cream, heading * DEG)
      art.put('box', pane, size * 0.066, size * 0.005, size * 0.004, cream, heading * DEG)
      for (const s of [-1, 1]) {
        art.put(
          'box',
          offset(q, heading, 0, 0.057 * s * size),
          size * 0.026,
          size * 0.112,
          size * 0.022,
          '#334c42',
          heading * DEG,
        )
      }
    }
  return v3(at(0, 0.9, 0.341))
}
function sails(elaborate: boolean) {
  const oak = '#3d3130',
    size = 1
  const rotor = new Art({ mesh: 'cloth', box: 'teak', rod: 'paint' })
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    const end = (l: number, w = 0) =>
      point((Math.sin(a) * l + Math.cos(a) * w) * size, (Math.cos(a) * l - Math.sin(a) * w) * size)
    rotor.beam(point(), end(0.87), size * 0.027, oak, 'box')
    rotor.beam(end(0.235, 0.052), end(0.87, 0.052), size * 0.009, '#845e3e', 'box')
    for (let i = 0; i < 8; i++) {
      const v = 0.227 + 0.08 * i
      const t = v + 0.079
      const panel = (d: number, s: number) => place(end(d, s), 0, 0, (0.005 - 0.079 * s) * size)
      rotor.quad(
        panel(v, 0),
        panel(t, 0),
        panel(t, 0.094),
        panel(v, 0.094),
        tint('#e0ceaa', 0.86 + 0.13 * Math.cos(i)),
      )
    }
    rotor.beam(end(0.135, 0.104), end(0.87, 0.104), size * 0.01, oak)
    if (elaborate)
      for (let j = 0; j < 14; j++)
        rotor.beam(end(0.14 + j * 0.055, -0.02), end(0.14 + j * 0.055, 0.122), size * 0.009, '#70422b')
  }
  rotor.put('orb', point(), size * 0.12, size * 0.12, size * 0.1, '#ce3826')
  return rotor.rigidGeometry()
}
interface Hub {
  center: T.Vector3
  yaw: number
  diameter: number
  phase: number
  rate: number
  detailed: boolean
}

/** One draw for each rotor design. Different rotations do not require new
 * geometry or materials. Time here is the recorded scene time in seconds. */
export class Mills {
  private hubs: Hub[] = []
  private draws: { rows: Hub[]; mesh: T.InstancedMesh }[] = []
  private rotation = new T.Euler(0, 0, 0, 'YXZ')
  private matrix = new T.Matrix4()
  private scale = new T.Vector3()
  get count() {
    return this.hubs.length
  }
  add(
    art: Art,
    p: Point,
    yaw: number,
    diameter: number,
    wall: string | undefined,
    detailed: boolean,
    rate: number,
    phase: number,
  ) {
    const center = tower(art, p, yaw, diameter, wall, detailed)
    this.hubs.push({ center, yaw: -yaw * DEG, diameter, rate, phase, detailed })
  }
  build() {
    const group = new T.Group()
    for (const detailed of [true, false]) {
      const rows = this.hubs.filter((row) => row.detailed === detailed)
      if (!rows.length) continue
      const geometry = sails(detailed)
      const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
      material.userData.finish = 'cloth'
      const mesh = new T.InstancedMesh(geometry, material, rows.length)
      mesh.castShadow = mesh.receiveShadow = true
      mesh.userData.shutter = true
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      this.draws.push({ rows, mesh })
      group.add(mesh)
    }
    this.update(0)
    return group
  }
  update(seconds: number) {
    for (const { rows, mesh } of this.draws) {
      rows.forEach((v, i) => {
        this.rotation.set(0, v.yaw, v.phase + v.rate * seconds, 'YXZ')
        this.matrix.makeRotationFromEuler(this.rotation).scale(this.scale.setScalar(v.diameter))
        this.matrix.setPosition(v.center)
        mesh.setMatrixAt(i, this.matrix)
      })
      mesh.instanceMatrix.needsUpdate = true
    }
  }
}
