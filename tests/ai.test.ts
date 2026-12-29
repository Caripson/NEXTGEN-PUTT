import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compile, socketsFor, trackSection } from '../src/course/geometry'
import { envelope, point } from '../src/course/model'
import { readCourse, writeCourse } from '../src/course/format'
import { Draft, emptyHole } from '../src/editor/draft'
import { validate } from '../src/course/validate'
import { Navigation } from '../src/ai/navigation'
import { plan, profiles } from '../src/ai/planner'
import { levels } from '../src/rules/match'
import { nextLie, simulate, startBall } from '../src/simulation/physics'
import { shotSeed } from '../src/simulation/world'
import { original } from './helpers'
test('Levels issue legal, seed-stable commands under separate finite simulation budgets', () => {
  const c = compile(original('krabi')),
    nav = new Navigation(c)
  const distinct = new Set<string>()
  for (const level of levels) {
    const req = { ball: startBall(c), seed: 909, earliest: 149, level, person: 1 }
    const result = plan(nav, req)
    assert.deepEqual(result, plan(nav, req))
    const { power, tick, yaw } = result.shot
    assert.ok(power > 0 && power <= 1 && tick >= 149 && Number.isFinite(yaw))
    assert.ok(result.tries <= profiles[levels.indexOf(level)].budget)
    distinct.add(JSON.stringify(result.shot))
  }
  assert.equal(distinct.size, 6)
})
test('Build U with Studio socket actions, write and import it, then use navigation with no waypoints', () => {
  const d = new Draft(emptyHole('Wraparound'))
  d.add('tee', point())
  const start = d.hole.parts.find((p) => p.kind === 'straight')!
  d.select(start.id)
  d.edit({ length: 6.25 })
  const bend = d.add('curve', point(), socketsFor(d.selected!)[1], {
    turn: -180,
    length: 3.26 * Math.PI,
  })!
  const straight = d.add('straight', point(), socketsFor(bend)[1], { length: 9, walls: 11 })!
  d.add('cup', trackSection(straight, 0.86).center)
  assert.deepEqual(validate(d.hole), [])
  const h = readCourse(writeCourse(envelope([d.hole]))).holes[0]
  const c = compile(h),
    nav = new Navigation(c)
  assert.ok(nav.estimate(c.tee) > 18)
  for (let run = 0; run < 5; run++) {
    let ball = startBall(c),
      finished = false
    for (let i = 0; i < 8; i++) {
      const seed = shotSeed(775 + run, 0, i)
      const { shot } = plan(nav, { seed, ball, level: 'Master', earliest: 139, person: 1 })
      const s = simulate(c, ball, shot, seed)
      if (s.outcome === 'sunk') {
        finished = true
        break
      }
      if (s.outcome === 'stopped') ball = nextLie(s)
      else if (s.outcome === 'water') i++
    }
    assert.ok(finished)
  }
})
