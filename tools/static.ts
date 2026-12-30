/** Inspect the bytes being shipped. Also run the UI against both configured base paths. */
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { songs, scenes as ambience } from '../src/audio/suite'
import { sizesFor, dimensions } from '../src/premiere/renditions'
import { gzipSync } from 'node:zlib'
import { readCourse } from '../src/course/format'
import { readRound, starterRounds } from '../src/course/rounds'
import { originalIds, places, tourPlaces } from '../src/course/model'
import { scenes } from '../src/editor/scenes'
import { validate } from '../src/course/validate'
import { showcase } from './showcase'
const base = process.env.BASE_PATH || '/'
const dist = (name: string) => readFileSync('dist/' + name, 'utf8')
const copyright = '2026 Johan Caripson, GPLv3'
assert.equal(JSON.parse(readFileSync('package.json', 'utf8')).license, 'GPL-3.0-only')
assert.match(dist('LICENSE'), /^\s*GNU GENERAL PUBLIC LICENSE\s+Version 3, 29 June 2007/)
assert(readFileSync('art/premiere/fanfare.flac').includes(copyright))
const release = JSON.parse(dist('version.json')).version
assert.match(release, /^[a-f0-9]{16}$/)
for (const page of ['index.html', 'play/index.html']) {
  const html = dist(page)
  assert.ok(html.includes('rel="license" href="' + base + 'LICENSE"'), page)
  assert.ok(html.slice(0, 1000).includes('<meta charset="UTF-8"'))
  assert.ok(html.includes('name="ng-build" content="' + release + '"'))
  assert.ok(html.includes('"' + base + 'version.json"'))
  assert.ok(html.includes('name="author" content="Johan Caripson"'), page)
  assert(html.includes('href="' + base + 'icons/putt-180.png"'), page)
  assert(html.includes('href="' + base + 'site.webmanifest"'), page)
  const covers = [
    ...html.matchAll(/<link\b(?=[^>]*\brel="preload")(?=[^>]*\bas="image")[^>]*\bhref="([^"]+)"/g),
  ]
  if (page === 'index.html') {
    assert.equal(covers.length, 2)
    assert.ok(covers[0][1].startsWith(base + 'assets/krabi-small-'))
    assert.ok(covers[1][1].startsWith(base + 'assets/krabi-') && !covers[1][1].includes('krabi-small'))
  } else assert.equal(covers.length, 0)
  const entry = html.match(/<script\b[^>]*\bsrc="([^"]+)"/)?.[1]
  assert(entry && entry.startsWith(base) && entry.endsWith('.js'), page)
  assert.ok(
    dist(entry.slice(base.length)).includes('NEXTGEN PUTT · Created by Johan Caripson · GPL-3.0-only'),
    page,
  )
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
const manifest = JSON.parse(dist('site.webmanifest'))
assert.equal(manifest.display, 'standalone')
assert.equal(manifest.id, './')
assert.equal(manifest.scope, './')
assert.equal(manifest.start_url, './play/')
for (const n of [180, 192, 512]) {
  const name = 'icons/putt-' + n + '.png'
  const icon = readFileSync('dist/' + name)
  assert.equal(icon.readUInt32BE(0), 0x89504e47)
  assert.equal(icon.readUInt32BE(16), n)
  assert.equal(icon.readUInt32BE(20), n)
  if (n !== 180) assert(manifest.icons.some((entry: { src: string }) => entry.src === name))
}
const movies = (['wide', 'tall'] as const).flatMap((layout) =>
  sizesFor(layout).flatMap((size) =>
    ['mp4', 'webm'].map((codec) => ({
      file: `${layout}-${size}.${codec}`,
      dims: dimensions(layout, size),
      max: { 720: 3, 1080: 5.7, 1440: 8.5, 2160: 17 }[size] * 1e6,
    })),
  ),
)
assert.equal(movies.length, 12)
assert.deepEqual(
  readdirSync('dist/intro')
    .filter((name) => !name.startsWith('.'))
    .sort(),
  movies.map((movie) => movie.file).sort(),
)
for (const { file: movie, dims, max } of movies) {
  const b = readFileSync('dist/intro/' + movie)
  assert(b.includes(copyright), movie)
  assert(b.equals(readFileSync('public/intro/' + movie)), movie)
  assert(b.length > 200000 && b.length < max, movie)
  if (movie.endsWith('.mp4')) {
    assert.equal(b.toString('ascii', 4, 8), 'ftyp')
    assert(b.indexOf('moov') > 0 && b.indexOf('moov') < b.indexOf('mdat'), movie)
    assert(b.includes('avc1') && b.includes('mp4a'), movie)
    const header = b.indexOf('tkhd') - 4
    assert(header > 0, movie)
    const end = header + b.readUInt32BE(header)
    assert.deepEqual([b.readUInt16BE(end - 8), b.readUInt16BE(end - 4)], dims, movie)
  } else {
    assert.equal(b.readUInt32BE(), 0x1a45dfa3)
    assert(b.includes('V_VP9') && b.includes('A_OPUS'), movie)
    // EBML PixelWidth and PixelHeight are two-byte unsigned values here.
    const [width, height] = dims
    const tracks = b.subarray(0, 4096)
    assert(tracks.includes(Buffer.from([0xb0, 0x82, width >> 8, width & 255])), movie)
    assert(tracks.includes(Buffer.from([0xba, 0x82, height >> 8, height & 255])), movie)
  }
}
const samples = JSON.parse(readFileSync('art/audio/sfxmint.json', 'utf8'))
assert.equal(samples.license, 'CC0-1.0')
for (const [file, source] of Object.entries(samples.files as Record<string, { sha256: string }>)) {
  const bytes = readFileSync('dist/sound/' + file)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), source.sha256, file)
}
const music = Object.keys(songs).map((name) => name + '.mp3')
const cues = ['burner', 'cavern', 'lakebell', 'floe', 'viaduct'].map((id) => id + '.mp3')
const celebration = ['firework.mp3', 'gallery.mp3', 'shower.mp3']
const delivered = readdirSync('dist/sound').filter((name) => !name.startsWith('.'))
assert.deepEqual(
  delivered.sort(),
  [...Object.keys(samples.files), 'green.wav', ...music, ...cues, ...celebration].sort(),
)
for (const place of places)
  for (const { file } of ambience[place])
    assert.ok(delivered.includes(file + '.mp3'), place + ' ' + file)
for (const name of [...music, ...cues, 'green.wav', ...celebration]) {
  const bytes = readFileSync('dist/sound/' + name)
  if (music.includes(name)) assert(bytes.includes(copyright), name)
  assert.ok(
    bytes.length >= (celebration.includes(name) ? 20000 : 100000) && bytes.length < 2000000,
    name,
  )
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
assert.ok(
  modules.some(
    (name) => name.startsWith('weather-gpu-') && dist('assets/' + name).includes('dispatchWorkgroups'),
  ),
)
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
