import { test } from 'node:test'
import assert from 'node:assert/strict'
import { originalIds, tourPlaces } from '../src/course/model'
import { itinerary, totals, type MatchLength, type ResultAction } from '../src/online/series'
import { begin, play, resetConsent, respond, table, withdraw, type Room } from '../worker/round'

function room(kind: Room['kind'] = 'random', length: MatchLength = 1, n = 2): Room {
  const room: Room = {
    code: 'ABCD23',
    kind,
    hole: 'tylosand',
    length,
    updated: 0,
    members: Array.from({ length: n }, (_, i) => ({
      name: 'P' + i,
      avatar: i,
      token: 'secret' + i,
      ready: false,
    })),
  }
  begin(room)
  return room
}

// Place each player one short putt below the limit, except for an optional
// player who has already sunk in seven. The server still settles each shot.
function finish(r: Room, ahead?: number) {
  const state = r.match!
  r.members.forEach((p, i) => {
    p.ready = !p.left
    if (p.left) return
    state.seats[i].strokes = 7
    if (i === ahead) state.seats[i].done = true
  })
  if (state.turn === ahead) state.turn = state.seats.findIndex((s) => !s.done)
  for (let i = 0; i < state.seats.length && r.match!.stage === 'ready'; i++) {
    const { turn, serial } = r.match!
    assert(!r.members[turn].left)
    assert(play(r, r.members[turn].token, state.id, serial, { power: 0.02, yaw: 0, tick: 20 }))
  }
  assert.equal(r.match!.stage, 'final')
}
const next = (r: Room): ResultAction => ({ type: 'next', match: r.match!.id })
const vote = (r: Room, length: MatchLength): ResultAction => ({
  type: 'rematch',
  match: r.match!.id,
  length,
})
function advance(r: Room) {
  const cmd = next(r)
  const hole = r.hole
  const projected = r.series!.next
  const offset = r.series!.offset + r.match!.serial
  for (const [seat, player] of r.members.entries()) {
    if (player.left) continue
    assert.equal(r.match!.id, cmd.match)
    assert(respond(r, seat, cmd))
    assert(!respond(r, seat, cmd))
  }
  assert.notEqual(r.match!.id, cmd.match)
  assert.equal(r.match!.stage, 'ready')
  assert.equal(r.match!.serial, 0)
  assert.equal(r.series!.offset, offset)
  assert.notEqual(r.hole, hole)
  assert.equal(r.hole, projected)
  assert.equal(r.match!.turn, r.series!.starter)
  assert(r.members.every((p) => !p.ready))
  assert(r.series!.replies.every((reply) => !Object.keys(reply).length))
}

test('repeated ties move to new tees without a vote, then both players must approve the same rematch', () => {
  const r = room()
  const original = r.match!.id
  for (let i = 0; i < 3; i++) {
    assert.equal(r.match!.turn, i % 2)
    assert.equal(r.hole, tourPlaces[i])
    assert(!respond(r, 0, next(r)))
    finish(r)
    assert.equal(r.series!.winner, undefined)
    assert(!respond(r, 0, vote(r, 1)))
    advance(r)
    assert.equal(r.series!.id, original)
  }
  assert.equal(r.series!.scores.length, 1)
  finish(r, 1)
  assert.equal(r.series!.winner, 1)
  assert(!respond(r, 0, next(r)))
  assert(!respond(r, 0, { type: 'rematch', match: original, length: 1 }))
  const last = r.match!.id
  for (const length of [0, -1, 3, 10, '9', 18.5, null, [], {}, true])
    assert(!respond(r, 0, { type: 'rematch', match: last, length } as ResultAction))
  assert(respond(r, 1, vote(r, 1)))
  assert(!respond(r, 1, vote(r, 1)))
  assert(!respond(r, 1, vote(r, 9)))
  assert(respond(r, 0, vote(r, 18)))
  assert.equal(r.match!.id, last)
  assert(respond(r, 1, vote(r, 18)))
  assert.equal(r.series!.game, 2)
  assert.notEqual(r.series!.id, original)
  assert.equal(r.series!.id, r.match!.id)
  assert.equal(r.series!.index, 0)
  assert.equal(r.series!.offset, 0)
  assert.equal(r.series!.holes.length, 18)
  assert.deepEqual(totals(r.series!), [0, 0])
  assert(!respond(r, 0, { type: 'rematch', match: last, length: 18 }))
})

