import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LEFT, RIGHT, part, type Weather } from '../src/course/model'
import { type Course } from '../src/course/geometry'
import { type Visit, displace } from '../src/render/particles/contact'
import { bankCapacity, shed } from '../src/render/particles/bank'
import { Flight, type Motion } from '../src/replay/flight'
import { Recorder } from '../src/replay/timeline'
import { commit, createRound } from '../src/rules/match'
import { participant } from '../src/rules/setup'
import { step } from '../src/simulation/physics'
import { HZ } from '../src/simulation/world'
import { lane } from './helpers'

const rink = () => lane({ walls: LEFT | RIGHT })
function record(c = rink(), yaw = 53) {
  c.hole.conditions.weather = 'snow'
  const r = createRound('quick', [c.hole], [participant(0, 'Test')], c, 6826)
  const sim = commit(r, c, { yaw, tick: 1433, power: 0.74 })!
  const tape = new Recorder(c, r, sim, 1)
  const flight = new Flight()
  flight.write(0, sim.ball)
  let live: Parameters<Visit>[] | undefined
  while (sim.outcome === 'moving') {
    step(c, sim)
    tape.append(sim)
    flight.write(sim.age, sim.ball)
    if (!live && sim.tick === sim.lastBank + 11) {
      live = []
      displace(c, flight.live(true, false, 0.5, sim), (...p) => live!.push(p))
    }
  }
  const clip = tape.finish(sim)
  const hit = clip.events.find((e) => e.kind === 'bank')
  assert(hit && live)
  const cursor = hit.tick - clip.shot.tick + 10.5
  return { c, hit, live, clip, motion: { track: clip, cursor, contacts: clip } }
}
function bits(c: Course, motion: Motion, style: Weather = 'snow') {
  const values: Parameters<Visit>[] = []
  shed(c, motion, style, (...p) => values.push(p))
  assert(values.length <= bankCapacity)
  return values
}

test('Rail snow shakes off only at the actual bank and matches the live shot after replay seeks', () => {
  for (const yaw of [-53, 53]) {
    const { c, motion, hit, live } = record(rink(), yaw)
    const b = bits(c, motion)
    assert(b.length >= 8)
    assert(
      b.every(
        ([kind, x, y, z]) =>
          kind === 'snow' &&
          Math.sign(x) === Math.sign(yaw) &&
          Math.abs(x - hit.x) < 0.17 &&
          Math.abs(z - hit.z) < 0.2 &&
          y > 0.14,
      ),
    )
    // The rolling ball also sheds powder at the base of this flat lane.
    // The higher rail burst and the complete contact batch both rewind.
    assert.deepEqual(
      b,
      live.filter(([, , y]) => y > 0.14),
    )
    const replay: Parameters<Visit>[] = []
    displace(c, motion, (...p) => replay.push(p))
    assert.deepEqual(replay, live)
    for (const skip of [-11, -10.5, 37, 39, -13, 0]) {
      assert.deepEqual(bits(c, { ...motion, cursor: motion.cursor + skip }), skip === 0 ? b : [])
    }
    assert.deepEqual(bits(c, { track: motion.track, cursor: motion.cursor }), [])
  }
})
test('Covered rails, openings, higher decks and unrelated impacts never shed deposits', () => {
  const { c, motion, clip, hit } = record()
  for (const w of ['mist', 'clear', 'petals', 'spray'] as const)
    assert.deepEqual(bits(c, motion, w), [])
  const lower = lane({ walls: LEFT | RIGHT }, [
    { ...part('bridge', 'roof', 0, 1, 1.3), width: 5, length: 6 },
  ])
  for (const other of [lower, lane({ walls: LEFT }), lane({ walls: LEFT | RIGHT, y: 1.1 })])
    assert.deepEqual(bits(other, motion), [])
  for (const change of [
    { material: 'rubber' as const },
    { energy: 0.8 },
    { kind: 'land' as const },
    { z: 2 },
  ]) {
    const events = [clip.events[0], { ...hit, ...change }]
    assert.deepEqual(bits(c, { ...motion, contacts: { seed: clip.seed, events } }), [])
  }
})
test('A wet bank throws beads. Exposed dust lifts grains and drifts with the gust. Bursts have a fixed budget', () => {
  const { c, motion, clip, hit } = record()
  const wet = bits(c, motion, 'rain')
  assert(wet.length > 0 && wet.every((v) => v[0] === 'bead'))
  const dry = bits(c, motion, 'dust')
  assert(dry.some((v) => v[0] === 'cloud') && dry.some((v) => v[0] === 'sand'))
  Object.assign(c.hole.conditions, { bearing: 90, wind: 6, gust: 0 })
  const blown = bits(c, motion, 'dust')
  assert.equal(blown.length, dry.length)
  const direction = blown.map((v, i) => v[1] - dry[i][1])
  assert(direction.every((v) => v > 0))
  assert(Math.max(...direction) > 0.015)
  const events = [
    clip.events[0],
    // The last three high-energy bursts have had time to release every grain.
    ...Array.from({ length: 7 }, (_, i) => ({ ...hit, energy: 7.5, tick: hit.tick - 18 + i * 3 })),
    { ...hit, tick: hit.tick + 11 },
  ]
  assert.equal(bits(c, { ...motion, contacts: { seed: clip.seed, events } }).length, bankCapacity)
  assert.deepEqual(bits(c, { ...motion, cursor: motion.cursor + HZ }), [])
})
