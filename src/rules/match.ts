import type { Course } from '../course/geometry'
import { newId, type Hole } from '../course/model'
import type { Style } from './styles'
import {
  launch,
  nextLie,
  startBall,
  type Ball,
  type Shot,
  type Simulation,
} from '../simulation/physics'
import { shotSeed } from '../simulation/world'

export const levels = ['Rookie', 'Casual', 'Club', 'Pro', 'Expert', 'Master'] as const
export type Level = (typeof levels)[number]
export interface Player extends Style {
  name: string
  cpu?: Level
}
export type Mode = 'online' | 'training' | 'quick' | 'tour' | 'local' | 'test' | 'challenge' | 'playoff'
export interface Score {
  strokes: number
  max: boolean
}
export interface Seat extends Score {
  ball: Ball
  done: boolean
}
export type Stage = 'ready' | 'handoff' | 'moving' | 'score' | 'final'
export interface Pending {
  shot: Shot
  seed: number
  from: Ball
  serial: number
  seconds: number
}
export interface Round {
  id: string
  mode: Mode
  holes: Hole[]
  players: Player[]
  index: number
  seed: number
  order: number[]
  turn: number
  seats: Seat[]
  scores: Score[][]
  stage: Stage
  serial: number
  pending?: Pending
  tick: number
  seconds: number
  lastHuman: number
}
export const active = (r: Round) => r.seats[r.turn]
export const current = (r: Round) => r.players[r.turn]
export const seedFor = (r: Round) => shotSeed(r.seed, r.index, active(r).strokes)
export const total = (r: Round, id: number) => r.scores[id].reduce((s, v) => s + v.strokes, 0)
export function leaders(r: Round) {
  const n = Math.min(...r.order.map((id) => total(r, id)))
  return r.order.filter((id) => total(r, id) === n)
}
function arrange(r: Round, course: Course) {
  r.seats = r.players.map(() => ({ ball: startBall(course), strokes: 0, max: false, done: false }))
  r.turn = r.order[0]
  r.seconds = 0
  readyTurn(r)
}
export function createRound(
  mode: Mode,
  holes: Hole[],
  players: Player[],
  course: Course,
  seed: number,
) {
  if (
    players.length < 1 ||
    players.length > 8 ||
    (!players.some((p) => !p.cpu) && mode !== 'test' && mode !== 'playoff')
  )
    throw new Error('Invalid participants')
  if (!holes.length || !course) throw new Error('Missing course')
  const r: Round = {
    id: newId(),
    mode,
    holes: structuredClone(holes),
    players: structuredClone(players),
    index: 0,
    seed,
    order: players.map((_, i) => i),
    turn: 0,
    seats: [],
    scores: players.map(() => []),
    stage: 'ready',
    serial: 0,
    tick: 0,
    seconds: 0,
    lastHuman: -1,
  }
  arrange(r, course)
  return r
}
function readyTurn(r: Round) {
  r.tick = 0
  const pass =
    r.mode !== 'online' &&
    !current(r).cpu &&
    r.lastHuman >= 0 &&
    r.lastHuman !== r.turn &&
    r.players.filter((p) => !p.cpu).length > 1
  r.stage = pass ? 'handoff' : 'ready'
}
export function acceptTurn(r: Round) {
  if (r.stage === 'handoff') r.stage = 'ready'
}
export function commit(r: Round, course: Course, shot: Shot): Simulation | undefined {
  if (
    r.stage !== 'ready' ||
    r.pending ||
    active(r).done ||
    !Number.isFinite(shot.yaw) ||
    !Number.isInteger(shot.tick) ||
    shot.tick < r.tick ||
    !(shot.power > 0 && shot.power <= 1)
  )
    return
  const seed = seedFor(r)
  if (!current(r).cpu) r.lastHuman = r.turn
  r.pending = {
    shot: { ...shot },
    from: structuredClone(active(r).ball),
    seconds: r.seconds,
    seed,
    serial: ++r.serial,
  }
  r.stage = 'moving'
  return resumeStroke(r, course)
}
export function resumeStroke(r: Round, c: Course) {
  if (!r.pending || r.stage !== 'moving') return
  const p = r.pending
  r.seconds = p.seconds
  r.tick = p.shot.tick
  return launch(c, p.from, p.shot, p.seed)
}
/** Pending is consumed once. Until then the durable score is the pre-shot score. */
export function settle(r: Round, s: Simulation, serial: number) {
  if (r.stage !== 'moving' || !r.pending || r.pending.serial !== serial || s.outcome === 'moving')
    return false
  const seat = active(r)
  seat.strokes = Math.min(8, seat.strokes + (s.outcome === 'water' ? 2 : 1))
  seat.ball = structuredClone(
    s.outcome === 'water' || s.outcome === 'fault' ? r.pending.from : nextLie(s),
  )
  seat.max = s.outcome !== 'sunk' && seat.strokes === 8
  seat.done = s.outcome === 'sunk' || seat.max || r.mode === 'challenge'
  delete r.pending
  if (r.seats.every((p) => p.done)) {
    r.seats.forEach((v, i) => r.scores[i].push({ strokes: v.strokes, max: v.max }))
    r.stage = r.index === r.holes.length - 1 ? 'final' : 'score'
    return true
  }
  let pos = r.order.indexOf(r.turn)
  do {
    pos = (pos + 1) % r.order.length
  } while (r.seats[r.order[pos]].done)
  r.turn = r.order[pos]
  readyTurn(r)
  return true
}
export function nextHole(r: Round, c: Course) {
  if (r.stage !== 'score') return
  r.order.sort((a, b) => r.seats[a].strokes - r.seats[b].strokes)
  r.index++
  arrange(r, c)
}
