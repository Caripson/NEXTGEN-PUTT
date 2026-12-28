import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { readCourse } from '../src/course/format'
import { starterRounds } from '../src/course/rounds'
import { places } from '../src/course/model'
import { playable } from '../src/course/validate'
import { scenes } from '../src/editor/scenes'
import type { Bonus } from '../src/bonus'

/** One exported hole per file. Keep the tour, templates and extra holes in
 * separate namespaces so a contribution cannot take over an existing URL. */
export function showcase(dir = 'docs/examples') {
  const reserved = new Set<string>([
    ...places,
    ...scenes,
    ...starterRounds.map((item) => item.slug),
    'build',
    'learn',
    'examples',
    'round',
  ])
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.name.endsWith('.ngputt.json'))
    .map((entry) => {
      const file = entry.name
      const slug = file.slice(0, -'.ngputt.json'.length)
      if (
        !entry.isFile() ||
        !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
        slug.length > 64 ||
        reserved.has(slug)
      )
        throw Error('Invalid or reserved hole filename ' + file)
      const source = readFileSync(join(dir, file), 'utf8')
      const { holes } = readCourse(source)
      const hole = holes[0]
      if (holes.length !== 1 || !playable(hole)) throw Error('Expected one playable hole in ' + file)
      const info: Bonus = {
        slug,
        name: hole.name,
        par: hole.par,
        place: hole.conditions.place,
        count: hole.parts.length,
      }
      return { file, source, info, hole }
    })
    .sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0))
}
