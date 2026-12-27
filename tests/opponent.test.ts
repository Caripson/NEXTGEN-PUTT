import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Opponent } from '../src/ai/opponent'
import type { Job, Reply } from '../src/ai/worker'
import { compile } from '../src/course/geometry'
import { commit, createRound, seedFor } from '../src/rules/match'
import { participant } from '../src/rules/setup'
import { step } from '../src/simulation/physics'
import { original } from './helpers'

test('A stalled worker gets one legal fallback at the planned phase. Late replies cannot play a second stroke.', (t) => {
  // Exercise the real front-end scheduling code with a controlled worker and clock.
  // Gameplay, commands, seed selection and physical contact use the normal modules.
  const calls: Job[] = []
  const pending = new Map<number, () => void>()
  let limit = 0,
    timer = 0,
    terminations = 0
  class WorkerStub {
    static instance: WorkerStub
    onmessage!: (message: { data: Reply }) => void
    constructor() {
      WorkerStub.instance = this
    }
    postMessage(job: Job) {
      calls.push(structuredClone(job))
    }
    terminate() {
      terminations++
    }
  }
  const clock = {
    setTimeout(run: () => void, ms: number) {
      limit = ms
      pending.set(++timer, run)
      return timer
    },
    clearTimeout(id: number) {
      pending.delete(id)
    },
  }
  for (const [key, value] of Object.entries({ window: clock, Worker: WorkerStub })) {
    const prev = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => {
      if (prev) Object.defineProperty(globalThis, key, prev)
      else Reflect.deleteProperty(globalThis, key)
    })
  }
  const c = compile(original('kinderdijk'))
  const r = createRound(
    'local',
    [c.hole],
    [participant(0, 'Test', true), participant(1, 'Test')],
    c,
    104729,
  )
  const ai = new Opponent()
  const previews: number[] = []
  const start = () => ai.start(r, c, (angle) => previews.push(angle))
  start()
  start()
  assert.equal(calls.length, 1)
  const stale = WorkerStub.instance.onmessage
  const lateTimer = pending.get(timer)!
  ai.cancel()
  r.tick = 53
  start()
  const job = calls[1]
  assert.equal(job.request.seed, seedFor(r))
  assert.ok(job.request.earliest > ai.waitingTick && ai.waitingTick > r.tick)
  r.tick = ai.waitingTick
  const snapshot = structuredClone(r)
  lateTimer()
  stale({ data: { token: calls[0].token } })
  WorkerStub.instance.onmessage({ data: { token: calls[0].token } })
  assert.equal(terminations, 0)
  assert.equal(previews.length, 0)
  assert.equal(ai.planning, true)
  assert.ok(limit > 0 && limit <= 3000)
  assert.equal(pending.size, 1)
  pending.get(timer)!()
  assert.equal(ai.planning, false)
  assert.equal(terminations, 1)
  assert.equal(pending.size, 0)
  assert.deepEqual(r, snapshot)
  assert.equal(ai.release(job.request.earliest - 1), undefined)
  r.tick = job.request.earliest
  const cmd = ai.release(r.tick)
  assert.ok(cmd)
  assert.equal(cmd.tick, r.tick)
  assert.deepEqual(previews, [cmd.yaw])
  const s = commit(r, c, cmd)
  assert.ok(s)
  assert.equal(s.seed, job.request.seed)
  while (s.outcome === 'moving') step(c, s)
  assert.notEqual(s.outcome, 'fault')
  WorkerStub.instance.onmessage({ data: { token: job.token } })
  assert.equal(previews.length, 1)
  assert.equal(ai.release(r.tick + 999), undefined)
  assert.equal(r.serial, 1)
  ai.dispose()
})
