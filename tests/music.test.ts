import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { places } from '../src/course/model'
import { ambienceGain, windLevel } from '../src/audio/mix'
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

test('Wind keeps its direction and dynamics while the gain bends below the weather ceiling', () => {
  for (const profile of ['clear', 'spray', 'dust', 'rain', 'snow'] as const) {
    for (const f of [440, 880, 2000, 4500]) {
      let last = -1,
        increment = Infinity
      for (let i = 0; i < 60; i++) {
        const v = windLevel(i, f, profile, 1)
        assert(v > last && v - last <= increment + 1e-10 && v < 0.115)
        if (i > 0) increment = v - last
        last = v
      }
      assert(windLevel(8, 475, profile, 1) >= windLevel(8, f, profile, 1))
    }
  }
  assert.equal(ambienceGain(0, 0.5, true), 0)
  assert.equal(ambienceGain(0.64, 0, true), 0.64)
  assert(ambienceGain(0.44, 0.26, true) < ambienceGain(0.44, 0.26, false))
  assert(ambienceGain(0.44, 0.26, false) < ambienceGain(0.44, 0.015, false))
})

test('Celebration masters and the three small local cues are packaged with the release', () => {
  for (const id of ['firework', 'gallery', 'shower']) {
    const master = readFileSync('art/audio/celebration/' + id + '.wav')
    assert.equal(master.toString('ascii', 0, 4), 'RIFF')
    assert.equal(master.readUInt32LE(24), 48000)
    const cue = readFileSync('public/sound/' + id + '.mp3')
    assert(cue.length > 20000 && cue.length < 50000)
  }
})
