import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lane } from './helpers'
import { R, DECK, floorAt, movingWalls, phaseAt } from '../src/course/geometry'
import { envelope, part, passageTools, scenery, kinds } from '../src/course/model'
import { readCourse, writeCourse } from '../src/course/format'
import { validate } from '../src/course/validate'
import { objects } from '../src/course/objects'
import { slideVelocity } from '../src/course/obstacles'
import { en } from '../src/lang/en'
import { sv } from '../src/lang/sv'
import { tips as englishTips } from '../src/lang/parts-en'
import { tips as swedishTips } from '../src/lang/parts-sv'
import { launch, simulate, startBall, step } from '../src/simulation/physics'

for (const kind of passageTools)
  test(kind + ' has a clear opening, solid sides and a ceiling with headroom', () => {
    const p = part(kind, 'gate', 0, -2.5)
    const c = lane({}, [p])
    const s = simulate(c, startBall(c), { yaw: 0, power: 0.48, tick: 0 })
    assert.equal(s.outcome, 'stopped')
    assert.ok(s.ball.z < -4.5)
    assert.equal(s.events.filter((e) => e.kind === 'bank').length, 0)
    assert.equal(floorAt(c, 0, -2.5)?.owner.id, 'mat')
    const roof = c.faces.find((f) => f.roof)!
    assert.ok(Math.abs(roof.a.y - p.height! - DECK) < 1e-6)
    const b = startBall(c)
    b.x = p.width! / 2 + c.walls.find((w) => w.owner.id === 'gate')!.radius
    const side = simulate(c, b, { yaw: 0, power: 0.48, tick: 0 })
    assert.equal(side.events[1]?.kind, 'bank')
    assert.ok(side.events[1]?.z > -2)
    const flight = launch(c, startBall(c), { yaw: 0, power: 0.1, tick: 0 }, 1)
    Object.assign(flight.ball, { ground: false, vy: 1, z: p.z, y: p.height! - R - 0.002 })
    step(c, flight)
    assert.ok(flight.ball.vy < 0)
    assert.equal(flight.events[1]?.kind, 'bank')
    assert.ok(validate(lane({}, [{ ...p, width: 0.11 }]).hole).some((i) => i.fatal && i.id === 'gate'))
  })

test('All scenery is translated, has a useful default size and survives a file round trip without blocking a shot', () => {
  const c = lane(
    {},
    scenery.map((decor, i) => ({
      ...part('decor', 'object' + i, 0, -2),
      height: objects[decor].height,
      decor,
    })),
  )
  assert.deepEqual(readCourse(writeCourse(envelope([c.hole]))).holes[0], c.hole)
  assert.deepEqual(
    c.walls.map((w) => w.owner.id),
    lane().walls.map((w) => w.owner.id),
  )
  const shot = { yaw: 0, power: 0.42, tick: 12 }
  assert.deepEqual(simulate(c, startBall(c), shot).ball, simulate(lane(), startBall(c), shot).ball)
  for (const t of [en, sv]) {
    assert.deepEqual(Object.keys(t.partNames).sort(), [...kinds].sort())
    assert.deepEqual(Object.keys(t.decors).sort(), [...scenery].sort())
  }
})

test('Bumper and wedge reject fast shots. A marker inside a solid wedge fails validation', () => {
  for (const kind of ['bumper', 'wedge'] as const) {
    const c = lane({}, [part(kind, 'obstacle', 0, -2)])
    const s = simulate(c, startBall(c), { yaw: 0, power: 1, tick: 20 })
    assert.equal(s.events[1].kind, 'bank')
    assert.ok(s.events[1].z > -2)
  }
  assert.ok(validate(lane({}, [part('wedge', 'w')]).hole).some((i) => i.key === 'blocked'))
})
test('A sliding guard uses its actual timing and sideways velocity. A turnstile has two perpendicular arms', () => {
  const p = { ...part('slider', 'moving', 0, -2), speed: 90 }
  const w = movingWalls(p, 1, R)[0]
  assert.ok(Math.abs((w.a.x + w.b.x) * 0.5 - p.width! / 2) < 1e-8)
  assert.ok(slideVelocity(p, phaseAt(p, 0)) > 1)
  assert.ok(Math.abs(slideVelocity(p, phaseAt(p, 1))) < 1e-8)
  const c = lane({}, [p])
  const hits = Array.from({ length: 24 }, (_, i) =>
    simulate(c, startBall(c), { yaw: 0, power: 0.45, tick: i * 10 }).events.some(
      (e) => e.kind === 'bank',
    ),
  )
  assert.ok(hits.includes(false) && hits.includes(true))
  const [a, b] = movingWalls(part('turnstile', 'm'), 1.8, R)
  assert.ok(Math.abs(a.vx * b.vx + a.vz * b.vz) < 1e-8)
})

import { readFileSync } from 'node:fs'
import { example, scenes } from '../src/editor/scenes'
import { catalogue, defaultsFor, sections } from '../src/editor/palette'
import { compile } from '../src/course/geometry'
import { putt } from '../src/welcome/green'
import { Draft } from '../src/editor/draft'
import { sceneryBounds } from '../src/render/clearance'

