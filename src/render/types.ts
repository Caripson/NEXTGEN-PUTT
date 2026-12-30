import type * as T from 'three'
import type { Part, Conditions } from '../course/model'
import type { Course } from '../course/geometry'
import type { SceneryCut, MarkerVisibility } from './clearance'
import type { windAt } from '../simulation/world'
export type Wind = ReturnType<typeof windAt>
export type Quality = 'auto' | 'low' | 'medium' | 'high'
export type Detail = Exclude<Quality, 'auto'>
export interface SceneTime {
  seconds: number
  /** Temporary atmosphere in the editor. The saved course stays immutable. */
  ambience?: Conditions
  tick: number
  wind: Wind
  daylight: number
  detail: Detail
  reduced: boolean
  particlesOff?: boolean
  survey?: boolean
  inspect?: boolean
  plan?: boolean
  hideScenery?: boolean
  targeting?: Part
  animalTime?: number
  drives?: ReadonlyMap<string, Part>
  phases?: number[]
}
export interface Landscape {
  group: T.Group
  /** Tall bankside props that the orbit can enter on a portrait display. */
  foreground?: SceneryCut | MarkerVisibility
  update: (time: SceneTime) => void
}
export type Designer = (course: Course, detail: Detail) => Landscape
// The mirror sees the coast, supports and lane, never the player, guides or water plane.
// The course overlay uses layer 0 with a fresh depth buffer when viewed from above.
export const WORLD_LAYER = 1
export const WATER_LAYER = 2
export const MIRROR_LAYER = 3
// User-placed props keep their true depth in the 3D inspector. During a
// gameplay survey they sit behind the playable deck for route readability.
export const DECOR_LAYER = 4
