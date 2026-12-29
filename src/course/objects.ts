import { drivePlan } from './motion'
import { hover, isAnimal } from './fauna'
import { outline } from './contour'
import type { Course } from './geometry'
import type { Part, Point } from './model'
/** Stable file identifiers. The Studio, file validation, thumbnail generator and
 * placement rings all read this catalogue. Dimensions are in metres. */
export const collections = ['nature', 'terrain', 'buildings', 'waterfront', 'details'] as const
export type Collection = (typeof collections)[number]
function item(group: Collection, height: number, radius: number, floating = false) {
  return { group, height, radius, floating }
}
export const objects = {
  stupa: item('buildings', 5.9, 0.42),
  balloon: item('details', 5.8, 0.37),
  glowArch: item('terrain', 4.4, 0.81),
  stalagmite: item('terrain', 2.57, 0.41),
  chapel: item('buildings', 6.9, 0.31),
  larch: item('nature', 5.15, 0.25),
  rorbu: item('waterfront', 3.9, 0.72),
  iceberg: item('waterfront', 1.65, 0.86, true),
  radioTower: item('buildings', 9.6, 0.23),
  neonSign: item('details', 3.05, 0.21),
  skyTrain: item('details', 1.54, 1.58),
  cableCar: item('details', 2.41, 0.49),
  palm: item('nature', 3.9, 0.45),
  pine: item('nature', 4.4, 0.28),
  bamboo: item('nature', 3.6, 0.24),
  reeds: item('nature', 0.82, 0.38),
  wildflowers: item('nature', 0.67, 0.63),
  flowers: item('nature', 0.85, 0.54),
  sakura: item('nature', 3.3, 0.68),
  birch: item('nature', 4.7, 0.32),
  camel: item('nature', 2.24, 0.735),
  acacia: item('nature', 3.1, 0.84),
  cactus: item('nature', 1.8, 0.29),
  agave: item('nature', 0.83, 0.93),
  fern: item('nature', 0.7, 1),
  hedge: item('nature', 1.05, 1),
  butterfly: item('nature', 0.32, 0.56),
  koi: item('waterfront', 0.68, 0.56, true),
  lotus: item('waterfront', 0.46, 1.43, true),
  rock: item('terrain', 1.3, 0.59),
  basalt: item('terrain', 2, 0.59),
  cliff: item('terrain', 5, 0.54),
  islet: item('terrain', 1.9, 1.02),
  dune: item('terrain', 1.4, 1.65),
  waterfall: item('terrain', 3.5, 0.58),
  geode: item('terrain', 1.18, 0.51),
  stoneArch: item('terrain', 3.6, 1.69),
  mesa: item('terrain', 3.9, 0.62),
  sphinx: item('buildings', 1.9, 0.942),
  pyramid: item('buildings', 3.5, 0.81),
  obelisk: item('buildings', 3, 0.19),
  ruins: item('buildings', 3.65, 0.71),
  torii: item('buildings', 2.8, 0.63),
  pagoda: item('buildings', 4.8, 0.37),
  castle: item('buildings', 3.9, 0.73),
  hut: item('buildings', 2.85, 0.66),
  redHouse: item('buildings', 2.5, 0.8),
  tower: item('buildings', 4.5, 0.21),
  windmill: item('buildings', 3.65, 0.62),
  wheel: item('buildings', 6, 0.48),
  lightTree: item('buildings', 4.7, 0.39),
  skyscraper: item('buildings', 8, 0.25),
  parasol: item('waterfront', 1.92, 0.56),
  lounger: item('waterfront', 0.74, 1.21),
  longtail: item('waterfront', 2.02, 1.19, true),
  steamer: item('waterfront', 3.84, 1.176, true),
  boat: item('waterfront', 2, 1, true),
  buoy: item('waterfront', 0.78, 0.37, true),
  dock: item('waterfront', 0.97, 1.46, true),
  rope: item('details', 0.87, 1.32),
  lantern: item('details', 0.78, 0.26),
  spotlight: item('details', 1.42, 0.201),
  gardenLight: item('details', 1.1, 0.33),
  bench: item('details', 0.9, 0.92),
  barrel: item('details', 0.82, 0.39),
  crate: item('details', 0.86, 0.52),
  windsock: item('details', 2.52, 0.565),
  sign: item('details', 1.19, 0.47),
  fire: item('details', 0.75, 0.64),
  gong: item('details', 1.47, 0.54),
}
export type Decoration = keyof typeof objects
// A swatch appears only on a model with a genuine tintable region.
export const objectTints: Partial<Record<Decoration, string>> = {
  koi: '#fa4b21',
  butterfly: '#19bcff',
  wildflowers: '#ffbe24',
  flowers: '#ff5064',
  sakura: '#ffdbe5',
  birch: '#89a544',
  bamboo: '#808f3f',
  camel: '#b03d2a',
  acacia: '#829039',
  cactus: '#49845f',
  fern: '#388a3c',
  agave: '#659e78',
  hedge: '#417c44',
  waterfall: '#87cadb',
  geode: '#5fe0f0',
  stoneArch: '#d78557',
  sphinx: '#deaf71',
  pyramid: '#ebbe78',
  obelisk: '#dcac75',
  torii: '#d53e26',
  pagoda: '#b42d21',
  castle: '#b3a08d',
  hut: '#b07d44',
  redHouse: '#ae3e31',
  lantern: '#754034',
  gardenLight: '#968d80',
  wheel: '#50ddff',
  lightTree: '#ee5bb7',
  skyscraper: '#365b78',
  stupa: '#c56b39',
  balloon: '#db4325',
  glowArch: '#48f3ff',
  stalagmite: '#7f909c',
  chapel: '#db7140',
  larch: '#ec9224',
  rorbu: '#c13325',
  iceberg: '#91ddff',
  radioTower: '#fc492c',
  neonSign: '#ff3376',
  skyTrain: '#15b6b5',
  cableCar: '#ffac1d',
  tower: '#c54631',
  windmill: '#ad5938',
  parasol: '#f15438',
  lounger: '#198891',
  basalt: '#555d65',
  steamer: '#173855',
  boat: '#d94932',
  buoy: '#ee513e',
  spotlight: '#ffcb79',
  windsock: '#ff502a',
  sign: '#e65a39',
  bench: '#b1733e',
  barrel: '#b1733e',
  crate: '#b1733e',
}
export const scenery = Object.keys(objects) as Decoration[]
export const isScenery = (id: string): id is Decoration => Object.hasOwn(objects, id)

