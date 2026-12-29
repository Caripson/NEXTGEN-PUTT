import type { Hole, Place } from './course/model'
import { readCourse } from './course/format'

export interface Bonus {
  slug: string
  name: string
  par: number
  place: Place
  count: number
}

// The Vite configuration supplies only approved file names and labels.
// No course geometry is needed on the welcome page.
declare const __STUDIO_EXPORTS__: Bonus[]
export const bonuses = __STUDIO_EXPORTS__.map((entry) => ({
  ...entry,
  url:
    import.meta.env.BASE_URL +
    (import.meta.env.DEV ? 'docs/' : '') +
    'examples/' +
    entry.slug +
    '.ngputt.json',
}))

export async function bonusHole(slug: string, signal?: AbortSignal): Promise<Hole | undefined> {
  const entry = bonuses.find((item) => item.slug === slug)
  if (!entry) return
  const response = await fetch(entry.url, { signal, cache: 'no-cache' })
  if (!response.ok) throw Error('Cannot open ' + entry.slug)
  const { holes } = readCourse(await response.text())
  const h = holes[0]
  if (
    holes.length !== 1 ||
    h.name !== entry.name ||
    h.par !== entry.par ||
    h.parts.length !== entry.count ||
    h.conditions.place !== entry.place
  )
    throw Error('Different version of ' + entry.slug)
  return h
}
