import type { Surface } from './model'

export type Finish = Surface | 'water'
export const pigments: Record<Finish, string> = {
  felt: '#448955',
  rough: '#749243',
  wood: '#bb875f',
  stone: '#b5b4aa',
  sand: '#eecc86',
  water: '#208aa0',
}
export const swatches: Record<Finish, string> = {
  felt: '#39dba3',
  rough: '#b4da67',
  wood: '#df9162',
  stone: '#ccd2df',
  sand: '#ffcd81',
  water: '#46bbff',
}
