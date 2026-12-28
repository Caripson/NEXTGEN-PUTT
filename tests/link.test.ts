import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { envelope, tourPlaces } from '../src/course/model'
import { readCourse } from '../src/course/format'
import { courseLink, openLink, LinkError, LINK_BYTES, LINK_LIMIT } from '../src/storage/link'

const base = 'https://example.test/NEXTGEN-PUTT/play/index.html?studio=learn#old'
const source = (path: string) => readCourse(readFileSync(path, 'utf8')).holes[0]
const originals = tourPlaces.map((id) => source('public/holes/' + id + '.ngputt.json'))
const examples = readdirSync('docs/examples')
  .filter((a) => a.endsWith('.ngputt.json'))
  .map((a) => source('docs/examples/' + a))
const raw = (s: string) => '#course=1u.' + Buffer.from(s).toString('base64url')
const zipped = (s: string) => '#course=1g.' + gzipSync(s).toString('base64url')
test('All originals and examples preserve complete geometry through a nested-base share link', async () => {
  for (const h of [...originals, ...examples]) {
    const file = envelope([h], 'Överblick · 海 ⛳')
    const result = new URL(await courseLink(file, base))
    assert.ok(result.href.length < LINK_LIMIT)
    assert.equal(result.search, '')
    assert.equal(result.pathname, '/NEXTGEN-PUTT/play/')
    assert.deepEqual(await openLink(result.hash), file)
    assert.deepEqual(await openLink(raw(JSON.stringify(file))), file)
  }
  const route = envelope(originals, 'One unmodified tour')
  const complete = new URL(await courseLink(route, 'https://example.test/play/'))
  assert.equal(complete.pathname, '/play/')
  assert.deepEqual(await openLink(complete.hash), route)
})
test('Reject damaged, unsafe, oversized and unknown links before any preview or save', async () => {
  const h = originals[0]
  const good = envelope([h])
  const text = JSON.stringify(good)
  const altered = [
    { ...good, version: 3 },
    { ...good, name: 'https://example.test/tracker' },
    { ...good, proof: true },
    { ...good, holes: [{ ...h, parts: [h.parts[0], h.parts[0]] }] },
  ]
  const inputs = [
    '#course=',
    '#course=2g.bad',
    '#bad',
    '#course=1g.ZZ',
    '#course=1u.%2b',
    '#course=1u.****',
    '#course=1u.ww',
    zipped(text).slice(0, -5),
    raw('missing'),
    ...altered.flatMap((x) => [raw(JSON.stringify(x)), zipped(JSON.stringify(x))]),
  ]
  for (const invalid of inputs) await assert.rejects(openLink(invalid), LinkError)
  await assert.rejects(openLink('#course=1u.' + 'a'.repeat(LINK_LIMIT)), { reason: 'size' })
  await assert.rejects(openLink(zipped(text + ' '.repeat(LINK_BYTES))), { reason: 'size' })
  const many = envelope(Array.from({ length: 27 }, () => examples.find((h) => h.parts.length > 18)!))
  await assert.rejects(courseLink(many, base), { reason: 'size' })
  await assert.rejects(courseLink(good, 'file:///play/'), { reason: 'unsupported' })
})
test('No compressor is needed for a small course. A compressed link reports missing support', async () => {
  const file = envelope([originals[0]])
  const saved = globalThis.DecompressionStream
  try {
    Reflect.deleteProperty(globalThis, 'DecompressionStream')
    const result = new URL(await courseLink(file, base))
    assert.ok(result.hash.startsWith('#course=1u.'))
    assert.deepEqual(await openLink(result.hash), file)
    await assert.rejects(openLink(zipped(JSON.stringify(file))), { reason: 'unsupported' })
  } finally {
    globalThis.DecompressionStream = saved
  }
})