test('Discovery, search, labels, miniatures and default pieces cover the same catalogue', () => {
  assert.equal(new Set(catalogue).size, catalogue.length)
  assert.ok(catalogue.length >= 72)
  const tips = Object.keys(englishTips)
  assert.deepEqual(tips.sort(), Object.keys(swedishTips).sort())
  assert.ok(tips.length >= 72)
  for (const name of tips) assert.ok(catalogue.some((id) => id === name))
  for (const t of [en, sv]) {
    const every = sections(t, 'all', '').flatMap((s) => s.tools)
    assert.deepEqual(every.sort(), [...catalogue].sort())
    assert.deepEqual(
      sections(t, 'all', 'PyRaM')
        .flatMap((s) => s.tools)
        .sort(),
      ['pyramid', 'pyramidGate'],
    )
  }
  assert.ok(sections(sv, 'all', 'grott').some((s) => s.tools.includes('cave')))
  assert.ok(sections(sv, 'nature', 'bjork').some((s) => s.tools.includes('birch')))
  assert.deepEqual(sections(en, 'nature', 'pyramid'), [])
  assert.equal(defaultsFor('gate').speed, 45)
  assert.equal(part('gate', 'old').speed, undefined)
  for (const tool of catalogue) {
    const piece = defaultsFor(tool)
    const file = readFileSync('src/ui/previews/' + tool + '.webp')
    assert.equal(file.subarray(8, 12).toString(), 'WEBP', tool)
    const course = lane({}, [piece]).hole
    assert.deepEqual(readCourse(writeCourse(envelope([course]))).holes[0], course)
  }
})
test('Studio templates are reproducible, portable holes with ordinary shots through each opening', () => {
  const shots = { temple: [1.04, 0.49], lagoon: [-1.23, 0.46], keep: [0.89, 0.49] }
  for (const scene of scenes) {
    const hole = readCourse(readFileSync('public/examples/' + scene + '.ngputt.json', 'utf8')).holes[0]
    assert.deepEqual(hole, example(scene))
    const c = compile(hole)
    assert.deepEqual(validate(hole, c), [])
    const [yaw, power] = shots[scene]
    const shot = { yaw, power, tick: 0 }
    const run = simulate(c, startBall(c), shot, 1)
    assert.equal(run.outcome, 'sunk')
    assert.deepEqual(
      run.events.filter((e) => e.kind === 'bank'),
      [],
    )
    const studio = new Draft(hole)
    const bounds = sceneryBounds(c)
    assert.ok(bounds.maxX > c.bounds.maxX)
    assert.ok(
      hole.parts
        .filter((v) => v.decor)
        .every(
          (p) => p.x < bounds.maxX && p.z >= bounds.minZ && p.x > bounds.minX && p.z <= bounds.maxZ,
        ),
    )
    assert.equal(studio.hole.parts.length, hole.parts.length)
  }
})
test('The welcome practice green can show all four results using the same fixed-step shot simulator', () => {
  const results = new Set<string>()
  for (const angle of [0, 4, -21])
    for (const power of [20, 32, 34, 41, 52]) results.add(putt(angle, power).message)
  assert.deepEqual(results, new Set(['ace', 'wide', 'tooSoft', 'hard']))
  assert.equal(putt(0, 34).message, 'ace')
  for (const a of [-54, 0, 54]) {
    const [tee, first] = putt(a, 52).frames
    assert.ok(Math.abs((Math.atan2(first.x - tee.x, tee.y - first.y) * 180) / Math.PI - a) < 1e-8)
    const { x, y, up } = first.mark
    assert.ok(Math.abs(Math.hypot(x, y, up) - 1) < 1e-10)
    assert.ok(Math.abs((Math.atan2(x, -y) * 180) / Math.PI - a) < 1e-8)
  }
  assert.deepEqual(putt(-21, 45), putt(-21, 45))
})

import { contains, planeY } from '../src/course/geometry'
import { passage } from '../src/course/obstacles'
import { DEG } from '../src/course/model'

test('Arched cave headroom and collision normals follow the rotated tunnel', () => {
  for (const yaw of [0, 53, -91, 180]) {
    const p = { ...part('cave', 'grotto', 0, -2.61), length: 2.144, width: 1.55, height: 1.14, yaw }
    const course = lane({}, [p])
    const { at } = passage(p)
    for (const s of [-1, 1]) {
      const q = at(s * 0.49, 0, 0)
      const f = course.faces.find((f) => f.roof && contains(f, q.x, q.z))!
      const h = planeY(f, q.x, q.z) - DECK
      assert.ok(h < p.height - 0.054 && h > p.height * 0.61)
      const sim = launch(course, startBall(course), { yaw, power: 0.044, tick: 0 }, 83)
      const reach = R * Math.hypot(1, f.dx, f.dz)
      Object.assign(sim.ball, { ...q, ground: false, vy: 1.7, y: h - reach - 0.003 })
      step(course, sim)
      assert.equal(sim.events.filter((e) => e.kind === 'bank').length, 1)
      const inward = -(sim.ball.vx * Math.cos(yaw * DEG) + sim.ball.vz * Math.sin(yaw * DEG)) * s
      assert.ok(inward > 0.4)
      assert.ok(sim.ball.y + reach <= planeY(f, sim.ball.x, sim.ball.z) - DECK + 1e-6)
    }
  }
})
