import assert from 'node:assert/strict'
import { test } from 'node:test'
import { original } from './helpers'
import { compile, type Course } from '../src/course/geometry'
import { point } from '../src/course/model'
import {
  acceptTurn,
  active,
  commit,
  createRound,
  current,
  leaders,
  nextHole,
  resumeStroke,
  seedFor,
  settle,
  total,
  type Player,
  type Round,
} from '../src/rules/match'
import { simulate, step, type Outcome } from '../src/simulation/physics'
import { validateSave } from '../src/storage/rounds'
import { Setup } from '../src/rules/setup'
const players: Player[] = [
  { name: 'A', pattern: 'classic', color: '#ffffff' },
  { name: 'B', pattern: 'dots', color: '#fafa12' },
  { name: 'C', pattern: 'stripe', color: '#12b9da', cpu: 'Pro' },
]
const h = original('tylosand'),
  c = compile(h)
function settleAs(r: Round, course: Course, outcome: Outcome) {
  acceptTurn(r)
  const sim = commit(r, course, { yaw: 0, power: 0.3, tick: 24 })!
  assert.ok(sim)
  sim.outcome = outcome
  sim.ball = { ...sim.ball, ...point(r.turn + 1, 0.055, -2) }
  assert.ok(settle(r, sim, r.serial))
  assert.ok(!settle(r, sim, r.serial))
}
test('Only human-inclusive groups of 1–8 enter a normal match', () => {
  for (const size of [1, 2, 8])
    assert.equal(createRound('local', [h], Array(size).fill(players[0]), c, 1).players.length, size)
  for (const list of [[], [players[2]], Array(9).fill(players[0])])
    assert.throws(() => createRound('local', [h], list, c, 2))
})
test('One shot each, held handoffs, stable honours, ties and independent ball positions', () => {
  const r = createRound('local', [h, h], players, c, 1)
  const firstWind = seedFor(r)
  settleAs(r, c, 'stopped')
  assert.equal(r.stage, 'handoff')
  assert.equal(r.turn, 1)
  assert.equal(seedFor(r), firstWind)
  assert.equal(commit(r, c, { yaw: 0, power: 0.8, tick: 33 }), undefined)
  settleAs(r, c, 'sunk')
  assert.equal(r.stage, 'ready')
  assert.ok(current(r).cpu)
  assert.equal(seedFor(r), firstWind)
  settleAs(r, c, 'sunk')
  assert.equal(r.turn, 0)
  assert.equal(r.stage, 'handoff')
  assert.equal(active(r).ball.x, 1)
  settleAs(r, c, 'sunk')
  assert.equal(r.stage, 'score')
  nextHole(r, c)
  assert.deepEqual(r.order, [1, 2, 0])
  settleAs(r, c, 'sunk')
  settleAs(r, c, 'sunk')
  settleAs(r, c, 'sunk')
  assert.equal(r.stage, 'final')
  assert.equal(total(r, 0), 3)
  assert.deepEqual(leaders(r), [1, 2])
})
test('Water counts twice, a technical fault once. Both restore the pre-shot pose and respect the cap.', () => {
  const r = createRound('quick', [h], [players[0]], c, 3)
  const start = structuredClone(active(r).ball)
  settleAs(r, c, 'water')
  assert.equal(active(r).strokes, 2)
  assert.deepEqual(active(r).ball, start)
  settleAs(r, c, 'fault')
  assert.equal(active(r).strokes, 3)
  assert.deepEqual(active(r).ball, start)
  settleAs(r, c, 'water')
  settleAs(r, c, 'water')
  settleAs(r, c, 'water')
  assert.equal(active(r).strokes, 8)
  assert.ok(active(r).max)
  assert.equal(r.stage, 'final')
})
test('Serialized in-flight commands resolve exactly once and keep a snapshot of geometry', () => {
  const source = structuredClone(h)
  const r = createRound('local', [source], players, c, 9)
  const shot = { yaw: -0.34, power: 0.57, tick: 120 }
  const expected = simulate(c, active(r).ball, shot, seedFor(r))
  const sim = commit(r, c, shot)!
  assert.equal(commit(r, c, shot), undefined)
  for (let i = 0; i < 60; i++) step(c, sim)
  r.seconds += 0.5
  r.tick += 60
  const loaded = JSON.parse(JSON.stringify(r))
  assert.ok(validateSave(loaded))
  source.parts[0].x = 71
  assert.notEqual(loaded.holes[0].parts[0].x, 71)
  const continued = resumeStroke(loaded, c)!
  while (continued.outcome === 'moving') step(c, continued)
  assert.deepEqual(continued, expected)
  const serial = r.serial
  assert.ok(settle(loaded, continued, serial))
  assert.ok(!settle(loaded, continued, serial))
  assert.equal(loaded.seats[0].strokes, 1)
  assert.equal(resumeStroke(loaded, c), undefined)
  assert.equal(loaded.stage, 'handoff')
  assert.deepEqual(JSON.parse(JSON.stringify(loaded)), loaded)
})
test('With one human, no device handoff even across CPU turns', () => {
  const r = createRound('local', [h], [players[0], players[2]], c, 8)
  for (let i = 0; i < 5; i++) {
    assert.equal(r.stage, 'ready')
    settleAs(r, c, 'stopped')
  }
})

test('Incomplete journal frames, mismatched seeds and malformed commands cannot resume', () => {
  const r = createRound('local', [h], players, c, 419)
  assert.ok(validateSave(r))
  assert.ok(commit(r, c, { yaw: -2, power: 0.5, tick: 41 }))
  assert.ok(validateSave(r))
  for (const damage of [
    { pending: { ...r.pending, seed: 0 } },
    { pending: { ...r.pending, shot: { yaw: 1, power: 1.02, tick: 0 } } },
    { pending: { ...r.pending, from: {} } },
    { pending: null },
    { seats: [{ ...r.seats[0], ball: { ...r.seats[0].ball, q: [] } }, ...r.seats.slice(1)] },
    { players: [{ ...players[0], cpu: 'Other' }, ...players.slice(1)] },
    { scores: [[], [], [{ strokes: 9 }]] },
    { seconds: Number.NaN },
  ])
    assert.ok(!validateSave({ ...r, ...damage }))
})

test('Replacing and adding seats preserves chosen styles and fills all eight colours and patterns', () => {
  const setup = new Setup(false, [h], [], 'Player')
  setup.addPlayer('Player')
  setup.addPlayer('Player')
  setup.players.splice(1, 1)
  setup.players[0].pattern = 'wave'
  const chosen = structuredClone(setup.players)
  for (let i = 0; i < 10; i++) setup.addPlayer('Player')
  assert.deepEqual(setup.players.slice(0, 3), chosen)
  assert.equal(setup.players.length, 8)
  for (const key of ['color', 'pattern', 'name'] as const)
    assert.equal(new Set(setup.players.map((p) => p[key])).size, 8)
})
