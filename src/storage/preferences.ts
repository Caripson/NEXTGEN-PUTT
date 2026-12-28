import type { ControlStyle } from '../input/controls'
import type { Assist } from '../input/guide'
import type { Quality } from '../render/types'
export interface Preferences {
  language: 'sv' | 'en'
  assist: Assist
  quality: Quality
  controls: ControlStyle
  side: 'left' | 'right'
  sensitivity: number
  effects: number
  ambient: number
  muted: boolean
  reduced: boolean
  ghosts: boolean
  tips: boolean
  comments: boolean
  autoReplay: boolean
  autoNext: boolean
}
const key = 'ngputt.preferences.v1'
export function preferences(): Preferences {
  const fallback: Preferences = {
    language: navigator.language.toLowerCase().startsWith('sv') ? 'sv' : 'en',
    assist: 'line',
    quality: 'auto',
    controls: 'pull',
    side: 'right',
    sensitivity: 1,
    effects: 0.72,
    ambient: 0.44,
    muted: false,
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    ghosts: true,
    tips: true,
    comments: true,
    autoReplay: true,
    autoNext: true,
  }
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? '{}')
    const options = {
      language: ['sv', 'en'],
      assist: ['off', 'line', 'bank'],
      quality: ['auto', 'low', 'medium', 'high'],
      controls: ['set', 'pull'],
      side: ['left', 'right'],
    }
    const result = { ...fallback }
    for (const k of Object.keys(result) as (keyof Preferences)[]) {
      const value = stored?.[k]
      if (typeof value !== typeof fallback[k]) continue
      if (typeof value === 'string' && !options[k as keyof typeof options]?.includes(value)) continue
      if (
        typeof value === 'number' &&
        (!Number.isFinite(value) ||
          value < (k === 'sensitivity' ? 0.25 : 0) ||
          value > (k === 'sensitivity' ? 2 : 1))
      )
        continue
      Object.assign(result, { [k]: value })
    }
    return result
  } catch {
    return fallback
  }
}
export function savePreferences(p: Preferences) {
  try {
    localStorage.setItem(key, JSON.stringify(p))
    return true
  } catch {
    return false
  }
}
