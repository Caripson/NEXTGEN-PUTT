import type { Language } from './en'

export function decimal(language: 'en' | 'sv', value: number, precision = 1) {
  const text = value.toFixed(precision)
  return language === 'sv' ? text.replace('.', ',') : text
}

export function strokeCount(t: Language, n: number) {
  return n + ' ' + (n === 1 ? t.stroke : t.strokes).toLowerCase()
}
