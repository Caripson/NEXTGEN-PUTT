import type { Conditions, Place } from '../course/model'

export const songs = {
  tidelines: 'Tidelines',
  'stone-and-sky': 'Stone & Sky',
  'night-crossing': 'Night Crossing',
} as const
export type Song = keyof typeof songs
export type Playlist = 'auto' | Song
export const soundtracks = ['auto', ...Object.keys(songs)] as Playlist[]
export function scoreFor(env: Pick<Conditions, 'place' | 'daylight'>): Song {
  if (env.daylight < 0.29 || env.place === 'singapore' || env.place === 'vik') return 'night-crossing'
  if (['giza', 'wadi', 'cenote', 'highlands', 'kyoto'].includes(env.place)) return 'stone-and-sky'
  return 'tidelines'
}
export type Nature =
  'coast' | 'spring' | 'stream' | 'grotto' | 'rain' | 'snow' | 'torrent' | 'songbird' | 'drop' | 'city'
export interface Stem {
  file: Nature
  gain: number
  rate: number
  cutoff: number
  /** One-shot accents rest for this many seconds. Beds use a seamless wrap. */
  gap?: number
}
export const scenes: Record<Place, Stem[]> = {
  tylosand: [
    { file: 'coast', gain: 0.195, rate: 1.04, cutoff: 5600 },
    { file: 'songbird', gain: 0.082, rate: 1.014, cutoff: 8400, gap: 16 },
  ],
  stockholm: [{ file: 'coast', gain: 0.258, rate: 0.9, cutoff: 3800 }],
  vik: [{ file: 'snow', gain: 0.25, rate: 0.88, cutoff: 2700 }],
  kinderdijk: [
    { file: 'spring', gain: 0.114, rate: 0.65, cutoff: 2140 },
    { file: 'songbird', gain: 0.061, rate: 0.86, cutoff: 6000, gap: 22 },
  ],
  madeira: [{ file: 'torrent', gain: 0.142, rate: 0.89, cutoff: 1510 }],
  wadi: [{ file: 'snow', gain: 0.14, rate: 0.55, cutoff: 930, gap: 12 }],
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
export const showers: Stem = { file: 'rain', gain: 0.187, rate: 1, cutoff: 6500 }
