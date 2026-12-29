/** Inspect the bytes being shipped. Also run the UI against both configured base paths. */
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { songs, scenes as ambience } from '../src/audio/suite'
import { gzipSync } from 'node:zlib'
import { readCourse } from '../src/course/format'
import { readRound, starterRounds } from '../src/course/rounds'
import { originalIds, places, tourPlaces } from '../src/course/model'
import { scenes } from '../src/editor/scenes'
import { validate } from '../src/course/validate'
import { showcase } from './showcase'
const base = process.env.BASE_PATH || '/'
const dist = (name: string) => readFileSync('dist/' + name, 'utf8')
for (const page of ['index.html', 'play/index.html']) {
  const html = dist(page)
  assert.ok(html.includes('name="author" content="Johan Caripson"'), page)
  for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    assert.ok(m[1].startsWith(base), m[1])
    assert.ok(statSync('dist/' + m[1].slice(base.length)).isFile())
  }
}
for (const file of ['LICENSE', 'THIRD_PARTY_NOTICES.md']) {
  assert.equal(dist(file), readFileSync(file, 'utf8'))
}
assert.deepEqual(
  JSON.parse(dist('ngputt.schema.json')),
  JSON.parse(readFileSync('docs/ngputt.schema.json', 'utf8')),
)
const samples = JSON.parse(readFileSync('art/audio/sfxmint.json', 'utf8'))
assert.equal(samples.license, 'CC0-1.0')
for (const [file, source] of Object.entries(samples.files as Record<string, { sha256: string }>)) {
  const bytes = readFileSync('dist/sound/' + file)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), source.sha256, file)
}
const music = Object.keys(songs).map((name) => name + '.mp3')
const cues = ['burner', 'cavern', 'lakebell', 'floe', 'viaduct'].map((id) => id + '.mp3')
const delivered = readdirSync('dist/sound').filter((name) => !name.startsWith('.'))
assert.deepEqual(
  delivered.sort(),
  [...Object.keys(samples.files), 'green.wav', ...music, ...cues].sort(),
)
for (const place of places)
  for (const { file } of ambience[place])
    assert.ok(delivered.includes(file + '.mp3'), place + ' ' + file)
for (const name of [...music, ...cues, 'green.wav']) {
  const bytes = readFileSync('dist/sound/' + name)
  assert.ok(bytes.length >= 100000 && bytes.length < 2000000, name)
  assert.ok(bytes.equals(readFileSync('public/sound/' + name)), name)
}
const assets = readdirSync('dist/assets')
for (const site of ['kloofendal', 'kloppenheim', 'qwantani']) {
  for (const size of [2048, 4096]) {
    const sky = 'sky-' + site + '-' + size / 1024 + 'k'
    const asset = assets.find((f) => f.startsWith(sky + '-') && f.endsWith('.webp'))
    assert.ok(asset, sky)
    const b = readFileSync('dist/assets/' + asset)
    assert.equal(b.toString('ascii', 8, 16), 'WEBPVP8L')
    assert.equal(b[20], 47)
    const dims = b.readUInt32LE(21)
    assert.equal((dims & 16383) + 1, size)
    assert.equal(((dims >>> 14) & 16383) + 1, size / 4)
    assert.ok(b.length < (size === 2048 ? 750000 : 3000000), sky)
  }
}
const modules = assets.filter((file) => file.endsWith('.js'))
assert.ok(modules.some((name) => name.startsWith('worker-')))
const banned = /\b(?:fetch|import|Worker|WebSocket)\s*\(\s*['"`][a-z]+:\/\//i
for (const name of assets.filter((name) => /\.(?:js|css)$/.test(name))) {
  const contents = dist('assets/' + name)
  assert.ok(
    !contents.includes('/Users/') && !contents.includes('localhost:') && !banned.test(contents),
    name,
  )
}
for (const id of originalIds) {
  const course = readCourse(dist('holes/' + id + '.ngputt.json')).holes[0]
  assert.equal(course.id, id)
  assert.deepEqual(validate(course), [])
}
for (const id of places) {
  assert.ok(
    modules.some((f) => f.startsWith(id + '-')),
    id + ' should be a separate environment',
  )
}
for (const id of scenes) {
  const example = readCourse(dist('examples/' + id + '.ngputt.json'))
  assert.equal(example.holes.length, 1)
  assert.deepEqual(
    validate(example.holes[0]).filter((issue) => issue.fatal),
    [],
  )
}
for (const { file, source } of showcase())
  assert.equal(dist('examples/' + file), source, 'Studio export ' + file)
for (const entry of starterRounds) {
  const name = 'examples/' + entry.slug + '.ngputt.json'
  const source = dist(name)
  assert.equal(source, readFileSync('public/' + name, 'utf8'))
  readRound(entry, source)
}
const tour = readCourse(dist('examples/world-tour.ngputt.json'))
assert.deepEqual(
  tour.holes.map((h) => h.id),
  tourPlaces,
)
console.log(
  'Verified',
  base,
  originalIds.length,
  'courses,',
  modules.length,
  'local modules,',
  modules.reduce((n, f) => n + gzipSync(dist('assets/' + f)).length, 0),
  'bytes of gzipped JS across all chunks',
)
