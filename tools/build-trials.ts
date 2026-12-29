/** Optional offline matrix. No generated shots or seeds enter the client. */
import assert from 'node:assert/strict'
import {
  generate,
  recipe,
  layouts,
  lengths,
  challenges,
  buildSurfaces,
  type Recipe,
} from '../src/editor/quickBuild'
import { places, envelope, seeded } from '../src/course/model'
import { readCourse, writeCourse } from '../src/course/format'
import { compile } from '../src/course/geometry'
import { validate } from '../src/course/validate'
import { Navigation } from '../src/ai/navigation'
import { plan } from '../src/ai/planner'
import { nextLie, startBall, simulate } from '../src/simulation/physics'
import { shotSeed } from '../src/simulation/world'

function read(entry: Recipe) {
  const built = generate(entry, 'Variant', 'quick')
  const h = readCourse(writeCourse(envelope([built.hole]))).holes[0]
  assert.deepEqual(
    validate(h).filter((issue) => entry.layout !== 'fly' || issue.key !== 'disconnected'),
    [],
    JSON.stringify(entry),
  )
  return h
}

function play(entry: Recipe) {
  const c = compile(read(entry))
  const nav = new Navigation(c)
  let ball = startBall(c),
    n = 0
  while (n < 8) {
    const seed = shotSeed(2026, 0, n)
    const { shot } = plan(nav, { seed, ball, level: 'Master', earliest: 90, person: 0 })
    const s = simulate(c, ball, shot, seed)
    n++
    if (s.outcome === 'sunk') return n
    if (s.outcome === 'water') {
      n++
      continue
    }
    assert.equal(s.outcome, 'stopped')
    ball = nextLie(s)
  }
  throw new Error('Unfinished trial ' + JSON.stringify(entry))
}

const sample = seeded(709)
let variants = 0
for (const layout of layouts)
  for (const length of lengths)
    for (const width of [1.8, 2.4, 3] as const)
      for (let i = 0; i < 24; i++) {
        read({
          ...recipe(),
          layout,
          length,
          width,
          seed: Math.floor(sample() * 1e6),
          mirror: i % 2 === 0,
          place: places[i % places.length],
          scenery: i === 0,
          challenge: challenges[i % challenges.length],
        })
        variants++
      }
console.log(variants, 'imports and geometry checks passed')
const rng = seeded(709)
const stats = layouts.map((layout) => {
  const results = []
  for (const length of lengths)
    for (const [i, challenge] of challenges.entries()) {
      const regular = length === 'regular'
      results.push(
        play({
          ...recipe(),
          layout,
          length,
          width: regular ? 2.4 : length === 'short' ? 1.8 : 3,
          seed: regular ? 42 : Math.floor(rng() * 1e6),
          mirror: !regular && i % 2 === 0,
          place: regular ? 'krabi' : places[i % places.length],
          scenery: true,
          challenge,
          surface: regular ? 'felt' : buildSurfaces[i % 3],
        }),
      )
    }
  return {
    layout,
    finished: results.length,
    strokes: results.reduce((a, b) => a + b),
    aces: results.filter((x) => x === 1).length,
    max: Math.max(...results),
  }
})
console.table(stats)
