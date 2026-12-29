import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compile } from '../src/course/geometry'
import { tourPlaces, singleFlag } from '../src/course/model'
import { destination, ResultTimer } from '../src/rules/progression'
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

test('The scorecard starts on its first frame and keeps all countdown steps after a stall', () => {
  for (const seconds of [5, 7]) {
    const timer = new ResultTimer(seconds)
    assert.equal(timer.frame(45000), seconds)
    assert.equal(timer.frame(57000), seconds)
    for (let ms = 100; ms <= 1000 * seconds; ms += 100) {
      assert.equal(timer.frame(57000 + ms), Math.max(0, Math.ceil(seconds - (250 + ms) / 1000)))
    }
    assert.equal(timer.frame(90000), 0)
    for (const hz of [30, 60, 120]) {
      const normal = new ResultTimer(seconds)
      const seen = new Set<number>()
      for (let i = 0; i < seconds * hz; i++) seen.add(normal.frame((i * 1000) / hz))
      assert.deepEqual(
        [...seen],
        Array.from({ length: seconds }, (_, i) => seconds - i),
      )
      assert.equal(normal.frame(seconds * 1000 + 0.01), 0)
    }
  }
})
