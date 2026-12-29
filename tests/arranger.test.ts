import { readFileSync } from 'node:fs'
import { readRound, starterRounds } from '../src/course/rounds'
import { compile } from '../src/course/geometry'
import { commit, createRound, nextHole, settle } from '../src/rules/match'
import { step } from '../src/simulation/physics'
import coast from './fixtures/kust-till-kust.json'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Arranger } from '../src/editor/arranger'
import { MAX_HOLES, readCourse, writeCourse } from '../src/course/format'
import { envelope } from '../src/course/model'
import { emptyHole } from '../src/editor/draft'
import { Library } from '../src/storage/courses'
import { Database } from '../src/storage/database'
import { original } from './helpers'

test('Arrange, duplicate, move, replace, export and restore the order without touching a source', () => {
  const a = new Arranger('Friday')
  const h = original('krabi')
  const before = structuredClone(h)
  a.add(h)
  a.add(original('tylosand'))
  a.select(0)
  a.duplicate()
  assert.equal(a.focus, 1)
  assert.notEqual(a.selected.id, h.id)
  assert.equal(a.par, 10)
  a.move(1, 2)
  assert.equal(a.focus, 2)
  a.add(original('kyoto'), true)
  assert.equal(a.par, 9)
  assert.equal(a.playable, true)
  const places = () => a.holes.map((h) => h.conditions.place)
  assert.deepEqual(places(), ['krabi', 'tylosand', 'kyoto'])
  const data = readCourse(writeCourse(envelope(a.holes, a.name)))
  assert.deepEqual(data.holes, a.holes)
  assert.deepEqual(h, before)
  h.parts.length = 0
  assert.deepEqual(a.holes[0], before)
  a.remove()
  a.undo()
  assert.equal(a.focus, 2)
  assert.equal(a.selected.name, 'Bamboo Split')
  a.undo()
  assert.deepEqual(places(), ['krabi', 'tylosand', 'krabi'])
  a.redo()
  assert.equal(a.selected.name, 'Bamboo Split')
  a.move(2, 0)
  assert.equal(a.canRedo, false)
})

test('Arranger refuses invalid indices, caps the list and keeps an incomplete hole editable', () => {
  const a = new Arranger('One')
  a.add(original('stockholm'), true)
  a.remove()
  assert.equal(a.canUndo, false)
  a.add(emptyHole('My island'))
  for (let i = 1; i < MAX_HOLES; i++) a.add(original('krabi'))
  a.duplicate()
  a.add(original('kyoto'))
  a.move(-1, 1)
  a.move(0, MAX_HOLES)
  a.select(1.8)
  assert.equal(a.full, true)
  assert.equal(a.holes.length, MAX_HOLES)
  assert.equal(a.focus, MAX_HOLES - 1)
  assert.equal(a.playable, false)
  a.select(0)
  a.add(original('tylosand'), true)
  assert.equal(a.playable, true)
  assert.equal(a.holes.length, MAX_HOLES)
  a.undo()
  assert.equal(a.playable, false)
  a.remove()
  assert.equal(a.full, false)
  assert.equal(a.playable, true)
  a.title('<green>')
  a.title('   ')
  assert.equal(a.name, 'green')
})

test('One nested Studio visit makes one undo entry and edits exactly one duplicate', () => {
  const a = new Arranger('Local')
  const h = original('stockholm')
  a.add(h)
  a.add(h)
  a.select(0)
  const nested = a.beginEdit()!
  assert.notEqual(nested.id, h.id)
  a.capture(nested)
  a.undo()
  a.select(1)
  a.remove()
  assert.equal(a.focus, 0)
  nested.conditions.wind = 3.1
  nested.name = 'My bank'
  a.capture(nested)
  nested.name = 'Other'
  a.capture(h)
  assert.equal(a.selected.name, 'My bank')
  assert.equal(a.holes[1].name, h.name)
  const recovered = new Arranger(a.name, a.file())
  assert.equal(recovered.focus, 0)
  assert.equal(recovered.selected.name, 'My bank')
  a.endEdit()
  a.undo()
  assert.deepEqual(a.holes, [h, h])
  a.redo()
  assert.equal(a.selected.name, 'My bank')
  a.capture(nested)
  assert.equal(a.selected.name, 'My bank')
})

