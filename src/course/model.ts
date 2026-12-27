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

export const places = [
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
export const surfaces = ['felt', 'wood', 'stone', 'sand', 'rough'] as const
export const trims = ['wood', 'brass', 'stone', 'rubber'] as const
export const scenery = [
  'palm',
  'pine',
  'lantern',
  'rock',
  'redHouse',
  'bamboo',
  'buoy',
  'reeds',
  'flowers',
  'tower',
  'windmill',
  'boat',
] as const
export const kinds = [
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
  'rail',
  'gate',
  'rotor',
  'sand',
  'water',
  'landing',
  'decor',
] as const
export type Place = (typeof places)[number]
export type Kind = (typeof kinds)[number]
export type Surface = (typeof surfaces)[number]
export type Trim = (typeof trims)[number]
export type Decoration = (typeof scenery)[number]
export const LEFT = 1,
  RIGHT = 2,
  START = 4,
  END = 8
export interface Part extends Point {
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
  decor?: Decoration
  mirror?: boolean
}
export interface Conditions {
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
export const defaults = (place: Place = 'krabi'): Conditions => ({
  place,
  daylight: place === 'singapore' ? 0.1 : place === 'krabi' ? 0.53 : 0.87,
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
    case 'sand':
    case 'water':
      return { ...base, width: 2, length: 2 }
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
export const isTrack = (p: Part) =>
  !['tee', 'cup', 'rail', 'gate', 'rotor', 'decor', 'sand', 'water'].includes(p.kind)
export const isArc = (p: Part) => p.kind === 'curve' || p.kind === 'bank'
export const newId = () =>
  globalThis.crypto?.randomUUID?.() ??
  'h' + Date.now().toString(36) + Math.random().toString(36).slice(2)
export function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
