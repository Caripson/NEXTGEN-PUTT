import { test } from 'node:test'
import assert from 'node:assert/strict'
import { originalIds } from '../src/course/model'
import { createRound } from '../src/rules/match'
import { avatarCount, colors } from '../src/rules/styles'
import { portraits } from '../src/online/portraits'
import { ballColors } from '../src/online/client'
import {
  cleanCode,
  validCode,
  readProfile,
  readShot,
  installState,
  golfer,
  seatsPerRoom,
} from '../src/online/protocol'
import { begin, play, table, withdraw, type Room } from '../worker/round'
import { layout } from '../worker/courses'
import { FrameQueue, isolatedFrame, loadWithin } from '../src/render/loading'
import { validateSave } from '../src/storage/rounds'
import { destination } from '../src/rules/progression'

function group(count = 2): Room {
  return {
    code: 'ABCD23',
    kind: 'private',
    hole: 'tylosand',
    updated: 0,
    members: Array.from({ length: count }, (_, i) => ({
      name: 'P' + i,
      avatar: i,
      token: 'secret' + i,
      ready: false,
    })),
  }
}
const putt = { yaw: 0, power: 0.02, tick: 120 }

test('each seat sees its own cover and a distinct ball for everyone, even with eight identical profiles', () => {
  assert.equal(colors.length, seatsPerRoom)
  for (const color of [...colors, undefined]) {
    const same = Object.freeze({ name: 'Maja', avatar: 0, color })
    for (let count = 2; count <= seatsPerRoom; count++) {
      const players = Array.from({ length: count }, () => same)
      for (let me = 0; me < count; me++) {
        const shown = ballColors(players, me)
        assert.equal(shown[me], color ?? colors[0])
        assert.equal(new Set(shown).size, count)
        assert(shown.every((value) => colors.includes(value)))
        assert.deepEqual(ballColors(structuredClone(players), me), shown)
      }
    }
  }
})

test('a collision never takes a different player’s colour or depends on order of entry', () => {
  const players = [0, 0, 1, 1, 4, 0, 2, 6].map((c, i) => ({
    name: 'P' + i,
    avatar: i % 3,
    color: colors[c],
  }))
  const reversed = [...players].reverse()
  for (const [me, player] of players.entries()) {
    const shown = ballColors(players, me)
    assert.equal(shown[me], player.color)
    assert.deepEqual(new Set(shown), new Set(colors))
    for (const seat of [4, 6, 7]) assert.equal(shown[seat], players[seat].color)
    assert.deepEqual(ballColors(reversed, reversed.indexOf(player)).reverse(), shown)
  }
  const both = players.slice(0, 2)
  assert.deepEqual(ballColors(both, 0), [colors[0], colors[1]])
  assert.deepEqual(ballColors(both, 1), [colors[1], colors[0]])
})

test('online balls only accept built-in colours and mascots, including avatar zero', () => {
  assert.equal(portraits.length, avatarCount)
  const legacy = { name: 'Liv', avatar: 0 }
  assert.deepEqual(golfer(legacy), { ...legacy, color: colors[0], pattern: 'classic' })
  for (const [avatar] of portraits.entries()) {
    for (const color of colors) {
      const profile = { name: 'Liv', avatar, color }
      const clean = readProfile({ ...profile, pattern: 'dots', image: 'portrait.svg', token: 'guest' })
      assert.deepEqual(clean, profile)
      assert.deepEqual(golfer(clean!), {
        ...profile,
        pattern: color === colors[0] ? 'classic' : 'stripe',
      })
    }
  }
  for (const color of [null, 1, [], {}, '', 'red', '#ffffff', 'url(avatar.svg)'])
    assert.equal(readProfile({ ...legacy, color }), undefined)
})

