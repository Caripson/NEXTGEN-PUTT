import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lane, original } from './helpers'
import { compile, R, WATER, type Course } from '../src/course/geometry'
import { part, type Place, type Part } from '../src/course/model'
import { dryGround, oasis, copacabana } from '../src/course/shore'
import { Flight } from '../src/replay/flight'
import { immerse, rippleTime, landfall, localEvents } from '../src/replay/immersion'
import { Recorder } from '../src/replay/timeline'
import { commit, createRound, settle } from '../src/rules/match'
import { participant } from '../src/rules/setup'
import { simulate, startBall, step } from '../src/simulation/physics'
import { designBounds } from '../src/course/objects'

function shore(place: Place, parts: Part[] = []) {
  const c = lane({ walls: 0 }, parts)
  c.hole.conditions.place = place
  return c
}

function launch(c: Course, power = 0.52, yaw = 90) {
  const f = new Flight(),
    b = startBall(c)
  f.write(0, b)
  const s = simulate(c, b, { tick: 0, power, yaw }, 7, (s) => {
    f.write(s.age, s.ball)
    f.impact ??= landfall(c, s)
  })
  return { s, f }
}

test('Sand below a lane stops a lost ball at the beach, with a dry event and a shallow dent', () => {
  for (const place of ['wadi', 'tylosand', 'vik'] as const) {
    const c = shore(place)
    const { s, f } = launch(c, 0.41)
    const events = localEvents(s, f.impact)
    const event = events.at(-1)!
    assert.equal(s.outcome, 'water', place)
    assert.equal(event.kind, 'out', place)
    assert.equal(event.material, 'sand', place)
    assert(!events.some((e) => e.kind === 'splash'))
    const entry = immerse(c, f, -(f.length - f.impact!.frame) / 120),
      settled = immerse(c, f, 0.67)
    assert(entry.dry && settled.visible && settled.dry)
    assert(Math.abs(entry.centre.y - event.y) < 0.00001)
    assert(settled.centre.y > entry.origin.y && settled.centre.y < entry.origin.y + R)
    assert(settled.centre.x - entry.centre.x < 0.08)
    assert(!immerse(c, f, rippleTime).active)
    assert.deepEqual(immerse(c, f, 0.67), settled)
  }
})
test('Studio sand is playable, a drawn pool still splashes in the desert, and an island takes a dry hit', () => {
  const patch = { ...part('sand', 'trap', 0, -2), length: 5, width: 3 }
  const run = launch(shore('wadi', [patch]), 0.185, 0)
  assert.equal(run.s.outcome, 'stopped')
  assert.equal(run.s.ball.surface, 'sand')
  assert(!run.s.events.some((e) => e.kind === 'out' || e.kind === 'splash'))
  const c = shore('wadi', [{ ...patch, kind: 'water' }])
  const wet = launch(c, 0.41, 0)
  assert.equal(wet.s.events.at(-1)!.kind, 'splash')
  assert(!immerse(c, wet.f, 0.2).dry)
  const beach = shore('krabi', [
    { ...part('island', 'strand', 4, 0, -0.4), mount: 'sand', width: 7, length: 8 },
  ])
  const dry = launch(beach, 0.52)
  assert.equal(localEvents(dry.s, dry.f.impact).at(-1)!.kind, 'out')
  assert(immerse(beach, dry.f, 0.4).dry)
  const sea = shore('krabi')
  const fall = launch(sea, 0.52)
  assert.equal(fall.s.events.at(-1)!.kind, 'splash')
  assert(immerse(sea, fall.f, 0.4).centre.y < WATER)
})
test('Giza oasis, Icelandic crossing and Copacabana resolve both sea and dry sand at their own coordinates', () => {
  const g = shore('giza')
  const { minX, maxX, minZ, maxZ } = designBounds(g, true)
  const { at } = oasis((minX + maxX) / 2, (minZ + maxZ) / 2, (maxX - minX) / 2, (maxZ - minZ) / 2)
  for (let i = 0; i < 32; i++) {
    const p = at(i / 5, 1.8),
      wet = at(i / 5, -0.74)
    assert(Math.abs(dryGround(g, p.x, p.z)!.y - p.y) < 0.000001)
    assert(!dryGround(g, wet.x, wet.z))
  }
  const rio = shore('rio')
  for (const s of [-1, 1]) {
    const b = copacabana(
      s > 0 ? maxX + 11 : minX - 11,
      (minZ + maxZ) / 2,
      s,
      maxZ - minZ + 12,
      0.44,
      0.57,
    )
    assert(Math.abs(dryGround(rio, b.x, b.z)!.y - b.y) < 0.0001)
    assert(!dryGround(rio, 0, b.z))
  }
  const vik = compile(original('vik'))
  const channel = (vik.bounds.minZ + vik.bounds.maxZ) / 2
  assert(!dryGround(vik, 0, channel))
})

test('The editor can add a sandy palm bank to a replay without changing the raw shot, turn or penalty', () => {
  const palm = {
    ...part('decor', 'palm', 4, 0, -0.31),
    decor: 'palm' as const,
    mount: 'sand' as const,
    width: 7,
  }
  const water = shore('krabi')
  const beach = shore('krabi', [palm])
  const take = (c: Course) => {
    const r = createRound('quick', [c.hole], [participant(0, 'Test')], c, 1358)
    const s = commit(r, c, { yaw: 90, power: 0.54, tick: r.tick })!
    const recorder = new Recorder(c, r, s, 1),
      flight = new Flight()
    flight.write(0, s.ball)
    while (s.outcome === 'moving') {
      step(c, s)
      recorder.append(s)
      flight.write(s.age, s.ball)
      flight.impact ??= landfall(c, s)
    }
    const clip = structuredClone(recorder.finish(s))
    assert(settle(r, s, r.serial))
    assert.equal(r.seats[0].strokes, 2)
    assert(!settle(r, s, r.serial))
    return { s, r, clip, flight }
  }
  const wet = take(water),
    dry = take(beach)
  assert.deepEqual(wet.s, dry.s)
  // Even a disconnected platform close to water level can lower the
  // conservative bounds. Keep a dry terminal cue in this case too.
  assert.equal(
    landfall({ ...beach, bounds: { ...beach.bounds, minY: -0.96 } }, dry.s)?.event.kind,
    'out',
  )
  assert.deepEqual(wet.r.seats, dry.r.seats)
  assert.equal(wet.r.seconds, dry.r.seconds)
  assert(!wet.clip.impact)
  assert.equal(wet.clip.events.at(-1)?.kind, 'splash')
  const { flight, clip } = dry
  assert(clip.impact && clip.impact.frame < clip.length)
  assert.deepEqual(clip.impact, flight.impact)
  assert.equal(clip.events.filter((e) => e.kind === 'out').length, 1)
  assert.equal(clip.events.at(-1)!.material, 'sand')
  assert(!clip.events.some((e) => e.kind === 'splash'))
  for (const t of [0, 0.45, -0.04, 0.8])
    assert.deepEqual(immerse(beach, clip, t), immerse(beach, flight, t))
  flight.write(0, startBall(beach))
  assert(!flight.impact)
})
