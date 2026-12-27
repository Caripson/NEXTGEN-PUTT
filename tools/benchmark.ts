/** Deterministic paired comparison. Each level sees the same sequence of wind seeds. */
import { writeFileSync, mkdirSync } from 'node:fs'
import { Navigation } from '../src/ai/navigation'
import { plan } from '../src/ai/planner'
import { available } from '../src/course/catalog'
import { compile } from '../src/course/geometry'
import { levels } from '../src/rules/match'
import { simulate, startBall } from '../src/simulation/physics'
import { shotSeed } from '../src/simulation/world'
import { original } from '../tests/helpers'

const trials = Number(process.env.TRIALS ?? 30)
const courses = available.map((id) => new Navigation(compile(original(id))))
const all: {
  level: string
  hole: string
  trial: number
  shots: number
  finished: boolean
  water: number
  timeouts: number
  simulations: number
  maxPlanMs: number
}[] = []
for (const nav of courses) {
  const c = nav.course
  for (const level of levels) {
    let strokes = 0,
      finished = 0,
      maximum = 0
    for (let i = 0; i < trials; i++) {
      const seed = 1729 + i * 104729
      let ball = startBall(c),
        n = 0,
        done = false,
        water = 0,
        timeouts = 0,
        simulations = 0,
        maxPlanMs = 0
      while (n < 8 && !done) {
        const wind = shotSeed(seed, 0, n),
          nextSeed = shotSeed(seed, 0, n + 1)
        const started = performance.now()
        const result = plan(nav, { seed: wind, ball, level, earliest: 139, person: 0, nextSeed })
        simulations += result.tries
        maxPlanMs = Math.max(maxPlanMs, performance.now() - started)
        const s = simulate(c, ball, result.shot, wind)
        if (s.outcome === 'stopped') ball = s.ball
        if (s.outcome === 'water') {
          water++
          n++
        }
        if (s.outcome === 'fault') timeouts++
        done = s.outcome === 'sunk'
        n = Math.min(8, n + 1)
      }
      maximum = Math.max(maximum, maxPlanMs)
      strokes += n
      if (done) finished++
      all.push({
        level,
        hole: c.hole.id,
        trial: i,
        shots: n,
        finished: done,
        water,
        timeouts,
        simulations,
        maxPlanMs: Math.round(maxPlanMs),
      })
    }
    console.log(
      c.hole.id,
      level,
      (strokes / trials).toFixed(2),
      finished + '/' + trials,
      Math.round(maximum) + 'ms',
    )
  }
}
mkdirSync('.artifacts', { recursive: true })
writeFileSync('.artifacts/ai-results.json', JSON.stringify(all, null, 2))
function summary(level: string, id?: string) {
  const rows = all.filter((r) => r.level === level && (!id || r.hole === id))
  const mean = rows.reduce((s, r) => s + r.shots, 0) / rows.length
  const completed = rows.filter((r) => r.finished).length
  return mean.toFixed(2) + ' / ' + ((100 * completed) / rows.length).toFixed(1) + '%'
}
if (trials === 30 && courses.length === 9) {
  const rows = all.map((r) =>
    [
      r.level,
      r.hole,
      r.trial,
      1729 + 104729 * r.trial,
      r.shots,
      r.finished,
      r.water,
      r.timeouts,
      r.simulations,
    ].join(','),
  )
  writeFileSync(
    'docs/ai-trials.csv',
    ['level,hole,trial,seed,shots,finished,water,technicalResets,simulations', ...rows, ''].join('\n'),
  )
  const lines = [
    '# CPU benchmark',
    '',
    'Each cell shows mean strokes (including penalties and capped holes) / percentage holed without a cap. A ball sunk on stroke eight is holed. All players had identical conditions for matching stroke numbers. A lower mean is better.',
    '',
    '| Course | ' + levels.join(' | ') + ' |',
    '| --- |' + levels.map(() => ' ---: |').join(''),
    ...courses.map(
      ({ course: { hole: h } }) =>
        '| ' + h.name + ' | ' + levels.map((level) => summary(level, h.id)).join(' | ') + ' |',
    ),
    '| **All 270 holes per level** | ' + levels.map((level) => summary(level)).join(' | ') + ' |',
    '',
    'Run `npm run benchmark` to reproduce the experiment. The ordinary importer loads each original. Match seeds are 1729 + 104729 × trial for trials 0–29. This gives 1,620 independent player-hole runs. Player index 0, hole index 0, minimum release tick 139, no stored solutions. The comparison uses the full per-level simulation budgets to avoid dependence on CPU scheduling. During play the worker also has a wall-clock deadline.',
    '',
    '[Raw per-trial results](ai-trials.csv) include the initial seed, water penalties, technical resets and simulations used. A local copy with planner timings is written to `.artifacts/ai-results.json`.',
    '',
  ]
  writeFileSync('docs/AI_RESULTS.md', lines.join('\n'))
}
