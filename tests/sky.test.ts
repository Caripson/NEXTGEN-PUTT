import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEG, defaults, envelope, places, skies, panoramas } from '../src/course/model'
import { readCourse, writeCourse } from '../src/course/format'
import { daylightRig, skyFor } from '../src/course/sky'
import { compile } from '../src/course/geometry'
import { startBall, simulate } from '../src/simulation/physics'
import { daylightAt, shotSeed, windAt } from '../src/simulation/world'
import { Draft } from '../src/editor/draft'
import { template } from '../src/editor/templates'
import { SkyStudio, dial, lightingChoices, azimuth } from '../src/editor/sky'

test('The sky dial and rendered horizontal bearing agree in every orientation. Local skies keep original framing', () => {
  assert.equal(dial(0, -1), 0)
  assert.equal(dial(1, 0), 90)
  assert.equal(dial(-1, 0), -90)
  assert.equal(dial(0, 1), 180)
  assert.equal(dial(0.01, 0.02), undefined)
  const c = defaults()
  for (const aspect of [0.39, 0.73, 1, 1.98]) {
    const slope = aspect * 0.69
    const site = daylightRig(c, 0.465, aspect, 0.73)
    const expected = 0.465 * Math.min(1, Math.max(0.28, slope))
    assert.ok(Math.abs(site.x / -site.z - expected) < 1e-8)
    for (const heading of [-180, -145, -18, 0, 9, 175, 180]) {
      const sky = azimuth(c, heading)!
      const a = daylightRig({ ...c, sky }, 0.465, aspect, 0.73)
      assert.ok(Math.abs(a.x - Math.sin(heading * DEG)) < 1e-9)
      assert.ok(Math.abs(a.z + Math.cos(heading * DEG)) < 1e-9)
      assert.ok(Math.abs(a.yaw - heading) < 1e-8)
      assert.equal(azimuth({ ...c, sky }, undefined), undefined)
    }
  }
})

test('A complete set of sky, lantern and wind edits is temporary until it is applied as one edit', () => {
  const d = new Draft(template('Full moon', 'line'))
  const original = structuredClone(d.hole)
  const lab = new SkyStudio(d.hole.conditions, 312, false, true)
  assert.equal(lab.running, false)
  lab.choose('moon', 3)
  lab.begin()
  for (let n = 0; n < 200; n++) lab.set({ sky: azimuth(lab.edited, n - 159) })
  lab.release(true)
  assert.equal(lab.edited.sky?.azimuth, 10)
  lab.begin()
  for (let n = 0; n <= 100; n++) lab.set({ daylight: n / 100, lights: 0.4 })
  lab.release()
  lab.undo()
  assert.equal(lab.edited.daylight, 0.081)
  lab.redo()
  assert.equal(lab.edited.daylight, 1)
  lab.set({ wind: 3, bearing: 57, weather: 'snow', cycle: true })
  lab.seek(17.23)
  const time = lab.sample.tick
  assert.deepEqual(lab.sample.wind, windAt(lab.edited, shotSeed(lab.seed, 0, 0), time))
  assert.equal(lab.sample.daylight, daylightAt(lab.edited, time / 120))
  lab.compare = true
  assert.deepEqual(lab.sample.ambience, original.conditions)
  lab.compare = false
  lab.play()
  lab.rate = 12
  for (let i = 0; i < 790; i++) lab.advance(1 / 60)
  assert.equal(lab.sample.seconds, 132)
  assert.equal(lab.running, false)
  assert.deepEqual(d.hole, original)
  d.conditions(lab.edited)
  const restored = readCourse(writeCourse(envelope([d.hole]))).holes[0]
  assert.deepEqual(restored.conditions, lab.edited)
  d.undo()
  assert.deepEqual(d.hole.conditions, original.conditions)
  assert.equal(d.canUndo, false)
  lab.reset()
  assert.equal(lab.changed, false)
  lab.undo()
  assert.equal(lab.edited.wind, 3)
})

test('Every preset has a stable clock, bounded import and no physical effect', () => {
  const hole = template('Night round', 'line')
  const shot = { yaw: 3.96, power: 0.473, tick: 237 }
  const test = (h: typeof hole) => {
    const c = compile(h)
    return simulate(c, startBall(c), shot, 1986)
  }
  const reference = test(hole)
  for (const place of places) {
    for (const choice of lightingChoices) {
      const studio = new SkyStudio({ ...hole.conditions, place }, 17, false)
      studio.choose(choice, 175)
      const { conditions } = readCourse(writeCourse(envelope([{ ...hole, conditions: studio.edited }])))
        .holes[0]
      const a = daylightRig(conditions, 0.5, 1.3, conditions.daylight)
      assert.equal(a.yaw, -178)
      if (choice === 'day' || choice === 'gold') assert.equal(a.moons, 0)
      else assert.equal(a.moons, 1)
      const sample = test({ ...hole, conditions })
      assert.deepEqual(sample.ball, reference.ball)
      assert.deepEqual(sample.events, reference.events)
    }
  }
  for (const sky of [
    null,
    {},
    { mode: 'moon', azimuth: 190 },
    { mode: 'local', phase: -0.0001 },
    { mode: 'moon', phase: 1.04 },
    { mode: 'polar', url: 'file:asset' },
    { mode: 'starry' },
    { mode: 'local', panorama: 'https://example.com/image.hdr' },
    { mode: 'moon', panorama: 'script' },
    ['local'],
  ]) {
    const file = { ...hole, conditions: { ...hole.conditions, sky } }
    assert.throws(() =>
      readCourse(JSON.stringify({ format: 'ngputt', version: 1, name: hole.name, holes: [file] })),
    )
  }
  for (const mode of skies)
    for (const phase of [0, 0.5, 1]) {
      const rig = daylightRig({ ...hole.conditions, sky: { mode, phase } }, 0.36, 1.3, 0.07)
      assert.equal(rig.illumination, phase === 0.5 ? 1 : 0)
    }
})

test('An HDRI selection survives lighting presets, compass, export, compare, and undo', () => {
  const h = template('Cloud garden', 'line')
  const studio = new SkyStudio(h.conditions, 817, false)
  const before = studio.visible
  for (const key of panoramas) {
    studio.panorama(key)
    studio.choose('day', 37)
    studio.set({ sky: azimuth(studio.edited, undefined) })
    expectSky(key)
    for (const place of places) {
      assert.equal(skyFor(place, studio.visible.sky?.panorama), key)
      const rig = daylightRig({ ...studio.visible, place }, 0.1, 0.5, 1)
      assert.ok(rig.y > 0)
    }
    studio.panorama()
    assert.equal(studio.visible.sky, undefined)
    studio.undo()
    expectSky(key)
    studio.compare = true
    assert.deepEqual(studio.visible, before)
    studio.compare = false
  }
  function expectSky(value: string) {
    const conditions = readCourse(writeCourse(envelope([{ ...h, conditions: studio.visible }])))
      .holes[0].conditions
    assert.equal(conditions.sky?.panorama, value)
  }
})
