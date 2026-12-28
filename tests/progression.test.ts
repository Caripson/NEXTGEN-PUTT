import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compile } from '../src/course/geometry'
import { tourPlaces, singleFlag } from '../src/course/model'
import { destination } from '../src/rules/progression'
import { createRound, type Round } from '../src/rules/match'
import { participant } from '../src/rules/setup'
import { original } from './helpers'

test('Quick Play advances around the entire tour in order, including Krabi → Tylösand', () => {
  for (const [i, id] of tourPlaces.entries()) {
    const h = original(id)
    assert.equal(singleFlag(h), i + 1)
    assert.equal(singleFlag({ ...h, id: 'my-copy' }), 1)
    const r = createRound('quick', [h], [participant(0, 'Test')], compile(h), 1)
    const at = (i + 1) % tourPlaces.length
    for (const stage of ['ready', 'handoff', 'moving'] as const)
      assert.equal(destination({ ...r, stage }), undefined)
    assert.deepEqual(destination({ ...r, stage: 'final' }), {
      kind: 'original',
      at,
      place: tourPlaces[at],
      automatic: true,
    })
    assert.deepEqual(destination({ ...r, mode: 'local', stage: 'final' }), {
      kind: 'original',
      at,
      place: tourPlaces[at],
      automatic: false,
    })
  }
})
test('Respect the saved playlist order and never restart a completed match, playtest, playoff or challenge', () => {
  const holes = [
    original('krabi'),
    { ...original('wadi'), id: 'custom', name: 'Custom' },
    original('stockholm'),
  ]
  const r: Round = {
    ...createRound(
      'local',
      holes,
      [participant(0, 'One'), participant(1, 'Two')],
      compile(holes[0]),
      1,
    ),
    stage: 'score',
  }
  for (const i of [0, 1]) {
    const next = destination({ ...r, index: i })
    assert.ok(next && next.kind === 'sequence' && next.automatic)
    assert.equal(next.hole, r.holes[i + 1])
  }
  for (const mode of ['tour', 'local', 'test', 'challenge', 'playoff'] as const)
    assert.equal(destination({ ...r, mode, index: 2, stage: 'final' }), undefined)
  for (const mode of ['test', 'challenge', 'playoff'] as const)
    assert.equal(destination({ ...r, mode, holes: [holes[0]], stage: 'final' }), undefined)
  assert.equal(
    destination({ ...r, mode: 'quick', holes: [holes[1]], stage: 'final' })?.automatic,
    false,
  )
})
