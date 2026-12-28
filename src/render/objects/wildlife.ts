import * as T from 'three'
import { isRaisedFish, swimLevel } from '../../course/pond'
import type { Course } from '../../course/geometry'
import { animalHeight, animalPose, hover } from '../../course/fauna'
import { DEG, type Part } from '../../course/model'
import { objectTints } from '../../course/objects'
import type { SceneTime } from '../types'
import { koiFragment, koiGeometry, koiVertex } from './koi'
import { butterflyFragment, butterflyGeometry, butterflyVertex } from './butterfly'

function phase(id: string) {
  let mix = 33
  for (let i = 0; i < id.length; ++i) mix = Math.imul(mix ^ id.charCodeAt(i), 16777619)
  return (Math.abs(mix) % 4933) * 0.0081
}

/** One draw per species and water pass, including sizes, markings, phases,
 * wind, animated bodies and custom trajectories. Only the selected animal
 * sees the independent clock in the motion editor. */
export function wildlife(
  group: T.Group,
  parts: Part[],
  detail: boolean,
  habitat = false,
  course?: Course,
) {
  const updates: ((t?: SceneTime) => void)[] = []
  for (const groupName of ['koi', 'pond', 'butterfly'] as const) {
    const pond = groupName === 'pond'
    const name = pond ? 'koi' : groupName
    const fish = name === 'koi'
    const school = parts.filter(
      (p) => p.decor === name && (!fish || (!!course && isRaisedFish(p)) === pond),
    )
    if (!school.length) continue
    const geometry = fish ? koiGeometry(detail) : butterflyGeometry(detail)
    const daylight = { value: 1 },
      wind = { value: new T.Vector2() }
    const motion = new T.InstancedBufferAttribute(new Float32Array(school.length * 2), 2).setUsage(
      T.DynamicDrawUsage,
    )
    geometry.setAttribute('motion', motion)
    const coast = pond
      ? new T.InstancedBufferAttribute(new Float32Array(school.length * 3), 3).setUsage(
          T.DynamicDrawUsage,
        )
      : undefined
    if (coast) geometry.setAttribute('coast', coast)
    const material = new T.ShaderMaterial({
      defines: pond ? { NG_POND: 1 } : {},
      vertexShader: fish ? koiVertex : butterflyVertex,
      fragmentShader: fish ? koiFragment : butterflyFragment,
      uniforms: { daylight, wind },
      transparent: fish,
      side: T.DoubleSide,
    })
    material.forceSinglePass = true
    const mesh = new T.InstancedMesh(geometry, material, school.length)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.name = groupName
    mesh.frustumCulled = false
    mesh.userData.drifting = true
    if (fish) mesh.userData.underwater = pond ? 'pond' : 'sea'
    if (fish) mesh.renderOrder = 73
    const carrier = new T.Object3D()
    const seeds = school.map((p, i) => {
      mesh.setColorAt(i, new T.Color(p.color ?? objectTints[name]))
      return phase(p.id)
    })
    const move = (t?: SceneTime) => {
      const now = t && !t.reduced ? t.seconds : 0
      daylight.value = t?.daylight ?? 1
      if (t) wind.value.set(t.wind.x, t.wind.z)
      for (let i = 0; i < school.length; ++i) {
        const base = school[i]
        const draft = !habitat && t?.animalTime !== undefined ? t.drives?.get(base.id) : undefined
        const p = draft ?? base,
          sec = draft ? t!.animalTime! : now
        const { at, yaw } = animalPose(p, sec)
        const h = p.height ?? animalHeight(p)
        const surface = coast && course ? swimLevel(course, at, h) : undefined
        carrier.position.set(at.x, surface?.level ?? at.y + hover(p), at.z)
        // Keep a misplaced animal selectable on the plan while its route
        // is being drawn. In play it disappears at the edge of the pool.
        if (coast)
          coast.setXYZ(
            i,
            surface?.dx ?? 0,
            surface?.dz ?? 0,
            Math.max(surface?.visibility ?? 0, t?.plan ? 0.31 : 0),
          )
        carrier.rotation.set(0, -yaw * DEG, 0, 'YXZ')
        if (!fish) {
          const a = sec * 3.71 + seeds[i]
          carrier.position.y += h * (0.119 * Math.sin(a) + 0.21 * Math.cos(0.55 * a))
          carrier.rotation.x = 0.14 * Math.cos(a * 1.17) - 0.056
          carrier.rotation.z = 0.24 * Math.sin(a * 0.83)
        }
        carrier.scale.setScalar(h)
        carrier.updateMatrix()
        mesh.setMatrixAt(i, carrier.matrix)
        motion.setXY(i, sec, seeds[i])
      }
      if (coast) coast.needsUpdate = true
      mesh.instanceMatrix.needsUpdate = motion.needsUpdate = true
    }
    move()
    group.add(mesh)
    updates.push(move)
  }
  return (t: SceneTime) => {
    for (const update of updates) update(t)
  }
}
