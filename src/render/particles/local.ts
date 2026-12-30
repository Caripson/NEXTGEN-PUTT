/** NEXTGEN PUTT · Airborne detail by place. The authored weather still owns
 * the sky, the audio and the playing conditions. These profiles only shape
 * what is visible and are never written back to a hole or replay. */
import type { Conditions, Place, Weather } from '../../course/model'
import { localWeather } from '../../course/weather'

export const habitats = {
  tylosand: 'swash',
  stockholm: 'birch',
  vik: 'spindrift',
  kinderdijk: 'down',
  madeira: 'bracts',
  wadi: 'ochre',
  kyoto: 'cherry',
  singapore: 'haze',
  krabi: 'lagoon',
  bagan: 'incense',
  waitomo: 'seep',
  bled: 'maple',
  lofoten: 'flurry',
  tokyo: 'shower',
  giza: 'khamsin',
  cenote: 'fireflies',
  highlands: 'heather',
  rio: 'ipe',
} as const satisfies Record<Place, string>

type Habitat = (typeof habitats)[Place]
/** Separate envelopes for weather of the same kind. The GPU and the
 * fallback both deliver positions in metres before this local transform. */
const weather: Partial<Record<Habitat, readonly [Weather, number]>> = {
  ochre: ['dust', 1],
  khamsin: ['dust', 2],
  incense: ['dust', 3],
  swash: ['spray', 4],
  spindrift: ['spray', 5],
  lagoon: ['spray', 6],
  flurry: ['snow', 7],
  shower: ['rain', 8],
  fireflies: ['fireflies', 9],
  cherry: ['petals', 10],
}
// Species number, full-detail count, vertical speed, wind coupling,
// radius. Speeds are relative to the air, not to the moving camera.
export const drift = {
  birch: [1, 103, 0.61, 0.176, 0.031],
  down: [2, 145, 0.143, 0.294, 0.034],
  bracts: [3, 89, 0.54, 0.208, 0.045],
  haze: [4, 44, -0.162, 0.094, 1.37],
  seep: [5, 128, 4.38, 0.009, 0.0091],
  maple: [6, 142, 0.673, 0.253, 0.057],
  heather: [7, 161, 0.395, 0.374, 0.03],
  ipe: [8, 85, 0.48, 0.263, 0.049],
} as const
export function airborne(env: Conditions) {
  const habitat = habitats[env.place]
  const condition = localWeather(env)
  const local = weather[habitat]
  const envelope = local?.[0] === condition.name ? local[1] : 0
  if (!env.weather && condition.name === 'clear' && habitat in drift) {
    const [pattern, count, speed, drag, radius] = drift[habitat as keyof typeof drift]
    const plant = habitat !== 'seep' && habitat !== 'haze'
    const amount = plant ? Math.min(1.48, env.vegetation) : 1
    if (amount > 0)
      return {
        name: 'drift' as const,
        amount: (amount * count) / 256,
        exposure: plant ? 0.94 : 0.87,
        pattern,
        speed,
        drag,
        radius,
        habitat,
      }
  }
  return { ...condition, pattern: envelope, speed: 0, drag: 0, radius: 0, habitat }
}

/** Match both the separate drift field and the plant fragments mixed
 * into coastal spray. A weather override can replace either of them. */
export function fallingPlant(env: Conditions) {
  const { name, habitat } = airborne(env)
  if (name === 'petals') return 'cherry'
  if (env.weather || !env.vegetation) return
  if (habitat === 'swash' || habitat === 'lagoon') return habitat
  if (name === 'drift' && habitat !== 'seep' && habitat !== 'haze' && habitat in drift)
    return habitat as Exclude<keyof typeof drift, 'seep' | 'haze'>
}
