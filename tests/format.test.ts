import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { compile } from '../src/course/geometry'
import { playable } from '../src/course/validate'
import { simulate, startBall } from '../src/simulation/physics'
import {
  localTitle,
  ImportError,
  MAX_BYTES,
  MAX_HOLES,
  MAX_PARTS,
  readCourse,
  writeCourse,
} from '../src/course/format'
import { envelope, part } from '../src/course/model'
import { original } from './helpers'
test('Original files, ordered repeats and empty drafts round-trip', () => {
  const h = original('krabi')
  const round = envelope([h, { ...h, id: 'draft', name: 'Draft', parts: [] }, h], 'Friends')
  assert.deepEqual(readCourse(writeCourse(round)), round)
})
test('Unsupported versions, values, fields, resource references and code are rejected', () => {
  const h = original('krabi'),
    p = h.parts[0]
  const valid = envelope([h])
  for (const item of [
    { ...valid, version: 2 },
    { ...valid, extra: true },
    null,
    [],
    { ...valid, name: 'https://example.com' },
    { ...valid, name: '<script>bad()</script>' },
    { ...valid, holes: Array(MAX_HOLES + 1).fill(h) },
  ]) {
    assert.throws(() => readCourse(JSON.stringify(item)), ImportError)
  }
  for (const parts of [
    [p, p],
    [{ ...p, x: 999 }],
    Array(MAX_PARTS + 1).fill(p),
    [{ ...p, kind: 'script' }],
    [{ ...p, url: 'file:///x' }],
    [{ ...p, width: -1 }],
    [{ ...p, yaw: null }],
    [{ ...p, surface: 'dust' }],
    [{ ...p, speed: '12' }],
    [{ ...p, color: 'url(x)' }],
  ]) {
    assert.throws(() => readCourse(JSON.stringify({ ...valid, holes: [{ ...h, parts }] })), ImportError)
  }
  assert.throws(() => readCourse('{"__proto__":{}}'), ImportError)
  assert.throws(() => readCourse('{'), ImportError)
  assert.throws(() => readCourse('å'.repeat(MAX_BYTES / 2 + 1)), ImportError)
  const marker = part('cup', 'cup')
  assert.throws(
    () =>
      readCourse(
        JSON.stringify({ ...valid, holes: [{ ...h, parts: [marker], name: 'javascript:alert(1)' }] }),
      ),
    ImportError,
  )
})

test('The minimal example in the guide imports and accepts a normal putt', () => {
  const text = readFileSync('docs/COURSE_FORMAT.md', 'utf8')
  const json = text.split('```json')[1].split('```')[0]
  const [hole] = readCourse(json).holes
  assert.ok(playable(hole))
  const c = compile(hole)
  assert.equal(simulate(c, startBall(c), { power: 0.421, yaw: 0, tick: 97 }, 23).outcome, 'sunk')
})

test('Local titles keep Swedish letters and always remain exportable', () => {
  const h = original('tylosand')
  for (const name of [
    'Å, ä, ö i kvällsljus',
    ' A<B> ',
    'https://example.com',
    '<>{}',
    'javascript:alert(1)',
    'x'.repeat(97),
  ]) {
    const value = localTitle(name, 'Sweden')
    assert.equal(readCourse(writeCourse(envelope([{ ...h, name: value }]))).holes[0].name, value)
  }
  assert.equal(localTitle(' Å, ä, ö ', 'Default'), 'Å, ä, ö')
  assert.equal(localTitle('http://example.org', 'Default'), 'Default')
})
