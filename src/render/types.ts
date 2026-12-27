import type * as T from 'three'
import type { Course } from '../course/geometry'
import type { windAt } from '../simulation/world'
export type Wind = ReturnType<typeof windAt>
export type Quality = 'auto' | 'low' | 'medium' | 'high'
export type Detail = Exclude<Quality, 'auto'>
export interface SceneTime {
  seconds: number
  tick: number
  wind: Wind
  daylight: number
  detail: Detail
  reduced: boolean
  survey?: boolean
  phases?: number[]
}
export interface Landscape {
  group: T.Group
  update: (time: SceneTime) => void
}
export type Designer = (course: Course, detail: Detail) => Landscape
export const WORLD_LAYER = 1
