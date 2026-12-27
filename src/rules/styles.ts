/** Cosmetics only. Neither player setup nor the rule engine needs WebGL. */
export const colors = [
  '#fffaf0',
  '#ff574d',
  '#5dd3ff',
  '#ffd350',
  '#c795ff',
  '#3cd998',
  '#ff90c5',
  '#214979',
]
export const patterns = [
  'classic',
  'stripe',
  'dots',
  'double',
  'star',
  'checks',
  'cross',
  'wave',
] as const
export type Pattern = (typeof patterns)[number]
export interface Style {
  color: string
  pattern: Pattern
}
export const classic: Style = { color: colors[0], pattern: 'classic' }
