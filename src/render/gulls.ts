import * as T from 'three'
import { clamp, point, type Point } from '../course/model'
import { Art, tint } from './art'
import type { SceneTime } from './types'

function plumage() {
  const ash = '#bdcbd3',
    white = '#f9f8ee',
    tip = '#363941'
  const bird = new Art(),
    elbow = new Art(),
    hand = new Art()
  bird.put('orb', point(0, 0, 0.017), 0.13, 0.124, 0.328, white)
  bird.put('orb', point(0, 0.039, -0.124), 0.103, 0.103, 0.124, white)
  for (const s of [-1, 1]) {
    bird.put('orb', point(s * 0.043, 0.053, -0.143), 0.012, 0.013, 0.012, tip)
    bird.tri(
      point(0, 0.018, 0.052),
      point(0.092 * s, 0.019, 0.24),
      point(0, 0.041, 0.219),
      ash,
      white,
      white,
    )
  }
  bird.beam(point(0, 0.027, -0.17), point(0, 0.008, -0.236), 0.021, '#f3a332', 'taper')
  // The inner secondaries and a set of tapered black primary feathers.
  // Bake the two sides separately to avoid reflections in instance matrices.
  const inside = (u: number, t: number) =>
    point(
      0.255 * u,
      0.032 * Math.sin(Math.PI * u) - 0.015 * t,
      -0.072 + 0.019 * u + t * (0.214 - 0.096 * u),
    )
  const edge = (u: number, t: number) =>
    point(
      0.346 * u,
      -0.019 * t - 0.019 * u * u,
      -0.053 + 0.114 * u * u + t * (0.118 + 0.064 * u - 0.182 * u * u),
    )
  for (let i = 0; i < 9; i++) {
    const u = i / 9,
      v = (i + 1) / 9
    for (const [a, b] of [
      [0, 0.22],
      [0.22, 0.96],
    ]) {
      elbow.quad(inside(u, a), inside(v, a), inside(v, b), inside(u, b), a ? ash : white, white)
      hand.quad(
        edge(u, a),
        edge(v, a),
        edge(v, b),
        edge(u, b),
        u > 0.53 ? tip : ash,
        u > 0.53 ? tip : white,
      )
    }
    const feather = (u: number, t: number) =>
      point(0.161 + 0.158 * (1 - u) + 0.069 * t, -0.019 - 0.004 * u, 0.012 + 0.072 * u + 0.041 * t)
    hand.quad(
      feather(u, 0),
      feather(v, 0),
      feather(v, 0.88),
      feather(u, 1),
      tint(tip, 0.592 + 0.056 * i),
      i % 3 ? tip : white,
    )
  }
  return { bird: bird.rigidGeometry(), elbow: elbow.rigidGeometry(), hand: hand.rigidGeometry() }
}

/** Heading is the tangent of an ellipse. The body banks into the turn,
 * and the outer wing lags behind the shoulder on the downstroke. */
export function gulls(home: Point, rx: number, rz: number, count: number) {
  const flock = new T.Group()
  flock.userData.drifting = true
  const { bird, elbow, hand } = plumage()
  const plumageMat = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })
  const bodies = new T.InstancedMesh(bird, plumageMat, count)
  const pair = (geometry: T.BufferGeometry) =>
    [geometry, geometry.clone().scale(-1, 1, 1)].map((g) => {
      g.computeVertexNormals()
      return new T.InstancedMesh(g, plumageMat, count)
    })
  const shoulders = pair(elbow),
    wrists = pair(hand)
  const batches = [bodies, ...shoulders, ...wrists]
  flock.add(...batches)
  for (const m of batches) {
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.frustumCulled = false
  }
  const main = new T.Matrix4(),
    wing = new T.Matrix4(),
    local = new T.Matrix4()
  const angle = new T.Euler(0, 0, 0, 'YXZ')
  const fly = (t: number, speed: number) => {
    for (let i = 0; i < count; i++) {
      const radius = rx * (0.684 + 0.277 * Math.sin(i + 1))
      const a = i * 0.214 + t * (0.257 + 0.041 * Math.cos(i)) - 0.546
      const x = home.x + radius * Math.sin(a),
        z = home.z - rz * Math.cos(a) - i * 0.431
      const thermal = Math.sin(1.48 * i + 0.379 * t)
      const y = home.y + 2.18 * thermal + 0.44 * Math.cos(t * 0.937 + i)
      const bank = 0.334 + 0.226 * Math.cos(i + 0.49 * t)
      const yaw = Math.atan2(-radius * Math.cos(a), -rz * Math.sin(a))
      main.makeRotationFromEuler(angle.set(0.063 * Math.cos(t * 0.633), yaw, bank))
      main.setPosition(x, y, z)
      bodies.setMatrixAt(i, main)
      const beat = clamp(1.41 * Math.cos(i * 3.47 + 2.162 * t) + 0.06, 0, 1)
      const phase = t * (13.65 + i * 0.23) + i
      const plume = (0.13 + speed * 0.0069) * Math.cos(0.72 * t + i)
      const up = 0.32 + plume + 0.587 * beat * Math.sin(phase)
      const down = -0.614 - 0.167 * plume + 0.257 * beat * Math.sin(phase - 1.117)
      for (let j = 0; j < 2; j++) {
        const s = j ? -1 : 1
        local.makeRotationZ(s * up).setPosition(0.038 * s, 0.027, -0.007)
        wing.multiplyMatrices(main, local)
        shoulders[j].setMatrixAt(i, wing)
        local.makeRotationZ(s * down).setPosition(0.255 * s, 0, 0)
        wrists[j].setMatrixAt(i, wing.multiply(local))
      }
    }
    for (const m of batches) m.instanceMatrix.needsUpdate = true
  }
  fly(0, 0)
  return {
    flock,
    update(t: SceneTime) {
      fly(t.reduced ? 0 : t.seconds, t.reduced ? 0 : t.wind.speed)
    },
  }
}
