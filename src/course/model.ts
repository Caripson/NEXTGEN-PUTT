import type { Beam } from './beam'
import type { Decoration } from './objects'
export { scenery, type Decoration } from './objects'
/** Coordinates in metres. A zero heading points north (-Z), clockwise degrees. */
export interface Point {
  x: number
  y: number
  z: number
}
export const point = (x = 0, y = 0, z = 0): Point => ({ x, y, z })
export const DEG = Math.PI / 180
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const direction = (from: Point, to: Point) => Math.atan2(to.x - from.x, from.z - to.z) / DEG
export const normalAngle = (yaw: number) => ((((yaw + 180) % 360) + 360) % 360) - 180
export function offset(p: Point, yaw: number, forward: number, right = 0, up = 0): Point {
  const s = Math.sin(yaw * DEG),
    c = Math.cos(yaw * DEG)
  return point(p.x + c * right + s * forward, p.y + up, p.z + s * right - c * forward)
}
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const blend = (a: Point, b: Point, t: number) =>
  point(mix(a.x, b.x, t), mix(a.y, b.y, t), mix(a.z, b.z, t))

export const tourPlaces = [
  'tylosand',
  'stockholm',
  'vik',
  'kinderdijk',
  'madeira',
  'wadi',
  'kyoto',
  'singapore',
  'krabi',
] as const
export const expeditionIds = [
  'sun-vault',
  'jade-hollow',
  'crown-keep',
  'aurora-pass',
  'neon-cascade',
  'sands-of-time',
  'cenote-dive',
  'heather-loop',
  'sugarloaf',
] as const
export const originalIds = [...tourPlaces, ...expeditionIds] as const
export type ExpeditionId = (typeof expeditionIds)[number]
export type OriginalId = (typeof originalIds)[number]
export const isExpedition = (id: string): id is ExpeditionId => expeditionIds.some((key) => key === id)
// A landscape can be used by any editable hole. Adding one does not extend
// the competition, change a saved scorecard, or make up a file URL.
export const studioPlaces = [
  'giza',
  'cenote',
  'highlands',
  'bagan',
  'waitomo',
  'bled',
  'lofoten',
  'tokyo',
  'rio',
] as const
export const places = [...tourPlaces, ...studioPlaces] as const
export type StudioPlace = (typeof studioPlaces)[number]
export type TourPlace = (typeof tourPlaces)[number]
export const isTourPlace = (id: Place): id is TourPlace => tourPlaces.some((key) => key === id)
// A newly built hole has no tour number, even if it uses Krabi's scenery.
export const singleFlag = ({ id }: Pick<Hole, 'id'>) =>
  Math.max(1, 1 + originalIds.findIndex((key) => key === id))
export const flagFor = (id: Place) => (isTourPlace(id) ? tourPlaces.indexOf(id) + 1 : 1)
export const surfaces = ['felt', 'wood', 'stone', 'sand', 'rough'] as const
export const trims = ['wood', 'brass', 'stone', 'rubber'] as const
export const trackTools = [
  'tee',
  'cup',
  'straight',
  'curve',
  'cross',
  'fork',
  'hill',
  'bank',
  'ramp',
  'bridge',
  'tunnel',
  'green',
  'landing',
  'contour',
] as const
export const passageTools = ['cave', 'pyramidGate', 'castleGate'] as const
export const obstacles = [
  'rail',
  'gate',
  'rotor',
  'sand',
  'water',
  'inlay',
  ...passageTools,
  'bumper',
  'wedge',
  'slider',
  'turnstile',
  'shutters',
  'orbit',
  'pendulum',
] as const
export const kinds = [...trackTools, ...obstacles, 'island', 'decor'] as const
export type Place = (typeof places)[number]
export type Kind = (typeof kinds)[number]
export type Surface = (typeof surfaces)[number]
export type Trim = (typeof trims)[number]
export const LEFT = 1,
  RIGHT = 2,
  START = 4,
  END = 8
export const mounts = ['auto', 'sand', 'moss', 'rock', 'plinth', 'pier', 'none'] as const
/** Signed fractions of full width/length, relative to the centre. The
 * optional rail runs from this vertex to its successor, including closure. */
