/** Inspect the bytes being shipped. Also run the UI against both configured base paths. */
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { readCourse } from '../src/course/format'
import { places } from '../src/course/model'
import { validate } from '../src/course/validate'
const base = process.env.BASE_PATH || '/'
const dist = (name: string) => readFileSync('dist/' + name, 'utf8')
const html = dist('index.html')
for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
  assert.ok(m[1].startsWith(base), m[1])
  assert.ok(statSync('dist/' + m[1].slice(base.length)).isFile())
}
for (const file of ['LICENSE', 'THIRD_PARTY_NOTICES.md']) {
  assert.equal(dist(file), readFileSync(file, 'utf8'))
}
assert.deepEqual(
  JSON.parse(dist('ngputt.schema.json')),
  JSON.parse(readFileSync('docs/ngputt.schema.json', 'utf8')),
)
const assets = readdirSync('dist/assets')
const modules = assets.filter((file) => file.endsWith('.js'))
assert.ok(modules.some((name) => name.startsWith('worker-')))
const banned = /\b(?:fetch|import|Worker|WebSocket)\s*\(\s*['"`][a-z]+:\/\//i
for (const name of assets) {
  const contents = dist('assets/' + name)
  assert.ok(
    !contents.includes('/Users/') && !contents.includes('localhost:') && !banned.test(contents),
    name,
  )
}
for (const id of places) {
  const course = readCourse(dist('holes/' + id + '.ngputt.json')).holes[0]
  assert.equal(course.id, id)
  assert.deepEqual(validate(course), [])
  assert.ok(
    modules.some((f) => f.startsWith(id + '-')),
    id + ' should be a separate environment',
  )
}
const tour = readCourse(dist('examples/world-tour.ngputt.json'))
assert.deepEqual(
  tour.holes.map((h) => h.id),
  places,
)
console.log(
  'Verified',
  base,
  places.length,
  'courses,',
  modules.length,
  'local modules,',
  modules.reduce((n, f) => n + gzipSync(dist('assets/' + f)).length, 0),
  'bytes of gzipped JS across all chunks',
)
