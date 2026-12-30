import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolve, dirname, relative } from 'node:path'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

test('Domain, editor data, AI and practice green have no third-party, rendering, UI or persistence imports', () => {
  const { config } = ts.readConfigFile('tsconfig.core.json', ts.sys.readFile)
  const { fileNames, errors } = ts.parseJsonConfigFileContent(config, ts.sys, process.cwd())
  assert.deepEqual(errors, [])
  const core = new Set(fileNames.map((file) => resolve(file)))
  for (const name of [
    'course/model',
    'course/beam',
    'course/motion',
    'course/sky',
    'rules/match',
    'replay/timeline',
    'replay/reels',
    'replay/packed',
    'replay/flight',
    'replay/immersion',
    'course/shore',
    'rules/setup',
    'simulation/physics',
    'ai/worker',
    'editor/draft',
    'editor/layers',
    'editor/brush',
    'editor/materialBrush',
    'editor/connector',
    'editor/coastline',
    'editor/recover',
    'editor/followPath',
    'editor/freehand',
    'editor/polyline',
    'editor/quickBuild',
    'editor/lesson',
    'editor/timing',
    'editor/motion',
    'editor/survey',
    'editor/sky',
    'editor/lab',
    'editor/spread',
    'editor/spreadRun',
    'welcome/green',
  ]) {
    assert.ok(core.has(resolve('src/' + name + '.ts')), name)
  }
  for (const file of core) {
    const imports = ts.preProcessFile(readFileSync(file, 'utf8')).importedFiles
    for (const { fileName } of imports) {
      const target = resolve(dirname(file), fileName + '.ts')
      const module = relative(process.cwd(), file)
      assert.ok(fileName.startsWith('.') && core.has(target), module + ' imports ' + fileName)
    }
  }
})

import {
  envelope,
  places,
  tourPlaces,
  studioPlaces,
  weatherEffects,
  flagFor,
} from '../src/course/model'
import { readCourse, writeCourse } from '../src/course/format'
import { available, pars, placeName } from '../src/course/catalog'
import { environments } from '../src/render/environments'
import { template, starterShapes } from '../src/editor/templates'
import { scenes, example } from '../src/editor/scenes'
import { Draft } from '../src/editor/draft'
import { sv } from '../src/lang/sv'
import { en } from '../src/lang/en'
import { simulate, startBall } from '../src/simulation/physics'
import { compile } from '../src/course/geometry'

test('Studio extensions each have a lazy designer, a local card and bilingual names, with no change to the tour', async () => {
  assert.equal(places.length, new Set(places).size)
  assert.deepEqual(tourPlaces, available)
  assert.equal(available.length, 9)
  assert.equal(
    pars.reduce((sum, n) => sum + n, 0),
    27,
  )
  for (const key of places) {
    assert.equal(typeof (await environments[key].load()), 'function')
    for (const names of [sv.studioLocations, en.studioLocations])
      assert.ok(placeName(key, names).length >= 3)
    const file = readFileSync('src/ui/landscapes/' + key + '.webp')
    assert.equal(file.subarray(8, 12).toString(), 'WEBP')
    assert.ok(flagFor(key) >= 1 && flagFor(key) <= 9)
  }
  for (const id of scenes)
    assert.ok(studioPlaces.some((place) => place === example(id).conditions.place))
  for (const key of [...tourPlaces, ...scenes, ...starterShapes]) {
    const file = readFileSync('src/ui/gallery/' + key + '.webp')
    assert.equal(file.subarray(8, 12).toString(), 'WEBP')
  }
})

test('Visual weather travels with the file and undo stack without changing collision geometry or the putt', () => {
  const source = template('Changing skies', 'line')
  const fresh = () => new Draft(structuredClone(source))
  const trial = (c: ReturnType<typeof compile>) =>
    simulate(c, startBall(c), { yaw: -12, power: 0.473, tick: 196 }, 7864)
  const reference = trial(compile(source))
  for (const place of places)
    for (const weather of weatherEffects) {
      const d = fresh()
      d.conditions({ place, weather })
      const saved = readCourse(writeCourse(envelope([d.hole]))).holes[0]
      assert.equal(saved.conditions.weather, weather)
      assert.equal(saved.conditions.place, place)
      assert.deepEqual(saved.parts, source.parts)
      const result = trial(compile(saved))
      assert.deepEqual(result.ball, reference.ball)
      assert.deepEqual(result.events, reference.events)
      d.undo()
      assert.equal(d.hole.conditions.weather, undefined)
      d.redo()
      assert.equal(d.hole.conditions.weather, weather)
    }
  for (const field of ['weather', 'place']) {
    const h = structuredClone(source)
    Object.assign(h.conditions, { [field]: 'https://invalid.example/asset' })
    assert.throws(() => readCourse(JSON.stringify(envelope([h]))))
  }
})
