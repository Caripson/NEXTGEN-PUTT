import type { Conditions, Place } from '../course/model'

export const theme = 'first-flight'
export const songs = {
  [theme]: 'First Flight',
  'morning-rye': 'Morning Rye',
  'red-boathouse': 'Red Boathouse',
  'black-tide': 'Black Tide',
  'wind-wheel': 'Wind Wheel',
  veranda: 'Veranda',
  'stone-and-sky': 'Stone & Sky',
  'paper-lanterns': 'Paper Lanterns',
  'night-crossing': 'Night Crossing',
  tidelines: 'Tidelines',
  'gold-leaf': 'Gold Leaf',
  constellation: 'Constellation',
  pletna: 'Pletna',
  'polar-silk': 'Polar Silk',
  'night-local': 'Night Local',
  meridian: 'Meridian',
  'blue-well': 'Blue Well',
  'heather-and-rain': 'Heather & Rain',
  'last-tram': 'Last Tram',
} as const
export type Song = keyof typeof songs
export type Playlist = 'auto' | Song
export const soundtracks = ['auto', ...Object.keys(songs)] as Playlist[]
export const concert: Record<Place, Exclude<Song, typeof theme>> = {
  tylosand: 'morning-rye',
  stockholm: 'red-boathouse',
  vik: 'black-tide',
  kinderdijk: 'wind-wheel',
  madeira: 'veranda',
  wadi: 'stone-and-sky',
  kyoto: 'paper-lanterns',
  singapore: 'night-crossing',
  krabi: 'tidelines',
  bagan: 'gold-leaf',
  waitomo: 'constellation',
  bled: 'pletna',
  lofoten: 'polar-silk',
  tokyo: 'night-local',
  giza: 'meridian',
  cenote: 'blue-well',
  highlands: 'heather-and-rain',
  rio: 'last-tram',
}
/** Time and weather change the ambience. Every destination keeps its own music. */
export function scoreFor(env: Pick<Conditions, 'place'>, inMenu = false): Song {
  return inMenu ? theme : concert[env.place]
}
export type Nature =
  | 'coast'
  | 'spring'
  | 'stream'
  | 'grotto'
  | 'rain'
  | 'snow'
  | 'torrent'
  | 'songbird'
  | 'drop'
  | 'city'
  | 'burner'
  | 'cavern'
  | 'lakebell'
  | 'floe'
  | 'viaduct'
export interface Stem {
  file: Nature
  gain: number
  rate: number
  cutoff: number
  /** One-shot accents rest for this many seconds. Beds use a seamless wrap. */
  gap?: number
}
export const scenes: Record<Place, Stem[]> = {
  bagan: [
    { file: 'songbird', gain: 0.072, rate: 1.2, cutoff: 7900, gap: 17 },
    { file: 'burner', gain: 0.24, rate: 1, cutoff: 6700, gap: 16 },
  ],
  waitomo: [
    { file: 'grotto', gain: 0.21, rate: 0.72, cutoff: 1700 },
    { file: 'cavern', gain: 0.36, rate: 1, cutoff: 9800, gap: 5 },
  ],
  bled: [
    { file: 'stream', gain: 0.15, rate: 0.68, cutoff: 3100 },
    { file: 'lakebell', gain: 0.16, rate: 1, cutoff: 6500, gap: 37 },
  ],
  lofoten: [
    { file: 'snow', gain: 0.156, rate: 0.72, cutoff: 1900 },
    { file: 'floe', gain: 0.22, rate: 1, cutoff: 8000, gap: 14 },
  ],
  tokyo: [
    { file: 'city', gain: 0.16, rate: 0.9, cutoff: 1600 },
    { file: 'viaduct', gain: 0.22, rate: 1, cutoff: 7900, gap: 13 },
  ],
  rio: [
    { file: 'coast', gain: 0.232, rate: 0.76, cutoff: 4700 },
    { file: 'city', gain: 0.07, rate: 1.3, cutoff: 1100, gap: 11 },
    { file: 'songbird', gain: 0.088, rate: 1.21, cutoff: 8900, gap: 14 },
  ],
  tylosand: [
    { file: 'coast', gain: 0.195, rate: 1.04, cutoff: 5600 },
    { file: 'songbird', gain: 0.082, rate: 1.014, cutoff: 8400, gap: 16 },
  ],
  stockholm: [{ file: 'coast', gain: 0.258, rate: 0.9, cutoff: 3800 }],
  vik: [{ file: 'snow', gain: 0.163, rate: 0.88, cutoff: 2700 }],
  kinderdijk: [
    { file: 'spring', gain: 0.114, rate: 0.65, cutoff: 2140 },
    { file: 'songbird', gain: 0.061, rate: 0.86, cutoff: 6000, gap: 22 },
  ],
  madeira: [{ file: 'torrent', gain: 0.142, rate: 0.89, cutoff: 1510 }],
  wadi: [{ file: 'snow', gain: 0.091, rate: 0.55, cutoff: 930, gap: 12 }],
  kyoto: [{ file: 'stream', gain: 0.205, rate: 0.95, cutoff: 4700 }],
  singapore: [{ file: 'city', gain: 0.16, rate: 0.54, cutoff: 840, gap: 12 }],
  krabi: [
    { file: 'coast', gain: 0.204, rate: 1.17, cutoff: 3800 },
    { file: 'songbird', gain: 0.061, rate: 1.15, cutoff: 7500, gap: 19 },
  ],
  giza: [{ file: 'snow', gain: 0.17, rate: 1.28, cutoff: 1690, gap: 9 }],
  cenote: [
    { file: 'grotto', gain: 0.19, rate: 1.04, cutoff: 2300 },
    { file: 'drop', gain: 0.52, rate: 0.91, cutoff: 7800, gap: 4 },
  ],
  highlands: [
    { file: 'snow', gain: 0.175, rate: 0.76, cutoff: 2600 },
    { file: 'songbird', gain: 0.047, rate: 0.87, cutoff: 4900, gap: 27 },
  ],
}
export const showers: Stem = { file: 'rain', gain: 0.132, rate: 1, cutoff: 6500 }