export interface OutlinePoint {
  x: number
  z: number
  rail?: boolean
}
export interface Mound {
  x: number
  z: number
  radius: number
  height: number
}
export const MAX_KNOTS = 48
export const MAX_MOUNDS = 6
export const LAYER_NAME = 36
/** Local metres relative to the drive axle. A stop is a percentage of one
 * full cycle, shared equally if a pin is visited on the return trip. */
export interface DrivePin {
  x: number
  z: number
  hold?: number
}
export interface DriveRoute {
  loop: boolean
  pins: DrivePin[]
}
export interface Part extends Point {
  route?: DriveRoute
  /** Studio organisation only. Both fields are ignored by gameplay. */
  layer?: string
  locked?: boolean
  /** Bind a surface, sand or water shape to one physical deck on a multi-level hole. */
  drape?: boolean
  outline?: OutlinePoint[]
  mounds?: Mound[]
  id: string
  kind: Kind
  yaw: number
  width?: number
  length?: number
  height?: number
  rise?: number
  turn?: number
  bank?: number
  edgeWidth?: number
  walls?: number
  surface?: Surface
  trim?: Trim
  color?: string
  speed?: number
  phase?: number
  shelter?: number
  lamp?: Beam
  decor?: Decoration
  mount?: (typeof mounts)[number]
  mirror?: boolean
}
export const weatherEffects = [
  'clear',
  'mist',
  'rain',
  'snow',
  'petals',
  'fireflies',
  'dust',
  'spray',
] as const
export type Weather = (typeof weatherEffects)[number]
export const skies = ['local', 'moon', 'polar', 'meteor'] as const
export type SkyMode = (typeof skies)[number]
export const panoramas = ['cumulus', 'rays', 'glow'] as const
export type Panorama = (typeof panoramas)[number]
export interface Sky {
  mode: SkyMode
  /** One bundled radiance map. Omit for the location's own sky. */
  panorama?: Panorama
  /** Clockwise from the negative Z axis. Omit to use local framing. */
  azimuth?: number
  /** Fraction of one lunar cycle, 0 at new and 0.5 at full. */
  phase?: number
}
export interface Conditions {
  sky?: Sky
  weather?: Weather
  /** Opt in to physical blossom on exposed felt. Legacy holes keep their roll. */
  petalDrag?: boolean
  place: Place
  daylight: number
  cycle: boolean
  wind: number
  bearing: number
  gust: number
  vegetation: number
  lights: number
  turf: string
  border: Trim
}
export interface Hole {
  id: string
  revision: number
  name: string
  par: number
  conditions: Conditions
  parts: Part[]
}
export interface CourseFile {
  format: 'ngputt'
  version: 1
  name: string
  holes: Hole[]
}
export const envelope = (
  holes: Hole[],
  name = holes[0]?.name || 'Mini Golf World Tour',
): CourseFile => ({ format: 'ngputt', version: 1, name, holes })
const solarHour: Partial<Record<Place, number>> = {
  cenote: 0.42,
  singapore: 0.1,
  krabi: 0.53,
  bagan: 0.49,
  waitomo: 0.31,
  bled: 0.8,
  lofoten: 0.11,
  tokyo: 0.1,
  rio: 0.72,
}
export const defaults = (place: Place = 'krabi'): Conditions => ({
  place,
  daylight: solarHour[place] ?? 0.87,
  ...(place === 'lofoten' ? { sky: { mode: 'polar' as const, azimuth: 18, phase: 0.42 } } : {}),
  cycle: place === 'krabi',
  wind: 1.6,
  bearing: 68,
  gust: 0.3,
  vegetation: 1,
  lights: 1,
  turf: '#33936b',
  border: 'wood',
})
export function part(kind: Kind, id: string, x = 0, z = 0, y = 0, yaw = 0): Part {
  const base = { id, kind, x, y, z, yaw }
  switch (kind) {
    case 'tee':
    case 'cup':
      return base
    case 'decor':
      return { ...base, decor: 'palm', height: 3 }
    case 'rail':
      return { ...base, length: 2, height: 0.22, trim: 'brass' }
    case 'gate':
      return { ...base, width: 2.4, height: 1.1, length: 0.28 }
    case 'rotor':
      return { ...base, length: 2, height: 0.24, speed: 45, phase: 0 }
    case 'cave':
      return { ...base, width: 1.64, length: 2.45, height: 1.24, trim: 'stone' }
    case 'pyramidGate':
      return { ...base, width: 1.08, length: 2.16, height: 1.04, trim: 'stone' }
    case 'castleGate':
      return { ...base, width: 1.28, length: 1.06, height: 1.13, trim: 'stone' }
    case 'bumper':
      return { ...base, width: 0.5, height: 0.39, trim: 'rubber' }
    case 'wedge':
      return { ...base, width: 1.36, length: 1.05, height: 0.28, trim: 'brass' }
    case 'shutters':
      return { ...base, width: 1.27, length: 0.62, height: 0.31, speed: 86, phase: 55, trim: 'wood' }
    case 'orbit':
      return { ...base, width: 1.72, length: 0.93, height: 0.27, speed: 98, phase: 0, trim: 'rubber' }
    case 'pendulum':
      return { ...base, width: 2, height: 1.24, speed: 109, phase: 0, trim: 'brass' }
    case 'slider':
      return { ...base, width: 1.6, length: 0.58, height: 0.32, speed: 85, phase: 0, trim: 'rubber' }
    case 'turnstile':
      return { ...base, length: 1.9, height: 0.21, speed: 32, phase: 30, trim: 'rubber' }
    case 'inlay':
      return { ...base, width: 1.65, length: 1.23, surface: 'rough' }
    case 'sand':
    case 'water':
      return { ...base, width: 2, length: 2 }
    case 'island':
      return {
        ...base,
        width: 5,
        length: 6,
        mount: 'auto',
        edgeWidth: 0.91,
        outline: Array.from({ length: 24 }, (_, i) => {
          const a = (i * Math.PI) / 12
          return {
            x: Math.sin(a) * (0.46 + 0.04 * Math.sin(5 * a)),
            z: Math.cos(a) * (0.44 + 0.06 * Math.cos(3 * a)),
          }
        }),
      }
    case 'contour':
      return {
        ...base,
        width: 5,
        length: 6,
        outline: [
          { x: -0.24, z: 0.5 },
          { x: 0.24, z: 0.5, rail: true },
          { x: 0.5, z: 0.22, rail: true },
          { x: 0.47, z: -0.28, rail: true },
          { x: 0.26, z: -0.5, rail: true },
          { x: -0.27, z: -0.5, rail: true },
          { x: -0.5, z: -0.18, rail: true },
          { x: -0.41, z: 0.31, rail: true },
        ],
      }
    case 'green':
      return { ...base, width: 4, turn: 280, walls: 3 }
    case 'landing':
      return { ...base, width: 2.4, length: 2, walls: 3 }
    case 'cross':
    case 'fork':
      return { ...base, width: 2.4, length: 4.8, walls: 3 }
    case 'tunnel':
      return { ...base, width: 2.4, length: 3, height: 1.25, walls: 3, shelter: 1 }
    case 'ramp':
      return { ...base, width: 1.8, length: 1.6, rise: 0.5, walls: 3 }
    case 'curve':
    case 'bank':
      return { ...base, width: 2.4, length: 4.71, turn: 90, bank: kind === 'bank' ? 0.22 : 0, walls: 3 }
    case 'hill':
      return { ...base, width: 2.4, length: 5, height: 0.32, walls: 3 }
    case 'bridge':
      return { ...base, width: 2, length: 4, surface: 'wood', walls: 3 }
    default:
      return { ...base, width: 2.4, length: 4, walls: 3 }
  }
}
export const isBackdrop = (p: Part) => p.kind === 'decor' || p.kind === 'island'
export const isTrack = (p: Part) =>
  p.kind !== 'tee' && p.kind !== 'cup' && (trackTools as readonly Kind[]).includes(p.kind)
export const isArc = (p: Part) => p.kind === 'curve' || p.kind === 'bank'
export const newId = () =>
  (typeof crypto !== 'undefined' ? crypto.randomUUID?.() : undefined) ??
  'h' + Date.now().toString(36) + Math.random().toString(36).slice(2)
export function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
