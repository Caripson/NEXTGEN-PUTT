import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { places } from '../src/course/model'
import { originals } from '../src/course/catalog'
import { songs, scoreFor, soundtracks, theme } from '../src/audio/suite'

test('Each original and the title have distinct playable music. Studio follows the environment.', () => {
  const keys = originals.map(({ place }) => scoreFor({ place }))
  assert.equal(new Set(keys).size, 18)
  assert.deepEqual(new Set(places), new Set(originals.map((x) => x.place)))
  for (const place of places) assert.equal(scoreFor({ place }, true), theme)
  assert.ok(!keys.includes(theme))
  const tracks = [...keys, theme] as const
  assert.deepEqual(new Set(soundtracks), new Set(['auto', ...tracks]))
  const files = tracks.map((id) => readFileSync('public/sound/' + id + '.mp3'))
  assert.equal(new Set(files.map((x) => createHash('sha256').update(x).digest('hex'))).size, 19)
  for (const id of tracks) assert.ok(songs[id].length > 2)
})
