import type { Model } from './kit'
import type { Art } from '../art'
import { balloon, stupa } from './bagan'
import { chapel, larch, rorbu } from './alpine'
import { glowArch, iceberg, speleothems } from './minerals'
import { cableCar, neonSign, tower, train } from './metropolis'
import type { Decoration } from '../../course/objects'

const landmarks = {
  balloon,
  stupa,
  chapel,
  larch,
  rorbu,
  glowArch,
  iceberg,
  stalagmite: speleothems,
  cableCar,
  neonSign,
  radioTower: tower,
  skyTrain: train,
} satisfies Partial<Record<Decoration, (model: Model, light: Art) => void>>

export type Landmark = keyof typeof landmarks

/** Studio copies and the background landscape use exactly the same meshes. */
export function landmark(model: Model, light: Art) {
  const id = model.p.decor
  if (!id || !Object.hasOwn(landmarks, id)) return false
  landmarks[id as Landmark](model, light)
  return true
}
