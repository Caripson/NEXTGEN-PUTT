import { preferencesAllowed, languageKey, settingsKey } from './consent'
import { colors, validAvatar } from '../rules/styles'
import type { ControlStyle } from '../input/controls'
import { soundtracks, type Playlist } from '../audio/suite'
import type { Assist } from '../input/guide'
import { resolutions, type Resolution } from '../render/intervals'
import type { Quality } from '../render/types'
import type { ParticleMode } from '../render/particles/runtime'
export interface Preferences {
  language: 'sv' | 'en'
  onlineColor: string
  onlineAvatar: number
  assist: Assist
  quality: Quality
  resolution: Resolution
  particles: ParticleMode
  motionBlur: boolean
  chase: boolean
  shafts: boolean
  controls: ControlStyle
  side: 'left' | 'right'
  sensitivity: number
  effects: number
  ambient: number
  music: number
  soundtrack: Playlist
  cheer: boolean
  muted: boolean
  reduced: boolean
  shotEffects: boolean
  ghosts: boolean
  tips: boolean
  comments: boolean
  autoReplay: boolean
  autoNext: boolean
}
// Keep unsaved changes for this document. A later opt-in can save them
// without replacing previously stored choices with the initial defaults.
let local: Partial<Preferences> = {}
export function preferences(): Preferences {
  const fallback: Preferences = {
    language: navigator.language.toLowerCase().startsWith('sv') ? 'sv' : 'en',
    onlineColor: colors[0],
    onlineAvatar: 0,
    assist: 'line',
    quality: 'auto',
    resolution: '100',
    particles: 'auto',
    motionBlur: true,
    chase: true,
    shafts: true,
    controls: 'pull',
    side: 'right',
    sensitivity: 1,
    effects: 0.72,
    ambient: 0.44,
    music: 0.26,
    soundtrack: 'auto',
    cheer: true,
    muted: false,
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    ghosts: true,
    shotEffects: true,
    tips: true,
    comments: true,
    autoReplay: true,
    autoNext: true,
  }
  try {
    const manualLanguage = localStorage.getItem(languageKey)
    const stored = preferencesAllowed() ? JSON.parse(localStorage.getItem(settingsKey) ?? '{}') : {}
    if (manualLanguage === 'en' || manualLanguage === 'sv') fallback.language = manualLanguage
    const options = {
      language: ['sv', 'en'],
      onlineColor: colors,
      assist: ['off', 'line', 'bank'],
      soundtrack: [...soundtracks] as string[],
      quality: ['auto', 'low', 'medium', 'high'],
      resolution: [...resolutions] as string[],
      particles: ['auto', 'webgpu', 'webgl', 'off'],
      controls: ['set', 'pull', 'swing'],
      side: ['left', 'right'],
    }
    const result = { ...fallback }
    for (const k of Object.keys(result) as (keyof Preferences)[]) {
      const value = stored?.[k]
      if (typeof value !== typeof fallback[k]) continue
      if (typeof value === 'string' && !options[k as keyof typeof options]?.includes(value)) continue
      if (k === 'onlineAvatar') {
        if (validAvatar(value)) result.onlineAvatar = value
        continue
      }
      if (
        typeof value === 'number' &&
        (!Number.isFinite(value) ||
          value < (k === 'sensitivity' ? 0.25 : 0) ||
          value > (k === 'sensitivity' ? 2 : 1))
      )
        continue
      Object.assign(result, { [k]: value })
    }
    // A user-selected language takes precedence over any older settings.
    if (manualLanguage === 'en' || manualLanguage === 'sv') result.language = manualLanguage
    return { ...result, ...local }
  } catch {
    return { ...fallback, ...local }
  }
}
export function savePreferences(p: Preferences, key?: keyof Preferences) {
  if (key) local = { ...local, [key]: p[key] }
  try {
    if (key === 'language') localStorage.setItem(languageKey, p.language)
    if (preferencesAllowed()) localStorage.setItem(settingsKey, JSON.stringify(p))
    return true
  } catch {
    return false
  }
}
