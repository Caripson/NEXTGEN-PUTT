import { readRound, type StarterRound } from './rounds'
import {
  tourPlaces,
  isTourPlace,
  type Hole,
  type OriginalId,
  type ExpeditionId,
  originalIds,
  isExpedition,
  type Place,
  type StudioPlace,
  type TourPlace,
} from './model'
import { readCourse } from './format'
export const available: TourPlace[] = [...tourPlaces]
export const titles = [
  'West Coast Welcome',
  'The Bank Shot',
  'Black Sand',
  'Mill Timing',
  'Atlantic Curve',
  'Echo Canyon',
  'Bamboo Split',
  'Skyline Drop',
  'Last Light',
]
export const pars = [2, 2, 3, 3, 3, 3, 3, 4, 4]
export const cities = [
  'Tylösand',
  'Stockholm',
  'Vík',
  'Kinderdijk',
  'Madeira',
  'Wadi Rum',
  'Kyoto',
  'Singapore',
  'Krabi',
]
export const iso = ['se', 'se', 'is', 'nl', 'pt', 'jo', 'jp', 'sg', 'th']
export function placeName(place: Place, names: Record<StudioPlace, string>) {
  return isTourPlace(place) ? cities[tourPlaces.indexOf(place)] : names[place]
}
// Each of the eighteen originals has a distinct landscape. Course Studio
// can use any landscape independently of the course and play order.
export const expeditions = {
  'sun-vault': { name: 'Sun Vault', par: 5, place: 'bagan', metres: 49 },
  'jade-hollow': { name: 'Jade Hollow', par: 5, place: 'waitomo', metres: 54 },
  'crown-keep': { name: 'Crown Keep', par: 5, place: 'bled', metres: 61 },
  'aurora-pass': { name: 'Aurora Pass', par: 6, place: 'lofoten', metres: 76 },
  'neon-cascade': { name: 'Neon Cascade', par: 6, place: 'tokyo', metres: 67 },
  'sands-of-time': { name: 'Sands of Time', par: 4, place: 'giza', metres: 52 },
  'cenote-dive': { name: 'Cenote Dive', par: 4, place: 'cenote', metres: 63 },
  'heather-loop': { name: 'Heather Loop', par: 5, place: 'highlands', metres: 66 },
  sugarloaf: { name: 'Sugarloaf', par: 5, place: 'rio', metres: 71 },
} as const satisfies Record<ExpeditionId, { name: string; par: number; place: Place; metres: number }>
export const originals = originalIds.map((id, i) => ({
  id,
  ...(isExpedition(id) ? expeditions[id] : { name: titles[i], par: pars[i], place: id }),
}))
// The guide and the renderer can ask for Krabi during the same navigation.
// Share the in-flight validation, but never a mutable hole or a rejected request.
const library = new Map<OriginalId, Promise<Hole>>()
export async function fetchHole(id: OriginalId): Promise<Hole> {
  let load = library.get(id)
  if (!load) {
    load = downloadHole(id).catch((error) => {
      library.delete(id)
      throw error
    })
    library.set(id, load)
  }
  return structuredClone(await load)
}
async function downloadHole(id: OriginalId): Promise<Hole> {
  const response = await fetch(import.meta.env.BASE_URL + 'holes/' + id + '.ngputt.json', {
    cache: 'no-cache',
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) throw new Error('Unable to load ' + id)
  const course = readCourse(await response.text()).holes[0]
  const entry = originals.find((o) => o.id === id)
  if (
    !entry ||
    course.id !== id ||
    course.par !== entry.par ||
    course.name !== entry.name ||
    course.conditions.place !== entry.place
  )
    throw new Error('Unexpected hole')
  return course
}
export async function fetchRound(entry: StarterRound, signal?: AbortSignal) {
  const response = await fetch(import.meta.env.BASE_URL + 'examples/' + entry.slug + '.ngputt.json', {
    signal,
    cache: 'no-cache',
  })
  if (!response.ok) throw Error('Round is unavailable')
  return readRound(entry, await response.text())
}
