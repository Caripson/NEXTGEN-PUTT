import { type Course } from '../course/geometry'
import { singleFlag, type Hole, type Point } from '../course/model'
import { lossKey } from '../replay/immersion'
import { Recorder, type Clip } from '../replay/timeline'
import { classic } from '../rules/styles'
import { active, commit, createRound, settle } from '../rules/match'
import { position, speedOf, step, startBall, type Ball, type Shot } from '../simulation/physics'
import { DT } from '../simulation/world'

export interface Lie {
  ball: Ball
  strokes: number
  seconds: number
}
export interface StudyPoint extends Point {
  frame: number
  flying: boolean
  speed: number
}
export interface StudyQuery {
  lie: Lie
  shot: Shot
  seed: number
}
export interface StudyTrack {
  stroke: number
  seed: number
  outcome: Clip['outcome']
  loss?: ReturnType<typeof lossKey>
  revision: number
  shot: Shot
  line: StudyPoint[]
  metres: number
  peak: number
  remaining: number
  banks: number
  airborne: number
}
export interface StudyResult {
  clip: Clip
  track: StudyTrack
  next: Lie
  done: boolean
}
export interface StudyJob extends StudyQuery {
  id: number
  hole?: Hole
}
export interface Answer {
  id: number
  result?: StudyResult
}

export const firstLie = (c: Course): Lie => ({ ball: startBall(c), strokes: 0, seconds: 0 })

/** Use a short-lived, private one-seat round. The standard commit/settle
 * boundary owns launch speed, time phase, penalties, stroke cap and reset.
 * No draft, AI planner, proof, archive or local save can be accessed here. */
export function studyShot(c: Course, { lie, shot, seed }: StudyQuery): StudyResult {
  const r = createRound('test', [c.hole], [{ ...classic, name: 'Studio' }], c, seed)
  const seat = active(r)
  seat.ball = structuredClone(lie.ball)
  seat.strokes = lie.strokes
  r.seconds = lie.seconds + shot.tick * DT
  r.tick = shot.tick
  const s = commit(r, c, shot)
  if (!s || lie.strokes >= 8 || shot.tick < 0) throw Error('Invalid trial')
  const record = new Recorder(c, r, s, singleFlag(c.hole))
  let metres = 0,
    peak = 0,
    airborne = 0
  let prev = position(s.ball)
  const points: StudyPoint[] = []
  const capture = () =>
    points.push({
      ...position(s.ball),
      frame: s.age,
      speed: speedOf(s.ball),
      flying: !s.ball.ground && !s.inCup,
    })
  capture()
  const keep = new Set<number>([0])
  while (s.outcome === 'moving') {
    const before = s.events.length
    const air = !s.ball.ground
    step(c, s)
    const b = s.ball
    record.append(s)
    r.seconds += DT
    metres += Math.hypot(b.x - prev.x, b.y - prev.y, b.z - prev.z)
    if (!b.ground && !s.inCup) airborne += DT
    peak = Math.max(peak, b.y - lie.ball.y)
    prev = position(b)
    capture()
    if (s.events.length > before || air === b.ground) {
      keep.add(s.age)
      keep.add(s.age - 1)
    }
  }
  const clip = record.finish(s)
  settle(r, s, r.serial)
  const next = { ball: seat.ball, strokes: seat.strokes, seconds: r.seconds }
  keep.add(s.age)
  const stride = Math.max(2, Math.ceil(s.age / 184))
  const line = points.filter((_, i) => i % stride === 0 || keep.has(i))
  const track = {
    revision: c.hole.revision,
    seed,
    outcome: clip.outcome,
    loss: lossKey(clip),
    stroke: clip.stroke,
    shot: clip.shot,
    line,
    metres,
    peak,
    airborne,
    remaining: clip.remaining,
    banks: s.events.filter((e) => e.kind === 'bank').length,
  }
  return { next, track, clip, done: seat.done }
}