export const customBase = (p: Part) =>
  p.kind === 'decor' && !!p.mount && p.mount !== 'none' && p.mount !== 'auto'

/** Standard width of a building pad, or nominal shoreline diameter of a
 * natural foundation. Explicit widths let an island grow without its tree. */
export function baseWidth(p: Part, mount = p.mount) {
  if (customBase(p) && p.width !== undefined) return p.width
  const kind = p.decor ?? 'palm',
    def = objects[kind]
  const h = p.height ?? def.height
  const crown =
    def.group === 'nature' &&
    !['reeds', 'flowers', 'wildflowers', 'agave', 'fern', 'hedge'].includes(kind)
  const r = h * (crown ? Math.min(def.radius, 0.235) : def.radius)
  const hard = mount === 'pier' || mount === 'plinth'
  return Math.min(24, Math.max(hard ? 0.24 : 0.52, r * 2.08 * (hard ? 1 : 1.58)))
}

/** The editing envelope includes the height of the roof or crown. A player's
 * camera uses the playable footprint, so remote scenery never shrinks the lane. */
export function visitDecoration(p: Part, visit: (q: Point) => void) {
  if (p.kind === 'island') {
    for (const q of outline(p)) visit(q)
    return
  }
  if (!p.decor) return
  const spec = objects[p.decor],
    h = p.height ?? spec.height
  const travel = isAnimal(p)
    ? p.route
      ? drivePlan(p.route).reach
      : p.decor === 'koi'
        ? 1.04
        : 0.62
    : 0
  const r = Math.max(travel + h * spec.radius, customBase(p) ? baseWidth(p) * 0.58 : 0)
  for (const x of [p.x - r, p.x + r])
    for (const z of [p.z - r, p.z + r]) {
      visit({ x, y: p.y, z })
      visit({ x, y: p.y + h + hover(p), z })
    }
}
export function designBounds(c: Course, mountedOnly = false) {
  const b = { ...c.bounds }
  const include = (p: Point) => {
    b.minX = Math.min(b.minX, p.x)
    b.maxX = Math.max(b.maxX, p.x)
    b.minZ = Math.min(b.minZ, p.z)
    b.maxZ = Math.max(b.maxZ, p.z)
  }
  for (const p of c.hole.parts)
    if (p.kind === 'island' || (p.kind === 'decor' && (!mountedOnly || p.mount || isAnimal(p))))
      visitDecoration(p, include)
  return b
}
