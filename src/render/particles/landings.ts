import * as T from 'three'
import type { Course } from '../../course/geometry'
import { DEG } from '../../course/model'
import { fallTime, liftTime, petalField, petalFlight, physicalPetals } from '../../simulation/petals'
import type { SceneTime } from '../types'
import { flightRoom, landingBlade, leafSites, type LandingSite } from './leaves'
import { fallingPlant } from './local'

// These folded edges rise only a few millimetres, below the bias of the
// directional shadow map. A soft contact follows each settled petal.
function contactShadow(count: number) {
  const shape = new T.CircleGeometry(1, 10)
  const colours = new T.BufferAttribute(new Float32Array(shape.attributes.position.count * 4), 4)
  colours.setW(0, 0.62)
  shape.setAttribute('color', colours)
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetUnits: -1,
  })
  const shadow = new T.InstancedMesh(shape, material, count)
  shadow.frustumCulled = false
  shadow.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return shadow
}

/** The last few metres of flight, rest and lift are anchored to dry
 * points on the course. For active petals the simulation owns these
 * points and the exact contact times, even with particles switched off. */
export function petalLandings(root: T.Group, c: Course) {
  const conditions = c.hole.conditions
  const plant = fallingPlant(conditions)
  if (!plant) return
  const active = physicalPetals(conditions)
  const { shape, width, radius, speed, drag } = landingBlade(plant)
  const petals: LandingSite[] = active ? petalField(c).petals : leafSites(c, radius)
  if (!petals.length) return
  const room = petals.map((p) => flightRoom(c, p, radius))
  const material = new T.MeshLambertMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    emissive: plant === 'cherry' ? '#6e142b' : '#000000',
    emissiveIntensity: 0.32,
  })
  const batch = new T.InstancedMesh(shape, material, petals.length)
  batch.name = plant === 'cherry' ? 'Sakura · felt' : 'Leaves · ' + plant
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  batch.receiveShadow = true
  batch.frustumCulled = false
  const shadow = contactShadow(petals.length)
  batch.add(shadow)
  root.add(batch)
  const pose = new T.Object3D()
  return (t: SceneTime) => {
    const env = t.ambience ?? conditions
    batch.visible =
      !t.plan &&
      (active
        ? physicalPetals(env)
        : !t.survey && !t.particlesOff && (!t.ambience || fallingPlant(env) === plant))
    if (!batch.visible) return
    const animate = !t.reduced && !t.particlesOff && !t.survey
    const tick = !active && t.reduced ? 0 : t.tick
    const meanX = env.wind * Math.sin(env.bearing * DEG)
    const meanZ = -env.wind * Math.cos(env.bearing * DEG)
    let count = 0
    shadow.count = 0
    for (let i = 0; i < petals.length; i++) {
      const p = petals[i]
      const flight = petalFlight(p, tick)
      if (flight && !animate) continue
      pose.position.set(p.x, p.y + 0.0048, p.z)
      pose.rotation.set(-Math.PI / 2, p.turn, 0, 'YXZ')
      let scale = p.size
      if (flight) {
        // Work back upwind from touchdown. Let only the last fraction of
        // the path follow the live gust, so a change of wind cannot teleport a petal.
        const lift = flight > 0
        const age = Math.abs(flight)
        const travel = flight * (lift ? 0.82 : drag)
        const gust = Math.max(-0.15, Math.min(0.15, travel))
        // Slow, broad seed heads need to level out sooner than petals
        // or their tips dip into the turf just before contact.
        const descent = age * (lift ? 0.85 : speed)
        const flutter = Math.min(1, age * 4, descent / (radius * 2.4))
        const phase = p.turn + flight * 2.3
        // Brake lateral movement near touchdown. Even the strong winds
        // in the Highlands should not push a seed through a bank.
        const dx = meanX * travel + (t.wind.x - meanX) * gust + flutter * 0.11 * Math.sin(phase)
        const dz = meanZ * travel + (t.wind.z - meanZ) * gust + flutter * 0.12 * Math.cos(phase)
        const height = descent + flutter * 0.024 * Math.sin(phase * 2)
        const reach = Math.min(room[i], height / 0.65)
        const sail = Math.min(1, reach / Math.max(0.001, Math.hypot(dx, dz)))
        pose.position.x += sail * dx
        pose.position.z += sail * dz
        pose.position.y += height
        pose.rotation.x += flutter * 0.92 * Math.cos(phase * 1.53)
        pose.rotation.y += flight * 1.35
        pose.rotation.z = flutter * 0.71 * Math.sin(phase * 1.1)
        scale *= T.MathUtils.smoothstep((lift ? liftTime : fallTime) - age, 0, 0.35)
        if (scale < 0.01) continue
      }
      if (p.tilt) pose.quaternion.premultiply(p.tilt)
      pose.scale.setScalar(scale)
      pose.updateMatrix()
      batch.setMatrixAt(count++, pose.matrix)
      if (!flight) {
        pose.position.y = p.y + 0.001
        pose.scale.set((width + 0.009) * scale, (radius + 0.008) * scale, 1)
        pose.updateMatrix()
        shadow.setMatrixAt(shadow.count++, pose.matrix)
      }
    }
    batch.count = count
    shadow.instanceMatrix.needsUpdate = true
    batch.instanceMatrix.needsUpdate = true
  }
}
