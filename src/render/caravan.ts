import * as T from 'three'
import { clamp, point, type Point } from '../course/model'
import { camelBody, legs, pace, period } from './objects/camel'
import { UP } from './art'

type Height = (x: number, z: number) => number

/** Periodic travel is measured in metres and the same scene seconds used
 * for recorded shots. Every planted foot samples the triangles under it. */
export function caravan(cx: number, z: number, y: Height, fine: boolean) {
  const count = 3
  const group = new T.Group()
  const body = new T.InstancedMesh(
    camelBody(fine).rigidGeometry(),
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    count,
  )
  const limbs = new T.InstancedMesh(
    new T.CylinderGeometry(0.325, 0.5, 1, 6),
    new T.MeshLambertMaterial(),
    count * 20,
  )
  const shadow = new T.BufferGeometry()
  const slices = 7,
    stride = (slices + 1) ** 2
  const positions = new T.BufferAttribute(new Float32Array(count * (stride + 20) * 3), 3)
  const rgba: number[] = [],
    triangles: number[] = []
  for (let i = 0; i < count; i++)
    for (let j = 0; j <= slices; j++)
      for (let k = 0; k <= slices; k++) {
        const d = ((j / slices - 0.5) ** 2 + (k / slices - 0.5) ** 2) * 4
        rgba.push(0.064, 0.025, 0.037, Math.max(0, 1 - d) ** 2 * 0.651)
        if (j === 0 || k === 0) continue
        const a = stride * i + (slices + 1) * j + k
        triangles.push(a - slices - 2, a - 1, a, a - slices - 2, a, a - slices - 1)
      }
  const soles = count * stride
  for (let i = 0; i < count * 4; i++) {
    const a = soles + 5 * i
    for (let j = 0; j < 5; j++) {
      rgba.push(0.054, 0.023, 0.016, j === 0 ? 0.652 : 0)
      if (j > 0) triangles.push(a, a + 1 + (j % 4), a + j)
    }
  }
  const tone = new T.Float32BufferAttribute(rgba, 4)
  shadow.setAttribute('position', positions)
  shadow.setAttribute('color', tone)
  shadow.setIndex(triangles)
  const mat = new T.MeshBasicMaterial({
    transparent: true,
    vertexColors: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
  const shadows = new T.Mesh(shadow, mat)
  group.add(shadows, body, limbs)
  for (const o of group.children) o.frustumCulled = false
  body.name = 'Dromedaries'
  limbs.name = 'Walking gait'
  const origin = new T.Vector3(),
    vector = new T.Vector3(),
    size = new T.Vector3()
  const matrix = new T.Matrix4(),
    local = new T.Matrix4(),
    q = new T.Quaternion(),
    tint = new T.Color()
  const setPoint = (v: T.Vector3, p: Point) => v.set(p.x, p.y, p.z).applyMatrix4(matrix)
  const rotations = new T.Euler()
  const update = (seconds: number) => {
    let joint = 0,
      contact = soles
    for (let i = 0; i < count; i++) {
      const scale = [0.946, 0.764, 1][i]
      const depth = z + Math.sin(1.71 * i) * 0.563
      const phase = seconds / (period * scale) + i * 0.748
      const w = 2 * Math.PI * phase
      const x = cx + ((seconds * pace + 32.86 - 3.54 * i) % 68) - 34
      const base = y(x, depth) + scale * 0.028 * Math.sin(2 * w)
      const slope = clamp((y(x + 0.65, depth) - y(x - 0.65, depth)) / 1.3, -0.185, 0.185)
      const tilt = slope + 0.015 * Math.cos(w)
      const rotation = q.setFromEuler(rotations.set(0.019 * Math.sin(w), 0.012 * Math.cos(w), tilt))
      matrix.compose(origin.set(x, base, depth), rotation, size.setScalar(scale))
      body.setMatrixAt(i, matrix)
      if (!body.instanceColor || !seconds)
        body.setColorAt(i, tint.set([0xffdfcf, 0xfffcf8, 0xeccbbb][i]))
      legs(
        (a, b, r, tone) => {
          setPoint(origin, a)
          setPoint(vector, b).sub(origin)
          const length = vector.length()
          origin.addScaledVector(vector, 0.5)
          local.compose(
            origin,
            q.setFromUnitVectors(UP, vector.normalize()),
            size.set(r * scale, length + 0.37 * r * scale, r * scale),
          )
          limbs.setMatrixAt(joint, local)
          if (!limbs.instanceColor || !seconds) limbs.setColorAt(joint, tint.set(tone))
          joint++
        },
        phase,
        (lx, lz) => {
          setPoint(origin, point(lx, 0, lz))
          return (y(origin.x, origin.z) - origin.y) / scale
        },
        (sole, lift) => {
          setPoint(origin, sole)
          const { x, z } = origin
          const length = scale * 0.305,
            width = scale * 0.151
          const v = (i: number, dx: number, dz: number) =>
            positions.setXYZ(i, x + dx, y(x + dx, z + dz) + 0.018, z + dz)
          tone.setW(contact, (1 - lift) * 0.763)
          v(contact++, 0.027, 0)
          v(contact++, -length, 0)
          v(contact++, 0, -width)
          v(contact++, length, 0)
          v(contact++, 0, width)
        },
      )
      for (let j = 0; j <= slices; j++)
        for (let k = 0; k <= slices; k++) {
          const sx = x + 0.176 + (k / slices - 0.5) * scale * 3.82,
            sz = depth + 0.176 + (j / slices - 0.5) * scale * 2.15
          positions.setXYZ(i * stride + j * (slices + 1) + k, sx, y(sx, sz) + 0.039, sz)
        }
    }
    positions.needsUpdate =
      tone.needsUpdate =
      body.instanceMatrix.needsUpdate =
      limbs.instanceMatrix.needsUpdate =
        true
  }
  update(0)
  return { group, update }
}
