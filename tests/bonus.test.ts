import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { template } from '../src/editor/templates'
import { envelope } from '../src/course/model'
import { writeCourse } from '../src/course/format'
import { showcase } from '../tools/showcase'

test('A Studio export adds a playable example without code or a render', () => {
  const dir = mkdtempSync(join(tmpdir(), 'putt-examples-'))
  try {
    assert.deepEqual(showcase(dir), [])
    const hole = template('På sanden', 'line')
    const text = writeCourse(envelope([hole]))
    writeFileSync(join(dir, 'pa-sanden.ngputt.json'), text)
    const [item] = showcase(dir)
    assert.equal(item.source, text)
    assert.deepEqual(item.info, {
      slug: 'pa-sanden',
      name: hole.name,
      par: hole.par,
      place: hole.conditions.place,
      count: hole.parts.length,
    })
    for (const [file, invalid] of [
      ['krabi', text],
      ['temple', text],
      ['world-tour', text],
      ['a.b', text],
      ['two words', text],
      ['playlist', writeCourse(envelope([hole, hole]))],
      [
        'broken',
        JSON.stringify(envelope([{ ...hole, parts: hole.parts.filter((p) => p.kind !== 'cup') }])),
      ],
      ['unknown', JSON.stringify({ ...envelope([hole]), version: 0 })],
      ['invalid', '{}'],
    ]) {
      const bad = join(dir, file + '.ngputt.json')
      writeFileSync(bad, invalid)
      assert.throws(() => showcase(dir), file)
      rmSync(bad)
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('All included examples use the original bytes and independent public addresses', () => {
  const extras = showcase()
  for (const slug of ['faraos-vik', 'lyktorna', 'putten', 'returen']) {
    const item = extras.find((row) => row.info.slug === slug)
    assert.ok(item)
    assert.equal(item.source, readFileSync('docs/examples/' + slug + '.ngputt.json', 'utf8'))
    assert.equal(item.hole.name, item.info.name)
  }
  assert.equal(new Set(extras.map(({ info }) => info.slug)).size, extras.length)
})
