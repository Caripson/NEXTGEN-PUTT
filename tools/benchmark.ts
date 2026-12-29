/** Deterministic paired comparison. Each level sees the same sequence of wind seeds. */
import { writeFileSync, mkdirSync } from 'node:fs'
import { Navigation } from '../src/ai/navigation'
import { plan } from '../src/ai/planner'
import { expeditionIds } from '../src/course/model'
import { available } from '../src/course/catalog'
import { compile } from '../src/course/geometry'
import { validate } from '../src/course/validate'
import { proofArguments } from '../src/editor/draft'
import { en } from '../src/lang/en'
import { sv } from '../src/lang/sv'
import { levels } from '../src/rules/match'
import { nextLie, simulate, startBall, type Shot } from '../src/simulation/physics'
import { shotSeed } from '../src/simulation/world'
import { original } from '../tests/helpers'
import { localHoles } from './course-file'

const args = process.argv.slice(2)
const t = args.includes('--sv') ? sv : en
const advanced = args.includes('--expedition')
const files = args.filter((arg) => arg !== '--sv' && arg !== '--expedition')
const custom = files.length > 0
const trials = Number(process.env.TRIALS ?? 30)
if (!Number.isSafeInteger(trials) || trials < 1) {
  console.error(
    t === sv ? 'Ange ett positivt heltal för TRIALS.' : 'TRIALS must be a positive integer.',
  )
  process.exit(1)
}

// Keep playlist positions even when a designer uses several copies of one hole.
function inputs() {
  if (!custom)
    return (advanced ? expeditionIds : available).map((id) => ({
      nav: new Navigation(compile(original(id))),
    }))
  return files.flatMap((file, f) =>
    localHoles(file, t).map((hole, i) => {
      const course = compile(hole)
      const label = f + 1 + '.' + (i + 1) + ' ' + hole.name
      for (const issue of validate(hole, course)) {
        const message = label + ' · ' + t.problems[issue.key]
        if (issue.fatal) throw Error(message)
        console.warn('△ ' + message)
      }
      return { nav: new Navigation(course), source: { file: f + 1, position: i + 1, label } }
    }),
  )
}

interface Source {
  file: number
  position: number
  label: string
}
let courses: { nav: Navigation; source?: Source }[]
try {
  courses = inputs()
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
}
if (custom)
  console.log(
    t === sv
      ? 'Fil.hål · nivå · snittslag · i kopp · längsta sökning'
      : 'File.hole · level · mean strokes · holed · longest search',
  )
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
  source?: Source
  holecheck?: string
}[] = []
for (const { nav, source } of courses) {
  const c = nav.course
  for (const level of levels) {
    let strokes = 0,
      finished = 0,
      maximum = 0
    for (let i = 0; i < trials; i++) {
      const seed = 1729 + i * 104729
      const commands: Shot[] = []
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
        if (source) commands.push(result.shot)
        simulations += result.tries
        maxPlanMs = Math.max(maxPlanMs, performance.now() - started)
        const s = simulate(c, ball, result.shot, wind)
        if (s.outcome === 'stopped') ball = nextLie(s)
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
        source,
        holecheck:
          source && '--hole ' + source.position + ' ' + proofArguments({ seed, shots: commands }),
      })
    }
    console.log(
      source?.label ?? c.hole.id,
      level,
      (strokes / trials).toFixed(2),
      finished + '/' + trials,
      Math.round(maximum) + 'ms',
    )
  }
}
mkdirSync('.artifacts', { recursive: true })
const journal = advanced ? 'expedition' : 'ai'
const output = custom ? '.artifacts/studio-results.json' : '.artifacts/' + journal + '-results.json'
writeFileSync(output, JSON.stringify(all, null, 2))
if (custom) console.log(output)
function summary(level: string, id?: string) {
  const rows = all.filter((r) => r.level === level && (!id || r.hole === id))
  const mean = rows.reduce((s, r) => s + r.shots, 0) / rows.length
  const completed = rows.filter((r) => r.finished).length
  return mean.toFixed(2) + ' / ' + ((100 * completed) / rows.length).toFixed(1) + '%'
}
if (!custom && trials === 30 && courses.length === (advanced ? expeditionIds : available).length) {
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
    'docs/' + journal + '-trials.csv',
    ['level,hole,trial,seed,shots,finished,water,technicalResets,simulations', ...rows, ''].join('\n'),
  )
  const lines = [
    '# CPU benchmark · ' + (advanced ? 'Expedition' : 'World Tour'),
    '',
    'Each cell shows mean strokes (including penalties and capped holes) / percentage holed without a cap. A ball sunk on stroke eight is holed. All players had identical conditions for matching stroke numbers. A lower mean is better.',
    '',
    '| Course | ' + levels.join(' | ') + ' |',
    '| --- |' + levels.map(() => ' ---: |').join(''),
    ...courses.map(
      ({
        nav: {
          course: { hole: h },
        },
      }) => '| ' + h.name + ' | ' + levels.map((level) => summary(level, h.id)).join(' | ') + ' |',
    ),
    '| **All ' +
      courses.length * trials +
      ' holes per level** | ' +
      levels.map((level) => summary(level)).join(' | ') +
      ' |',
    '',
    'Run `npm run benchmark' +
      (advanced ? ' -- --expedition' : '') +
      '` to reproduce the experiment. The ordinary importer loads each original. Match seeds are 1729 + 104729 × trial for trials 0–29. This gives ' +
      all.length.toLocaleString('en-US') +
      ' independent player-hole runs. Player index 0, hole index 0, minimum release tick 139, no stored solutions. The comparison uses the full per-level simulation budgets to avoid dependence on CPU scheduling. During play the worker also has a wall-clock deadline.',
    '',
    '[Raw per-trial results](' +
      journal +
      '-trials.csv) include the initial seed, water penalties, technical resets and simulations used. A local copy with planner timings is written to `.artifacts/' +
      journal +
      '-results.json`.',
    '',
  ]
  writeFileSync(advanced ? 'docs/EXPEDITION_RESULTS.md' : 'docs/AI_RESULTS.md', lines.join('\n'))
}
