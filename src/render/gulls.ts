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
  flock.name = 'Coastal gulls'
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
  // Share the thermal, not an exact formation. Each bird can glide
  // ahead and fall back without eventually overtaking a neighbour.
  // Wide coastal layouts still need room for a banked turn. Widen
  // the arc away from the fairway, keeping the near side over water.
  const width = Math.min(16, 0.832 * rx)
  const reach = Math.max(rz, width / 2.4)
  const centerZ = home.z - 1 - (reach - rz) * 1.1
  const rate = 8.12 / (width + reach)
  const bias = (0.43 * (width - reach)) / (width + reach)
  const routes = Array.from({ length: count }, (_, i) => {
    const scale = 0.987 + 0.094 * Math.sin(i * 2.37 + 1)
    return {
      radius: width * scale,
      depth: reach * scale,
      start: (i - (count - 1) / 2) * 0.667 + 0.064 * Math.sin(i * 1.74),
    }
  })
  const fly = (t: number, speed: number) => {
    for (let i = 0; i < count; i++) {
      const { radius, depth, start } = routes[i]
      // Move faster in angle around the ends of the ellipse. With a
      // constant angular rate the birds almost stopped in a head-on turn.
      const drift = t * 0.47 + 0.703 * i
      const phase = start + t * rate + 0.151 * Math.sin(drift)
      const a = phase - bias * Math.sin(2 * phase)
      const da = (rate + 0.151 * 0.47 * Math.cos(drift)) * (1 - 2 * bias * Math.cos(2 * phase))
      const c = Math.cos(a),
        s = Math.sin(a)
      const x = home.x + radius * s,
        z = centerZ - depth * c
      const thermal = 1.48 * i + 0.427 * t
      const rise = t * 1.073 + i
      const y = home.y + 1.64 * Math.sin(thermal) + 0.32 * Math.cos(rise)
      const vy = 1.64 * 0.427 * Math.cos(thermal) - 0.32 * 1.073 * Math.sin(rise)
      const dx = radius * c,
        dz = depth * s,
        tangent = Math.hypot(dx, dz)
      const pitch = Math.atan2(vy, tangent * da)
      // Roll into the bend. The inward acceleration is speed squared
      // times the curvature, with a shallower bank on long glides.
      const bank = -Math.min(0.87, Math.atan2(radius * depth * da * da, 9.81 * tangent))
      main.makeRotationFromEuler(angle.set(pitch, Math.atan2(-dx, -dz), bank))
      main.setPosition(x, y, z)
      bodies.setMatrixAt(i, main)
      const effort = 0.94 * Math.cos(i * 3.47 + 2.162 * t) + 0.24 * Math.sin(thermal) + 0.42
      const burst = clamp(effort, 0, 1)
      const beat = 0.09 + 0.91 * burst * burst * (3 - 2 * burst)
      const stroke = t * (15.92 + i * 0.27) + i + 0.35 * Math.sin(rise)
      const plume = (0.093 + speed * 0.005) * Math.cos(1.37 * t + i)
      const up = 0.27 + plume + 0.64 * beat * Math.sin(stroke)
      const down = -0.435 - 0.31 * plume + 0.33 * beat * Math.sin(stroke - 1.117)
      const trim = 0.044 * Math.sin(1.7 * t + 2.3 * i)
      for (let j = 0; j < 2; j++) {
        const s = j ? -1 : 1
        local.makeRotationZ(s * up + trim).setPosition(0.038 * s, 0.027, -0.007)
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
      // A still airborne bird reads as a frozen animation. Respect
      // reduced motion by leaving the sky clear, including reflections.
      flock.visible = !t.reduced
      if (flock.visible) fly(t.seconds, t.wind.speed)
    },
  }
}