test('applause is positive, once per player per result, and never a message during play', () => {
  const r = room()
  const cmd = { type: 'react', match: r.match!.id, reaction: 'applause' } as const
  assert(!respond(r, 0, cmd))
  finish(r)
  assert(!respond(r, 0, { ...cmd, reaction: 'congrats' }))
  assert(!respond(r, 0, { ...cmd, reaction: 'text' } as unknown as ResultAction))
  assert(respond(r, 0, { ...cmd, text: 'not sent' } as ResultAction))
  assert(!JSON.stringify(table(r, 1)).includes('not sent'))
  assert(!respond(r, 0, cmd))
  assert(respond(r, 1, cmd))
  advance(r)
  finish(r, 0)
  assert(!respond(r, 0, cmd))
  const congrats = { ...cmd, match: r.match!.id, reaction: 'congrats' } as const
  assert(!respond(r, 0, congrats))
  assert(respond(r, 1, congrats))
  assert(!respond(r, 1, { ...congrats, reaction: 'applause' }))
  assert(respond(r, 0, vote(r, 9)))
  withdraw(r, 1)
  assert.equal(r.series!.replies[0].length, undefined)
  assert.equal(table(r, 0).series!.replies[1].reaction, 'congrats')
  assert(!respond(r, 1, vote(r, 9)))
  assert(!respond(r, 0, { ...cmd, match: r.match!.id }))
  assert.equal(r.series!.winner, 0)
})

test('9 and 18 holes use unique originals, count all shots and only break an overall tie', () => {
  for (const count of [9, 18] as const) {
    for (const previous of originalIds) {
      const holes = itinerary(count, previous)
      assert.notEqual(holes[0], previous)
      assert.deepEqual(new Set(holes), new Set(count === 9 ? tourPlaces : originalIds))
    }
    const r = room()
    finish(r, 1)
    assert(respond(r, 0, vote(r, count)))
    assert(respond(r, 1, vote(r, count)))
    for (let i = 0; i < count; i++) {
      assert.equal(r.series!.index, i)
      assert.equal(r.hole, r.series!.holes[i])
      finish(r, i === 0 || i === 1 ? 0 : i === count - 1 ? 1 : undefined)
      if (i < count - 1) {
        assert.equal(r.series!.winner, undefined)
        advance(r)
      }
    }
    assert.equal(r.series!.winner, 0)
    assert.equal(r.series!.next, undefined)
    assert.deepEqual(totals(r.series!), [8 * count - 2, 8 * count - 1])
    assert(respond(r, 0, vote(r, count)))
    assert(respond(r, 1, vote(r, count)))
    for (let i = 0; i < count; i++) {
      finish(r)
      advance(r)
    }
    assert.equal(r.series!.index, count)
    finish(r, 1)
    assert.equal(r.series!.winner, 1)
    assert.equal(r.series!.scores.length, count)
    assert.deepEqual(totals(r.series!), [8 * count, 8 * count])
  }
})

test('a private duel has playoffs and only the host can choose the next length', () => {
  for (const count of [1, 9, 18] as const) {
    const r = room('private', count)
    for (let i = 0; i < count + 1; i++) {
      finish(r)
      assert.equal(r.series!.winner, undefined)
      assert(!respond(r, 0, vote(r, 1)))
      advance(r)
    }
    finish(r, 0)
    assert.equal(r.series!.winner, 0)
    assert(respond(r, 1, { type: 'react', match: r.match!.id, reaction: 'congrats' }))
    assert(!respond(r, 1, vote(r, 18)))
    assert(respond(r, 0, vote(r, 9)))
    assert(!respond(r, 1, vote(r, 18)))
    resetConsent(r, r.members[1])
    assert(!respond(r, 1, vote(r, 9)))
    assert(respond(r, 0, vote(r, 18)))
    assert(respond(r, 1, vote(r, 18)))
    assert.equal(r.length, 18)
    assert.equal(r.series!.holes.length, 18)
    assert.equal(r.series!.game, 2)
    assert.equal(r.series!.replies[1].reaction, undefined)
  }
})

test('host length is final for private groups, even with a shared lead', () => {
  assert(!room('private', 1, 3).series)
  for (const count of [9, 18] as const) {
    const r = room('private', count, count === 9 ? 3 : 8)
    if (count === 9) withdraw(r, 2)
    for (let i = 0; i < count; i++) {
      assert.equal(r.hole, originalIds[i])
      finish(r)
      assert(!respond(r, 0, vote(r, 1)))
      assert(!respond(r, 0, { type: 'react', match: r.match!.id, reaction: 'applause' }))
      if (i < count - 1) advance(r)
    }
    assert.equal(r.series!.next, undefined)
    assert(!respond(r, 0, next(r)))
    const card = structuredClone(r.series!.scores)
    withdraw(r, 1)
    assert.deepEqual(r.series!.scores, card)
    assert(table(r, 0).players[1].departed)
    assert(!table(r, 0).players[1].left)
  }
})

test('a private round continues past departures at the green and on the scorecard', () => {
  const r = room('private', 9, 4)
  finish(r)
  for (const seat of [0, 2, 3]) assert(respond(r, seat, next(r)))
  withdraw(r, 1)
  assert.equal(r.series!.index, 1)
  assert.equal(r.match!.turn, 2)
  assert(r.match!.seats[1].done)
  withdraw(r, 2)
  assert.equal(r.match!.turn, 3)
  finish(r, 0)
  assert.deepEqual(
    r.series!.scores[1].map((s) => s?.strokes),
    [7, undefined, undefined, 8],
  )
  advance(r)
  assert.equal(r.match!.turn, 3)
  assert.equal(r.match!.seats.filter((s) => !s.done).length, 2)
})
