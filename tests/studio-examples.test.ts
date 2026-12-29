import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Navigation } from '../src/ai/navigation'
import { plan } from '../src/ai/planner'
import { atCapacity } from '../tools/capacity'
import { MAX_PARTS, readCourse } from '../src/course/format'
import { compile } from '../src/course/geometry'
import { completesCourse } from '../src/editor/draft'
import { nextLie, simulate, startBall, type Shot } from '../src/simulation/physics'
import { shotSeed } from '../src/simulation/world'

const load = (name: string) => {
  const file = readCourse(
    readFileSync(new URL('../docs/examples/' + name + '.ngputt.json', import.meta.url), 'utf8'),
  )
  assert.equal(file.holes.length, 1)
  return compile(file.holes[0])
}

test('The four Swedish Studio downloads play to completion and verify like fresh local imports', () => {
  const seed = 2026
  for (const name of ['putten', 'lyktorna', 'returen', 'faraos-vik']) {
    const c = load(name)
    const nav = new Navigation(c)
    const shots: Shot[] = []
    let ball = startBall(c)
    for (let n = 0; n < 8; n++) {
      const wind = shotSeed(seed, 0, n)
      const { shot } = plan(nav, { seed: wind, ball, level: 'Master', earliest: 139, person: 0 })
      shots.push(shot)
      const s = simulate(c, ball, shot, wind)
      if (s.outcome === 'sunk') break
      if (s.outcome === 'water') n++
      else {
        assert.equal(s.outcome, 'stopped')
        ball = nextLie(s)
      }
    }
    assert.ok(completesCourse(c, seed, shots), c.hole.name)
  }
})

test('The introductory Studio putt is repeatable with the fine power steps on the slider', () => {
  const c = load('putten')
  for (let i = 0; i < 30; i++) {
    const seed = 1729 + 104729 * i
    assert.ok(
      completesCourse(c, seed, [{ yaw: 0, power: 0.467, tick: i * 53 }]),
      'intro putt, seed ' + seed,
    )
  }
})

test('The two verified shots through the pyramid and cave have the same path at the part limit', () => {
  const full = compile(readCourse(atCapacity()).holes[0])
  assert.equal(full.hole.parts.length, MAX_PARTS)
  const base = load('faraos-vik')
  const seed = 3603552238
  const shots: Shot[] = [
    { yaw: 7.072141809743016, power: 0.9357937558487347, tick: 139 },
    { yaw: 135.52253435654916, power: 0.24647165412618158, tick: 139 },
  ]
  function record(c: typeof base) {
    let ball = startBall(c)
    return shots.map((shot, n) => {
      const positions: number[][] = []
      const outcome = simulate(c, ball, shot, shotSeed(seed, 0, n), (s) => {
        const { x, y, z, q } = s.ball
        positions.push([x, y, z, ...q])
      })
      ball = nextLie(outcome)
      assert.equal(outcome.outcome, n === 0 ? 'stopped' : 'sunk')
      return { positions, events: outcome.events }
    })
  }
  assert.deepEqual(record(full), record(base))
})
