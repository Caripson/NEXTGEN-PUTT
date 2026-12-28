import { objects } from '../course/objects'
import { point, type Part, type Point } from '../course/model'
import { defaultsFor, type Tool } from './palette'
import { moveBy, pivot, rotateAround } from './selection'

/** These are small, editable arrangements of ordinary Studio primitives.
 * The origin is a placement handle, usually the centre of a passage. */
export interface Assembly {
  name: string
  parts: Part[]
  origin: Point
}
type Entry = [Tool, number, number, number?, Partial<Part>?]
function pieces(...entries: Entry[]): Part[] {
  return entries.map(([tool, x, z, yaw = 0, props], i) => ({
    ...defaultsFor(tool),
    id: 'set-' + i,
    x,
    z,
    yaw,
    ...props,
  }))
}
export const examples = {
  grotto: pieces(
    ['cave', 0, 0, 0, { width: 1.55, height: 1.28, length: 2.28 }],
    ['palm', -1.93, -0.42, -20, { height: 3.72 }],
    ['palm', 2.11, 0.45, 165, { height: 2.88 }],
    ['fern', -1.19, 1.08, -25, { height: 0.67 }],
    ['flowers', 1.23, 1.04, 18, { height: 0.69, color: '#ff7d69' }],
    ['rock', -1.71, 0.83, 26, { height: 1.32 }],
    ['islet', 2, -0.37, 30, { height: 1.38 }],
  ),
  tomb: pieces(
    ['pyramidGate', 0, 0, 0, { width: 1.1, height: 1.06, length: 2.2 }],
    ['obelisk', -1.49, 1.21, 0, { height: 2.0 }],
    ['obelisk', 1.49, 1.21, 0, { height: 2.0 }],
    ['pyramid', -3.54, -2.62, 12, { height: 3.87 }],
    ['dune', 2.25, -1, -50, { height: 1.04 }],
    ['agave', 1.94, 0.76, 24, { height: 0.64 }],
    ['cactus', 2.74, -0.69, 72, { height: 1.69 }],
  ),
  gauntlet: pieces(
    ['bumper', -0.52, 0.81, 0, { width: 0.42, color: '#d83e44' }],
    ['bumper', 0.48, 0.81, 0, { width: 0.42, color: '#e9a23c' }],
    ['bumper', 0, 0, 0, { width: 0.4, color: '#2fbcaf' }],
    ['bumper', -0.52, -0.81, 0, { width: 0.42, color: '#e9a23c' }],
    ['bumper', 0.48, -0.81, 0, { width: 0.42, color: '#d83e44' }],
  ),
  slalom: pieces(
    ['wedge', -0.71, 1.19, 90, { width: 0.92, length: 0.82, height: 0.22 }],
    ['wedge', 0.71, -1.19, -90, { width: 0.92, length: 0.82, height: 0.22 }],
    ['slider', 0, 0, 0, { width: 1.56, length: 0.46, speed: 82, phase: 55 }],
    ['sign', -1.54, 1.44, 12, { height: 0.87 }],
    ['sign', 1.54, -1.28, -12, { height: 0.87, mirror: true }],
  ),
  mill: pieces(
    ['gate', 0, 0, 0, { height: 1.13, width: 2.36, speed: 34 }],
    ['windmill', -2.78, -1.96, 32, { height: 4.08, phase: 22 }],
    ['reeds', 1.57, -1, 22],
    ['reeds', 1.63, -0.43, 83, { height: 1.16 }],
    ['reeds', 1.54, 0.21, 16, { height: 0.62 }],
    ['flowers', -1.62, 0.08, -20, { height: 0.89, color: '#e55c3b' }],
    ['flowers', -1.72, 0.94, -6, { height: 0.62, color: '#ffbb32' }],
  ),
  garden: pieces(
    ['torii', 0, 0, 0, { height: 2.78 }],
    ['bamboo', -2.68, -1, 74],
    ['bamboo', -2.4, 0.51, 0, { height: 2.4 }],
    ['sakura', 2.55, -0.77, 18, { height: 3.41 }],
    ['lantern', -1.56, 0.98, 0, { height: 1.07 }],
    ['lantern', 1.56, 0.98, 0, { height: 1.07 }],
    ['rock', 2.03, -0.11, 18, { height: 0.74 }],
    ['fern', -1.72, -0.3, 36, { height: 0.65 }],
  ),
  lagoon: pieces(
    ['islet', 0, 0, 0, { height: 1.62 }],
    ['palm', -0.22, -0.18, 26, { height: 3.81 }],
    ['palm', 0.48, -0.36, 180, { height: 2.37 }],
    ['fern', -0.69, 0.37, 4, { height: 0.66 }],
    ['flowers', 0.32, 0.56, 55, { height: 0.51, color: '#fc715c' }],
    ['rock', 0.89, 0.43, 35, { height: 0.8 }],
  ),
  pier: pieces(
    ['dock', 0, 0],
    ['longtail', -1.65, -0.07, 5],
    ['buoy', 1.6, -1.7, -10],
    ['buoy', 1.85, 1.69, 40],
  ),
  castle: pieces(
    ['castleGate', 0, 0, 0, { width: 1.18, height: 1.27, length: 1.45 }],
    ['castle', -3.56, -2.32, 22, { height: 4.1 }],
    ['pine', 2.36, -0.88, 0, { height: 3.68 }],
    ['pine', 3.3, -1.86, 22, { height: 2.1 }],
    ['fire', -1.49, 0.95],
    ['fire', 1.49, 0.95],
  ),
  jetty: pieces(
    ['bridge', 0, 2.4, 0, { length: 4.8, width: 2.4 }],
    ['rope', -1.28, 1.2, 90],
    ['rope', 1.28, 1.2, 90],
    ['rope', -1.28, -1.2, 90],
    ['rope', 1.28, -1.2, 90],
    ['lantern', -1.35, 2.34],
    ['lantern', 1.35, 2.34],
    ['lantern', -1.35, -2.34],
    ['lantern', 1.35, -2.34],
  ),
  beach: pieces(
    ['dune', 0, 0, 6, { height: 1.1 }],
    ['parasol', 0.1, -0.28, 0, { height: 1.89 }],
    ['lounger', -0.56, 0.61, 18],
    ['lounger', 0.86, 0.66, -20],
    ['palm', -1.16, -0.58, -36, { height: 3.21 }],
    ['reeds', 1.33, -0.77, 74, { height: 0.51 }],
  ),
  aurora: pieces(
    [
      'spotlight',
      -1.54,
      1.1,
      79,
      {
        height: 1.55,
        color: '#26e6ff',
        lamp: { distance: 1.71, rise: 0, radius: 1.65, intensity: 1.42 },
      },
    ],
    [
      'spotlight',
      1.54,
      -1.1,
      -104,
      {
        height: 1.42,
        color: '#ff5f87',
        lamp: { distance: 1.79, rise: 0, radius: 1.88, intensity: 1.55 },
      },
    ],
    ['geode', -1.63, -1.43, -12, { height: 0.805 }],
    ['geode', 1.78, 1.43, 19, { height: 0.671 }],
    ['fern', -1.74, -0.71, 10, { height: 0.54 }],
    ['fern', 1.84, 0.77, 24, { height: 0.67 }],
  ),
  clockwork: pieces(
    ['pendulum', 0, 1.08, 0, { width: 1.6, height: 1.05, speed: 83, phase: 22 }],
    ['shutters', 0, -1.08, 0, { width: 1.48, height: 0.367, length: 0.8, speed: 166, phase: 15 }],
    ['gardenLight', -1.491, 1.12],
    ['gardenLight', 1.491, 1.12],
    ['gardenLight', -1.722, -1.08],
    ['gardenLight', 1.722, -1.08],
  ),
  quay: pieces(
    ['wheel', 0, 0, 20, { height: 5.11 }],
    ['lightTree', 3.04, 0.46, 13, { height: 3.72 }],
    ['lightTree', -3.11, -0.66, 11, { height: 2.99 }],
    [
      'spotlight',
      1.9,
      1.85,
      -42,
      {
        height: 1.06,
        color: '#ff6fba',
        lamp: { distance: 2.34, rise: 1.52, radius: 1.54, intensity: 1.4 },
      },
    ],
    ['skyscraper', 1.49, -2.62, -23, { height: 6.17 }],
    ['skyscraper', -1.03, -3.04, 13, { height: 4.15 }],
  ),
  jump: pieces(
    ['ramp', 0, 1.55, 0, { width: 2.1, length: 1.55, rise: 0.45 }],
    ['landing', 0, -2.28, 0, { width: 3.1, length: 3.25 }],
    ['gardenLight', -1.2, 0],
    ['gardenLight', 1.2, 0],
    ['gardenLight', -1.7, -2.38],
    ['gardenLight', 1.7, -2.38],
  ),
}
export type Example = keyof typeof examples
export const exampleNames = Object.keys(examples) as Example[]
export const customOrigin = (parts: readonly Part[]) => {
  const origin = pivot(parts)
  // Place structures from their lowest foot, preserving relative elevations.
  // Boats follow the water line. They should not lift a neighbouring pier onto dry land.
  const grounded = parts.filter((p) => !p.decor || !objects[p.decor].floating)
  origin.y = grounded.length ? Math.min(...grounded.map((p) => p.y)) : 0
  return origin
}
export function placeSet(set: Assembly, at: Point, yaw: number) {
  const { parts, origin } = set
  const p = yaw ? rotateAround(parts, yaw, origin) : parts
  return moveBy(p, at.x - origin.x, at.z - origin.z, at.y - origin.y)
}
export const exampleSet = (key: Example, name: string): Assembly => ({
  name,
  parts: examples[key],
  origin: point(),
})
