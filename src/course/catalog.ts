import { readRound, type StarterRound } from './rounds'
import {
  tourPlaces,
  isTourPlace,
  type Hole,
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
const library = new Map<TourPlace, Hole>()
export async function fetchHole(id: TourPlace): Promise<Hole> {
  const loaded = library.get(id)
  if (loaded) return structuredClone(loaded)
  const response = await fetch(import.meta.env.BASE_URL + 'holes/' + id + '.ngputt.json')
  if (!response.ok) throw new Error('Unable to load ' + id)
  const course = readCourse(await response.text()).holes[0]
  if (course.id !== id || course.par !== pars[tourPlaces.indexOf(id)])
    throw new Error('Unexpected hole')
  library.set(id, course)
  return structuredClone(course)
}
export async function fetchRound(entry: StarterRound, signal?: AbortSignal) {
  const response = await fetch(import.meta.env.BASE_URL + 'examples/' + entry.slug + '.ngputt.json', {
    signal,
  })
  if (!response.ok) throw Error('Round is unavailable')
  return readRound(entry, await response.text())
}
