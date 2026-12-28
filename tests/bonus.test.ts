import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Navigation } from '../src/ai/navigation'
import { plan } from '../src/ai/planner'
import { animalPose } from '../src/course/fauna'
import { swimLevel } from '../src/course/pond'
import { compile } from '../src/course/geometry'
import { completesCourse } from '../src/editor/draft'
import { startBall, simulate } from '../src/simulation/physics'
import { shotSeed } from '../src/simulation/world'
import { template } from '../src/editor/templates'
import { envelope, places } from '../src/course/model'
import { readCourse, writeCourse } from '../src/course/format'
import { auroraExport } from '../tools/aurora'
import { showcase } from '../tools/showcase'

test('A Studio export adds a playable example without code or a render', () => {
  const dir = mkdtempSync(join(tmpdir(), 'putt-examples-'))
  try {
    assert.deepEqual(showcase(dir), [])
    const hole = template('På sanden', 'line')
    const text = writeCourse(envelope([hole]))
    writeFileSync(join(dir, 'pa-sanden.ngputt.json'), text)
    const [item] = showcase(dir)
    assert.equal(item.source, text)
    assert.deepEqual(item.info, {
      slug: 'pa-sanden',
      name: hole.name,
      par: hole.par,
      place: hole.conditions.place,
      count: hole.parts.length,
    })
    for (const [file, invalid] of [
      ['krabi', text],
      ['temple', text],
      ['world-tour', text],
      ['kust-till-kust', text],
      ['build', text],
      ['learn', text],
      ['examples', text],
      ['round', text],
      ['a.b', text],
      ['two words', text],
      ['playlist', writeCourse(envelope([hole, hole]))],
      [
        'broken',
        JSON.stringify(envelope([{ ...hole, parts: hole.parts.filter((p) => p.kind !== 'cup') }])),
      ],
      ['unknown', JSON.stringify({ ...envelope([hole]), version: 0 })],
      ['invalid', '{}'],
    ]) {
      const bad = join(dir, file + '.ngputt.json')
      writeFileSync(bad, invalid)
      assert.throws(() => showcase(dir), file)
      rmSync(bad)
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('All included examples use the original bytes and independent public addresses', () => {
  const extras = showcase()
  for (const slug of [
    'faraos-vik',
    'lyktorna',
    'lotusdammen',
    'norrskensbukten',
    'pendelbron',
    'putten',
    'returen',
  ]) {
    const item = extras.find((row) => row.info.slug === slug)
    assert.ok(item)
    assert.equal(item.source, readFileSync('docs/examples/' + slug + '.ngputt.json', 'utf8'))
    assert.equal(item.hole.name, item.info.name)
  }
  assert.equal(new Set(extras.map(({ info }) => info.slug)).size, extras.length)
})

test('The sculpted garden accepts a two-putt approach and a faster break. Missing right finds water.', () => {
  const { hole } = showcase().find(({ info }) => info.slug === 'lotusdammen')!
  const c = compile(hole)
  const green = hole.parts.find((p) => p.kind === 'contour')!
  assert.equal(green.mounds?.length, 4)
  assert.equal(c.walls.length, green.outline?.length)
  assert.equal(c.coatings.size, 3)
  const koi = hole.parts.filter((p) => p.decor === 'koi')
  assert.equal(koi.length, 2)
  assert.equal(hole.parts.filter((p) => p.decor === 'butterfly').length, 2)
  assert.equal(c.movers.length, 0)
  for (const p of koi) {
    assert(p.route?.loop && p.speed && p.height)
    for (let i = 0; i < 720; i++) {
      const centre = animalPose(p, i / (2 * p.speed)).at
      const spot = swimLevel(c, centre, p.height)
      assert(spot && spot.visibility === 1)
      assert(Math.abs(spot.level - centre.y) < 0.001)
    }
  }
  for (const owner of c.coatings.values()) assert.equal(owner.id, green.id)
  const shot = (yaw: number, power: number) => ({ yaw, power, tick: 360 })
  assert.ok(completesCourse(c, 2026, [shot(4, 0.55)]))
  assert.ok(completesCourse(c, 2026, [shot(6, 0.49), shot(13.2, 0.2)]))
  const run = (yaw: number) => simulate(c, startBall(c), shot(yaw, 0.55), shotSeed(2026, 0, 0))
  assert.equal(run(15).outcome, 'water')
  assert.equal(run(-18).ball.surface, 'sand')
})

test('The bridge rewards timing. Identical launches a moment later can hit each independent clockwork drive', () => {
  const { hole } = showcase().find(({ info }) => info.slug === 'pendelbron')!
  const c = compile(hole),
    ball = startBall(c)
  const seed = shotSeed(2026, 0, 0)
  const command = (tick: number) => ({ yaw: -0.6, power: 0.56, tick })
  assert.deepEqual(
    c.movers.map((p) => p.kind),
    ['pendulum', 'shutters', 'orbit'],
  )
  assert.ok(completesCourse(c, 2026, [command(120)]))
  for (const [tick, kind] of [
    [60, 'rubber'],
    [150, 'brass'],
    [300, 'wood'],
  ] as const) {
    const stroke = simulate(c, ball, command(tick), seed)
    assert.equal(stroke.events.find((e) => e.kind === 'bank')?.material, kind)
    assert.notEqual(stroke.outcome, 'sunk')
  }
  const nav = new Navigation(c)
  for (let earliest = 0; earliest < 480; earliest += 60) {
    const { shot } = plan(nav, { seed, ball, level: 'Master', earliest, person: 1 })
    assert(shot.tick >= earliest)
    assert(completesCourse(c, 2026, [shot]))
  }
})

test('The authoring example reproduces the exact file and preserves both decks across all sites', () => {
  const file = readFileSync('docs/examples/norrskensbukten.ngputt.json', 'utf8')
  assert.equal(auroraExport(), file)
  const { holes } = readCourse(auroraExport(places))
  const original = readCourse(file).holes[0]
  assert.deepEqual(
    holes.map((h) => h.conditions.place),
    places,
  )
  assert.equal(new Set(holes.map((h) => h.id)).size, places.length)
  for (const h of holes) {
    assert.deepEqual(h.parts, original.parts)
    assert(completesCourse(compile(h), 2026, [{ yaw: -0.8, power: 0.59, tick: 120 }]))
  }
  assert.throws(() => auroraExport(['unknown']))
  assert.throws(() => auroraExport(['highlands', 'highlands']))
})

test('The aurora cove has a one-stroke bridge and a sheltered route through the actual cave', () => {
  const { hole } = showcase().find(({ info }) => info.slug === 'norrskensbukten')!
  const c = compile(hole)
  assert.equal(hole.conditions.sky?.mode, 'polar')
  assert.equal(c.movers.length, 1)
  assert.equal(c.movers[0].route?.pins.length, 3)
  const shot = (yaw: number, power: number, tick = 120) => ({ yaw, power, tick })
  const wind = shotSeed(2026, 0, 0)
  assert.ok(completesCourse(c, 2026, [shot(-0.8, 0.59)]))
  const later = simulate(c, startBall(c), shot(-0.8, 0.59, 180), wind)
  assert.notEqual(later.outcome, 'sunk')
  assert.ok(later.events.some((e) => e.kind === 'bank'))
  const approach = shot(-36.5, 0.82)
  let sheltered = false
  const path = simulate(c, startBall(c), approach, wind, ({ ball }) => {
    if (ball.x < -3.4 && Math.abs(ball.z + 7.9) < 0.09 && ball.shelter === 1) sheltered = true
  })
  assert.equal(sheltered, true)
  assert.equal(path.outcome, 'stopped')
  assert.equal(path.events.filter((e) => e.kind === 'bank').length, 3)
  assert.ok(completesCourse(c, 2026, [approach, shot(6, 0.07)]))
})
