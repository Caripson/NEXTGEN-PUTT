import * as T from 'three'
import { point, clamp, seeded } from '../course/model'
import { Art, tint, place, radialTexture } from './art'

const span = 64
const lanes = [-1, 1]
const pitch = 16
const neon = '#f59156'
function deck(x: number) {
  const phase = x * 0.157
  return {
    y: 0.915 + 0.138 * Math.cos(phase),
    z: 0.863 * Math.sin(phase),
    yaw: Math.atan(0.13549 * Math.cos(phase)),
    tilt: Math.atan(-0.02166 * Math.sin(phase)),
  }
}

function saloon(detail: boolean) {
  const car = new Art()
  car.put('box', point(0, 0.108), 0.721, 0.142, 0.336, '#77819b')
  car.put('box', point(-0.024, 0.207), 0.432, 0.097, 0.301, '#25334a')
  if (detail) {
    car.put('box', point(-0.023, 0.254), 0.395, 0.046, 0.29, '#9f9faf')
    for (const k of lanes) {
      car.put('box', point(-0.054, 0.195, 0.15 * k), 0.024, 0.122, 0.011, '#6e7493')
      if (k > 0) car.put('box', point(0.341, 0.079), 0.057, 0.06, 0.317, '#353342')
      for (const s of lanes)
        car.put(
          'rod',
          point(s * 0.244, 0.06, 0.164 * k),
          0.129,
          0.037,
          0.129,
          '#1b2030',
          0,
          Math.PI * 0.5,
        )
    }
  }
  for (const s of lanes) {
    car.put('box', point(0.368, 0.154, s * 0.115), 0.023, 0.049, 0.091, tint('#fff9dc', 2.45))
    car.put('box', point(-0.368, 0.146, s * 0.116), 0.019, 0.044, 0.077, tint('#ff3a52', 2.21))
  }
  return car.rigidGeometry()
}

/** Traffic is a pair of permanent loops. The ends sit inside the
 * embankments. Speeds are per lane so no car can overtake its neighbour. */
export function viaduct(structure: Art, lights: Art, cx: number, cz: number, fine: boolean) {
  const group = new T.Group()
  const at = (x: number, t = 0, l = 0) => {
    const { y, z } = deck(x)
    return point(cx + x, y + t, cz + z + l)
  }
  const pier = '#364259'
  const pale = '#8196a6'
  const lamps: number[] = []
  const pieces = fine ? 96 : 48
  for (let i = 0; i < pieces; i++) {
    const x = (i / pieces - 0.5) * span
    const next = ((i + 1) / pieces - 0.5) * span
    const { tilt, yaw } = deck((x + next) * 0.5)
    const p = at((x + next) * 0.5)
    const len = (next - x) / Math.cos(yaw)
    structure.put('box', place(p, 0, -0.151), len + 0.076, 0.293, 1.44, '#4e5565', yaw, 0, tilt)
    structure.put('box', place(p, 0, -0.293), len + 0.05, 0.127, 1.06, pier, yaw, 0, tilt)
    if (i % 2 === 0) lights.put('box', place(p, 0, 0.011), len * 0.53, 0.012, 0.028, '#e5c494', yaw)
    for (const s of lanes) {
      structure.beam(at(x, 0.105, s * 0.701), at(next, 0.105, s * 0.701), 0.041, pale, 'box')
      structure.beam(at(x, -0.001, s * 0.701), at(x, 0.123, s * 0.701), 0.031, pale, 'box')
      lights.beam(
        at(x, -0.15, s * 0.728),
        at(next, -0.15, s * 0.728),
        0.034,
        s > 0 ? '#64b2dd' : '#e19869',
        'box',
      )
    }
    if (i % (pieces / 16) === 0) {
      const o = at(x)
      const s = i % (pieces / 8) === 0 ? -1 : 1
      structure.put('box', place(o, 0, -1.25), 0.367, 2.38, 0.637, pier)
      for (const j of lanes) {
        structure.beam(place(o, 0, -1.26), place(o, 0.53 * j, -0.337), 0.119, pale, 'box')
        lights.put('box', place(o, 0, -1.18, 0.334 * j), 0.16, 0.067, 0.047, neon)
      }
      const top = place(o, 0, 0.697, s * 0.604)
      const head = place(top, 0, 0.049, s * -0.257)
      structure.beam(place(o, 0, 0, s * 0.681), top, 0.033, pale, 'box')
      structure.beam(top, head, 0.028, pale, 'box')
      lights.put('box', head, 0.118, 0.068, 0.165, tint('#ffc699', 2.35))
      lamps.push(head.x, head.y, head.z)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(lamps, 3))
  const halo = new T.Points(
    geo,
    new T.PointsMaterial({
      map: radialTexture([
        [0, '#fff6b8bf'],
        [0.147, '#ffd3ab66'],
        [0.51, '#ffa44c1f'],
        [1, '#ff994400'],
      ]),
      size: 2.55,
      blending: T.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    }),
  )
  const vehicles = new T.InstancedMesh(
    saloon(fine),
    new T.MeshBasicMaterial({ vertexColors: true }),
    2 * pitch,
  )
  vehicles.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const livery = ['#c2c2d7', '#bc6058', '#fff3d4', '#9fadcb', '#78a8c9', '#a4a7c7', '#ffffff']
  const rnd = seeded(53511)
  const sites = Array.from({ length: 2 * pitch }, (_, i) => {
    vehicles.setColorAt(i, tint(livery[Math.floor(rnd() * livery.length)]))
    return ((i + 0.112 + rnd() * 0.75) * span) / pitch
  })
  const matrix = new T.Matrix4(),
    rotation = new T.Euler(0, 0, 0, 'YXZ')
  vehicles.frustumCulled = false
  group.add(halo, vehicles)
  const update = (sec: number, light: number) => {
    halo.material.opacity = clamp(0.048 + light * 0.83, 0, 1.24)
    vehicles.material.color.setScalar(0.591 + light * 0.49)
    for (let i = 0; i < sites.length; i++) {
      const s = i < pitch ? 1 : -1
      const x = s * (((sites[i] + sec * (s > 0 ? 2.16 : 2.88)) % span) - span / 2)
      const { y, z, yaw, tilt } = deck(x)
      matrix.makeRotationFromEuler(rotation.set(0, -yaw + (s < 0 ? Math.PI : 0), tilt * s, 'YXZ'))
      matrix.setPosition(cx + x, y, cz + z + s * 0.316)
      vehicles.setMatrixAt(i, matrix)
    }
    vehicles.instanceMatrix.needsUpdate = true
  }
  update(0, 0.85)
  return { group, update }
}