test('online identities, codes and shot inputs are bounded and stripped of extra fields', () => {
  assert.equal(cleanCode(' abC-d23 '), 'ABCD23')
  assert(validCode('ABCD23'))
  assert(!validCode('OI01AA'))
  assert(!validCode('2222222'))
  assert.deepEqual(readProfile({ name: '  Åsa  \u202E   C ', avatar: 9, cpu: 'Pro' }), {
    name: 'Åsa C',
    avatar: 9,
  })
  for (const avatar of [-1, 10, NaN, null, 1.3, '2'])
    assert.equal(readProfile({ name: 'A', avatar }), undefined)
  for (const name of ['', ' \u0000', 'a'.repeat(19), null, 1, {}])
    assert.equal(readProfile({ name, avatar: 0 }), undefined)
  for (const extra of [
    { power: 0 },
    { power: Infinity },
    { power: 1.02 },
    { power: '1' },
    { yaw: 361 },
    { yaw: NaN },
    { tick: -1 },
    { tick: 0.5 },
    { tick: 2 ** 34 },
  ])
    assert(!readShot({ ...putt, ...extra }))
  assert.deepEqual(readShot({ ...putt, score: 1, ball: {} }), putt)
})
test('all online holes come from the same 18 valid game originals', () => {
  for (const id of originalIds) assert.equal(layout(id).hole.id, id)
})
test('online match guards every turn and server score, including final, and is never a local save', () => {
  const room = group()
  begin(room)
  const { id, seed } = room.match!
  const course = layout(room.hole)
  const r = createRound('online', [course.hole], room.members.map(golfer), course, seed)
  assert.equal(play(room, 'secret0', id, 0, putt), undefined)
  room.members.forEach((p) => (p.ready = true))
  assert(!JSON.stringify(table(room, 0)).includes('secret'))
  for (let i = 0; i < 16; i++) {
    const correct = 'secret' + (i % 2)
    assert(!play(room, 'secret' + (1 - (i % 2)), id, i, putt))
    assert(!play(room, correct, id, i + 1, putt))
    assert(!play(room, correct, 'wrong', i, putt))
    assert(play(room, correct, id, i, putt))
    assert(!play(room, correct, id, i, putt))
    const result = room.match!
    installState(r, result)
    assert.equal(r.serial, i + 1)
    assert.equal(r.seats[i % 2].strokes, Math.floor(i / 2) + 1)
    assert.equal(r.stage, i === 15 ? 'final' : 'ready')
    assert(!validateSave(r))
    assert(!destination(r))
  }
  assert(r.seats.every((seat) => seat.max && seat.done))
  assert.equal(r.scores[1][0].strokes, 8)
  assert(!play(room, 'secret1', id, 16, putt))
  r.mode = 'training'
  assert(!validateSave(r, true))
  assert(!destination(r))
})
test('a hole-in-one never rotates back to a finished player', () => {
  const room = group(3)
  begin(room)
  room.match!.seed = 2026
  room.members.forEach((p) => (p.ready = true))
  assert(play(room, 'secret0', room.match!.id, 0, { yaw: 0, power: 0.64, tick: 120 }))
  assert(room.match!.seats[0].done)
  withdraw(room, 1)
  assert.equal(room.match!.turn, 2)
  assert(play(room, 'secret2', room.match!.id, 1, putt))
  assert.equal(room.match!.turn, 2)
})
test('an unresponsive course asset has a deadline, while a healthy load can complete', async () => {
  await assert.rejects(loadWithin(new Promise(() => {}), 10), /timed out/)
  assert.equal(await loadWithin(Promise.resolve('ready'), 50), 'ready')
})
test('software rendering drops queued frames, yields under pressure and clears a lost fence', () => {
  let busy = true,
    lost = false,
    disposed = 0
  const queue = new FrameQueue({
    fenceSync: () => ({}),
    flush: () => {},
    TIMEOUT_EXPIRED: 1,
    isContextLost: () => lost,
    clientWaitSync: (_fence: unknown, flags: number, timeout: number) => {
      assert.equal(flags, 0)
      assert.equal(timeout, 0)
      return busy ? 1 : 0
    },
    deleteSync: () => disposed++,
  } as unknown as WebGL2RenderingContext)
  assert.ok(queue.ready(0))
  queue.submitted(1)
  assert.ok(!queue.ready(17))
  busy = false
  assert.ok(queue.ready(33))
  queue.submitted(33)
  assert.ok(!queue.ready(800))
  assert.ok(queue.ready(924))
  busy = true
  queue.submitted(924)
  assert.ok(!queue.ready(5924))
  assert.ok(queue.ready(6044))
  assert.equal(disposed, 3)
  queue.submitted(6100)
  lost = true
  queue.clear()
  assert.ok(queue.ready(6101))
  assert.equal(disposed, 3)
})
test('a blocked graphics lock allows one draw, and a failed draw is never retried', async (t) => {
  const before = Object.getOwnPropertyDescriptor(navigator, 'locks')
  t.after(() => {
    if (before) Object.defineProperty(navigator, 'locks', before)
    else Reflect.deleteProperty(navigator, 'locks')
  })
  let blocked = true
  let calls = 0
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: {
      async request(_name: string, options: LockOptions, run: () => Promise<void>) {
        assert.ok(options.signal)
        if (blocked) throw new Error('Locks unavailable')
        await run()
      },
    },
  })
  await isolatedFrame(async () => {
    calls++
  })
  assert.equal(calls, 1)
  blocked = false
  await assert.rejects(
    isolatedFrame(async () => {
      calls++
      throw new Error('Lost graphics')
    }),
    /Lost graphics/,
  )
  assert.equal(calls, 2)
})
test('leaving a finished scorecard keeps the winner and never reinstates a forfeit', () => {
  const room = group(3)
  begin(room)
  room.match!.seed = 2026
  room.members.forEach((p) => (p.ready = true))
  withdraw(room, 2)
  for (const [serial, index] of [0, 1].entries())
    assert(play(room, 'secret' + index, room.match!.id, serial, { yaw: 0, power: 0.64, tick: 120 }))
  assert.equal(room.match!.stage, 'final')
  const score = structuredClone(room.match)
  withdraw(room, 0)
  const remaining = table(room, 1)
  assert.deepEqual(remaining.match, score)
  assert(!remaining.players[0].connected)
  assert(!remaining.players[0].left)
  assert(remaining.players[2].left)
})