test('An interrupted draft survives in memory. A saved round and an active match keep their own copies', async () => {
  let failed = 0
  const db = new Database(() => failed++)
  const library = new Library(db)
  const source = await library.saveList('Original', [original('krabi'), original('madeira')])
  const match = structuredClone(source)
  const a = new Arranger('My copy', source)
  assert.notEqual(a.id, source.id)
  a.move(1, 0)
  await library.writeArrangement(a.file())
  a.remove()
  await library.writeArrangement(a.file())
  await library.open()
  assert.equal(library.playlists.length, 2)
  const draft = library.playlists.find((l) => l.draft)!
  const resume = new Arranger(draft.name, draft)
  assert.equal(resume.id, a.id)
  resume.add(original('kyoto'))
  const sealed = resume.file(true)
  await library.writeArrangement(sealed)
  assert.equal(await library.writeArrangement(a.file()), false)
  assert.equal(await library.writeArrangement({ ...sealed, id: source.id }), false)
  await library.open()
  assert.equal(failed, 1)
  assert.deepEqual(
    library.playlists.find((l) => l.id === source.id),
    match,
  )
  const saved = library.playlists.find((l) => l.id === resume.id)!
  assert.equal(saved.draft, undefined)
  assert.deepEqual(saved.holes, sealed.holes)
  assert.notEqual(new Arranger('Copy', saved).id, saved.id)
})

test('Undoing the first addition withdraws only the empty working list', async () => {
  const library = new Library(new Database(() => {}))
  const a = new Arranger('New')
  a.add(original('vik'))
  await library.writeArrangement(a.file())
  a.undo()
  await library.writeArrangement(a.file())
  await library.open()
  assert.equal(library.playlists.length, 0)
  a.redo()
  await library.writeArrangement(a.file())
  await library.open()
  assert.equal(library.playlists.length, 1)
  assert.equal(library.playlists[0].holes[0].name, 'Black Sand')
})

test('The featured rounds have explicit names, geometry and par. A stale response is never substituted', () => {
  const text = (slug: string) => readFileSync('public/examples/' + slug + '.ngputt.json', 'utf8')
  const [short, tour] = starterRounds
  const files = starterRounds.map((entry) => readRound(entry, text(entry.slug)))
  assert.deepEqual(
    files.map((f) => f.holes.length),
    [4, 9, 9, 18],
  )
  assert.throws(() => readRound(tour, text(short.slug)))
  assert.throws(() => readRound(short, text(tour.slug)))
  const data = files[0]
  assert.deepEqual(data.holes[1].parts, data.holes[3].parts)
  assert.notEqual(data.holes[1].id, data.holes[3].id)
  assert.notEqual(data.holes[1].conditions.wind, data.holes[3].conditions.wind)
  assert.equal(data.holes[3].conditions.sky?.mode, 'meteor')
  assert.equal(data.holes[3].conditions.wind, 5)
  assert.equal(data.holes[3].conditions.bearing, 90)
  data.holes[2].parts = []
  assert.throws(() => readRound(short, writeCourse(data)))
})

test('Six commands recorded by dragging the ball through the imported Kust till kust playlist reach all four cups', () => {
  const entry = starterRounds[0]
  const { holes } = readRound(
    entry,
    readFileSync('public/examples/' + entry.slug + '.ngputt.json', 'utf8'),
  )
  const courses = holes.map(compile)
  const round = createRound(
    'local',
    holes,
    [{ name: 'Ada', color: '#ffffff', pattern: 'classic' }],
    courses[0],
    coast.seed,
  )
  for (const [i, c] of courses.entries()) {
    if (i) nextHole(round, c)
    const result = coast.report[i]
    for (const { power, yaw, tick, outcome } of result.shots) {
      round.tick = tick
      const sim = commit(round, c, { power, yaw, tick })
      assert.ok(sim)
      while (sim.outcome === 'moving') step(c, sim)
      assert.equal(sim.outcome, outcome)
      assert.equal(settle(round, sim, round.serial), true)
    }
    assert.deepEqual(round.scores[0][i], { strokes: result.strokes, max: false })
  }
  assert.equal(round.stage, 'final')
  assert.equal(round.serial, 6)
})
