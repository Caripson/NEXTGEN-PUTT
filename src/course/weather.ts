import type { Conditions, Weather } from './model'

/** One shared choice for sound, precipitation, shelter and wet surfaces.
 * Omitting a weather override lets a location choose its local climate.
 * Explicit clear skies always win, also on an imported hole or in Studio. */
export function weatherFor(env: Conditions): Weather {
  if (env.weather) return env.weather
  switch (env.place) {
    case 'tokyo':
      return 'rain'
    case 'kyoto':
      return env.vegetation > 0 ? 'petals' : 'clear'
    case 'giza':
    case 'bagan':
    case 'wadi':
      return 'dust'
    case 'tylosand':
    case 'vik':
    case 'krabi':
      return 'spray'
    default:
      return 'clear'
  }
}

/** Local effects are subtler than their Studio presets. In a misty
 * bamboo grove the trees still shed petals through the mist. */
export function localWeather(env: Conditions): { name: Weather; amount: number; exposure: number } {
  const name = weatherFor(env)
  if (!env.weather || name === 'mist') {
    if (env.place === 'kyoto' && env.vegetation > 0)
      return { name: 'petals', amount: Math.min(1, env.vegetation * 0.41), exposure: 1 }
    if (name === 'rain') return { name, amount: 0.74, exposure: 0.86 }
    if (name === 'dust') return { name, amount: 0.59, exposure: 0.76 }
    if (name === 'spray')
      return {
        name,
        amount: Math.min(0.94, 0.33 + env.wind * 0.064),
        exposure: Math.min(0.98, 0.44 + env.wind * 0.064),
      }
  }
  return { name, amount: 1, exposure: 1 }
}
