import { defaults, part, type Hole, type Decoration, type Kind, type Part } from '../course/model'
import { defaultsFor } from './palette'

/** These are ordinary editable parts, usable as both templates and portable
 * examples. IDs are stable to make the exported JSON reproducible. */
export const scenes = ['temple', 'lagoon', 'keep'] as const
export type Scene = (typeof scenes)[number]
export function example(scene: Scene): Hole {
  const parts: Part[] = []
  const id = () => 'piece' + (parts.length + 1)
  function prop(type: Decoration, x: number, z: number, height: number, yaw = 0) {
    const piece = defaultsFor(type)
    parts.push({ ...piece, id: id(), x, z, height, yaw })
  }
  function add(kind: Kind, x: number, z: number, props: Partial<Part> = {}) {
    parts.push({ ...part(kind, id(), x, z), ...props })
  }
  add('tee', 0, 0)
  add('straight', 0, 1.3, {
    width: 2.72,
    length: 5.8,
    walls: 7,
    surface: scene === 'lagoon' ? 'wood' : 'felt',
  })
  add('straight', 0, -4.5, { width: 2.72, length: 5.8, walls: 11 })
  const conditions = defaults(scene === 'temple' ? 'giza' : scene === 'keep' ? 'highlands' : 'cenote')
  const file: Hole = { id: scene, revision: 1, name: '', conditions, parts, par: 3 }
  if (scene === 'temple') {
    file.name = 'Temple of the Sun'
    file.revision = 2
    conditions.daylight = 0.72
    conditions.border = 'brass'
    conditions.wind = 2.3
    conditions.turf = '#348474'
    add('pyramidGate', 0, -4.115, { height: 1.384, width: 1.07, length: 1.95 })
    add('cup', 0.16, -8.84)
    for (const s of [-1, 1]) {
      prop('obelisk', s * 1.813, -2.61, 2.1)
      prop('pyramid', s * 6.86, -10.51, s === 1 ? 4.85 : 5.64, 21)
      prop('agave', s * 1.963, -1.571, 0.72)
      prop('ruins', s * 3.64, -5.66, 2.32, s * 29)
      prop('cactus', s * 1.948, -7.411, 1.241)
      prop('fire', s * 1.875, -9.197, 0.665)
    }
    prop('acacia', -4.431, -1.734, 2.92)
    prop('dune', 4.153, -2.85, 1.33)
    for (const s of [-1, 1]) prop('sphinx', s * 2.715, -9.967, 1.688, s * 21)
  } else if (scene === 'lagoon') {
    file.name = 'Crystal Lagoon'
    file.revision = 2
    conditions.daylight = 0.48
    conditions.wind = 1.3
    conditions.turf = '#339469'
    add('cave', 0, -4.22, { width: 1.48, length: 2.63, height: 1.529 })
    add('bumper', 0.88, -1.851)
    add('bumper', -0.88, -6.8)
    add('cup', -0.19, -8.86)
    prop('waterfall', -3.54, -6.17, 3.43, 12)
    prop('islet', 4.83, -7.1, 2.08)
    prop('longtail', -6.42, -2.25, 2.18, 30)
    for (const s of [-1, 1]) {
      prop('palm', s * 3.22, -3.69, 3.91 + s * 0.27, s * 62)
      prop('geode', s * 1.961, -2.521, 1.011)
      prop('fern', s * 1.913, -1.21, 0.667)
      prop('lantern', s * 1.454, -0.844, 0.677)
      prop('lantern', s * 1.457, -8.351, 0.748)
      prop('palm', s * 2.174, -9.32, 2.85, s * 36)
    }
  } else {
    file.name = 'The Sea Keep'
    file.revision = 2
    conditions.daylight = 0.863
    conditions.border = 'stone'
    conditions.turf = '#568d48'
    add('castleGate', 0.129, -6.627, { height: 1.662, width: 1.256, length: 0.911 })
    add('slider', 0, -3.46, { width: 1.84, speed: 82 })
    add('cup', 0.141, -9.029)
    for (const s of [-1, 1]) {
      prop('castle', s * 4.77, -9.73, 3.77, s * 15)
      prop('pine', s * 2.21, -4.439, 3.717)
      prop('birch', s * 3.72, -2.341, 3.775)
      prop('hedge', s * 1.818, -3.413, 0.911, 90)
      prop('barrel', s * 1.846, -7.5, 0.76)
      prop('flowers', s * 1.947, -0.976, 0.86)
    }
    prop('sign', -2.205, -1.93, 1.018)
  }
  return file
}
