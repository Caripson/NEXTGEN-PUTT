import type { Language } from './en'

export function strokeCount(t: Language, n: number) {
  return n + ' ' + (n === 1 ? t.stroke : t.strokes).toLowerCase()
}
