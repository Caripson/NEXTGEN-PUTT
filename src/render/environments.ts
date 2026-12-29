import type { Place } from '../course/model'
import type { Designer } from './types'
import type { Species } from './surfaces/library'

/** One module (and its optional maps) is requested at a time. This manifest
 * does not import models, construct a scene or affect tournament order. */
interface Environment {
  load: () => Promise<Designer>
  palette: readonly [
    zenith: number,
    horizon: number,
    deepWater: number,
    shallowWater: number,
    sunOffset: number,
  ]
  plants?: readonly Species[]
  dry?: boolean
  ridges?: boolean
  stone?: 'strata' | 'schist'
  storm?: number
  visibility?: number
  windows?: boolean
}
export const environments: Record<Place, Environment> = {
  bagan: {
    load: async () => (await import('./bagan')).bagan,
    palette: [0x5684ad, 0xffbb79, 0x353948, 0xd18a52, -0.27],
    plants: ['frond', 'jungle'],
    visibility: 0.92,
  },
  waitomo: {
    load: async () => (await import('./waitomo')).waitomo,
    palette: [0x070b1f, 0x12374b, 0x020e28, 0x086980, 0.15],
    plants: ['spray'],
    stone: 'schist',
    visibility: 0.44,
  },
  bled: {
    ridges: true,
    load: async () => (await import('./bled')).bled,
    palette: [0x256bb8, 0xffedcd, 0x024b64, 0x26b09c, -0.68],
    plants: ['spruce', 'marram', 'sakura'],
    stone: 'schist',
    visibility: 0.57,
  },
  lofoten: {
    ridges: true,
    load: async () => (await import('./lofoten')).lofoten,
    palette: [0x1d308c, 0x9ca7dc, 0x02143e, 0x3394b3, 0.64],
    stone: 'schist',
    storm: 0.24,
    visibility: 0.97,
  },
  tokyo: {
    load: async () => (await import('./tokyo')).tokyo,
    palette: [0x281e68, 0xe64682, 0x181537, 0x535da7, -0.67],
    windows: true,
    visibility: 0.9,
  },
  rio: {
    ridges: true,
    load: async () => (await import('./rio')).rio,
    palette: [0x1173b2, 0xffe6af, 0x004b71, 0x23bece, 0.57],
    stone: 'schist',
    plants: ['bougainvillea', 'frond', 'jungle'],
    visibility: 0.89,
  },
  tylosand: {
    visibility: 0.59,
    load: async () => (await import('./tylosand')).tylosand,
    palette: [0x428bc4, 0xffe6c6, 0x317da1, 0x95d6ce, -0.52],
    plants: ['spruce'],
  },
  stockholm: {
    load: async () => (await import('./stockholm')).stockholm,
    palette: [0x4c8fc1, 0xffe0b0, 0x16465b, 0x68b4c6, 0.68],
    plants: ['spruce', 'marram'],
  },
  vik: {
    ridges: true,
    load: async () => (await import('./vik')).vik,
    palette: [0x445667, 0xbcc9c9, 0x173644, 0x759ca2, -0.4],
    storm: 1,
  },
  kinderdijk: {
    load: async () => (await import('./kinderdijk')).kinderdijk,
    palette: [0x467eae, 0xffebc7, 0x315e5c, 0x8db79a, 0.4],
    plants: ['marram', 'spray'],
  },
  madeira: {
    ridges: true,
    visibility: 0.63,
    load: async () => (await import('./madeira')).madeira,
    palette: [0x1465a5, 0xffdfb1, 0x06447d, 0x36c8d3, 0.72],
    plants: ['bougainvillea', 'spray', 'jungle'],
    stone: 'schist',
  },
  wadi: {
    ridges: true,
    load: async () => (await import('./wadi')).wadi,
    palette: [0x497ba2, 0xffc686, 0xba5e38, 0xe59968, -0.28],
    dry: true,
    stone: 'strata',
  },
  kyoto: {
    visibility: 0.33,
    load: async () => (await import('./kyoto')).kyoto,
    palette: [0x558d99, 0xffe4b7, 0x204638, 0x48a987, -0.36],
    plants: ['spray', 'sakura'],
  },
  singapore: {
    load: async () => (await import('./singapore')).singapore,
    palette: [0x333673, 0xf78e81, 0x143056, 0x3371ac, 0.63],
    windows: true,
  },
  krabi: {
    ridges: true,
    visibility: 1,
    load: async () => (await import('./krabi')).krabi,
    palette: [0x3587a7, 0xffcb88, 0x05545f, 0x3fc5af, 0.39],
    plants: ['bougainvillea', 'frond', 'jungle'],
  },
  giza: {
    visibility: 0.71,
    load: async () => (await import('./giza')).giza,
    palette: [0x3f83a2, 0xffd294, 0x0d625a, 0x77c8a9, -0.35],
    plants: ['frond'],
  },
  cenote: {
    visibility: 0.98,
    load: async () => (await import('./cenote')).cenote,
    palette: [0x217691, 0x92eef1, 0x053347, 0x09d9d3, 0.147],
    plants: ['spray', 'jungle'],
  },
  highlands: {
    ridges: true,
    visibility: 0.26,
    load: async () => (await import('./highlands')).highlands,
    palette: [0x416698, 0xf4d693, 0x173d55, 0x408590, -0.46],
    plants: ['marram', 'spruce'],
    storm: 0.34,
    stone: 'schist',
  },
}
