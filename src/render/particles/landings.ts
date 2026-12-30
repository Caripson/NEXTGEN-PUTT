import * as T from 'three'
import type { Course } from '../../course/geometry'
import { DEG } from '../../course/model'
import { fallTime, liftTime, petalField, petalFlight, physicalPetals } from '../../simulation/petals'
import { petalShape } from '../objects/petal'
import type { SceneTime } from '../types'

// These folded edges rise only a few millimetres, below the bias of the
// directional shadow map. A soft contact follows each settled petal.
function contactShadow(count: number) {
  const shape = new T.CircleGeometry(1, 10)
  const colours = new T.BufferAttribute(new Float32Array(shape.attributes.position.count * 4), 4)
  colours.setW(0, 0.62)
  shape.setAttribute('color', colours)
  const material = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })
  const shadow = new T.InstancedMesh(shape, material, count)
  shadow.frustumCulled = false
  shadow.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return shadow
}

/** Unlike distant airborne petals, these are part of the playing surface.
 * The simulation supplies the landing sites and exact contact times. */
export function petalLandings(root: T.Group, c: Course) {
  if (!c.hole.conditions.petalDrag) return
  const { petals } = petalField(c)
  if (!petals.length) return
  const shape = new T.BufferGeometry()
  petalShape(shape)
  const pos = shape.getAttribute('position')
  const colours = new T.BufferAttribute(new Float32Array(pos.count * 3), 3)
  const base = new T.Color('#f56183'),
    rim = new T.Color('#fff1ef')
  for (let i = 0; i < pos.count; i++) {
    const colour = base.clone().lerp(rim, (pos.getY(i) + 0.02) * 18 + Math.abs(pos.getX(i)) * 14)
    colours.setXYZ(i, colour.r, colour.g, colour.b)
  }
  shape.setAttribute('color', colours)
  const material = new T.MeshLambertMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    emissive: '#6e142b',
    emissiveIntensity: 0.32,
  })
  const batch = new T.InstancedMesh(shape, material, petals.length)
  batch.name = 'Sakura · felt'
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  batch.receiveShadow = true
  batch.frustumCulled = false
  const shadow = contactShadow(petals.length)
  batch.add(shadow)
  root.add(batch)
  const pose = new T.Object3D()
  return (t: SceneTime) => {
    const env = t.ambience ?? c.hole.conditions
    batch.visible = !t.plan && physicalPetals(env)
    if (!batch.visible) return
    const animate = !t.reduced && !t.particlesOff && !t.survey
    const meanX = env.wind * Math.sin(env.bearing * DEG)
    const meanZ = -env.wind * Math.cos(env.bearing * DEG)
    let count = 0
    shadow.count = 0
    for (const p of petals) {
      const flight = petalFlight(p, t.tick)
      if (flight && !animate) continue
      pose.position.set(p.x, p.y + 0.0048, p.z)
      pose.rotation.set(-Math.PI / 2, p.turn, 0, 'YXZ')
      let scale = p.size
      if (flight) {
        // Work back upwind from touchdown. Let only the last fraction of
        // the path follow the live gust, so a change of wind cannot teleport a petal.
        const lift = flight > 0
        const age = Math.abs(flight)
        const travel = flight * (lift ? 0.82 : 0.26)
        const gust = Math.max(-0.15, Math.min(0.15, travel))
        const flutter = Math.min(1, age * 4)
        const phase = p.turn + flight * 2.3
        pose.position.x += meanX * travel + (t.wind.x - meanX) * gust + flutter * 0.11 * Math.sin(phase)
        pose.position.z += meanZ * travel + (t.wind.z - meanZ) * gust + flutter * 0.12 * Math.cos(phase)
        pose.position.y += age * (lift ? 0.85 : 0.45) + flutter * 0.024 * Math.sin(phase * 2)
        pose.rotation.x += flutter * 0.92 * Math.cos(phase * 1.53)
        pose.rotation.y += flight * 1.35
        pose.rotation.z = flutter * 0.71 * Math.sin(phase * 1.1)
        scale *= T.MathUtils.smoothstep((lift ? liftTime : fallTime) - age, 0, 0.35)
        if (scale < 0.01) continue
      }
      pose.scale.setScalar(scale)
      pose.updateMatrix()
      batch.setMatrixAt(count++, pose.matrix)
      if (!flight) {
        pose.position.y = p.y + 0.001
        pose.scale.set(0.022 * scale, 0.029 * scale, 1)
        pose.updateMatrix()
        shadow.setMatrixAt(shadow.count++, pose.matrix)
      }
    }
    batch.count = count
    shadow.instanceMatrix.needsUpdate = true
    batch.instanceMatrix.needsUpdate = true
  }
}
