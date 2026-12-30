import { commit, createRound, settle, type Round } from '../src/rules/match'
import { recoverWaitingBalls } from '../src/rules/relief'
import { step } from '../src/simulation/physics'
import type { OriginalId } from '../src/course/model'
import {
  allReady,
  golfer,
  installState,
  readShot,
  type MatchState,
  type Profile,
  type Table,
} from '../src/online/protocol'
import { layout } from './courses'

export interface Participant extends Profile {
  token: string
  ready: boolean
  away?: number
  left?: 'withdrew' | 'finished'
}
export interface Room {
  code: string
  kind: 'private' | 'random'
  hole: OriginalId
  members: Participant[]
  match?: MatchState
  updated: number
}
export function table(room: Room, you: number): Table {
  return {
    code: room.code,
    kind: room.kind,
    hole: room.hole,
    match: room.match,
    you,
    players: room.members.map(({ name, avatar, ready, away, left }) => ({
      name,
      avatar,
      ready,
      connected: !away && !left,
      left: left === 'withdrew',
    })),
  }
}
function round(room: Room, seed: number) {
  const course = layout(room.hole)
  return createRound('online', [course.hole], room.members.map(golfer), course, seed)
}
function snapshot(r: Round): MatchState {
  if (r.stage !== 'ready' && r.stage !== 'final') throw new Error('Unsettled stroke')
  return { id: r.id, seed: r.seed, serial: r.serial, turn: r.turn, seats: r.seats, stage: r.stage }
}
export function begin(room: Room) {
  room.match = snapshot(round(room, crypto.getRandomValues(new Uint32Array(1))[0]))
  room.members.forEach((p) => (p.ready = false))
}
export function play(room: Room, token: string, match: unknown, serial: unknown, data: unknown) {
  const state = room.match
  if (
    !state ||
    state.id !== match ||
    state.serial !== serial ||
    state.stage !== 'ready' ||
    room.members[state.turn]?.token !== token ||
    !allReady(table(room, 0).players)
  )
    return
  const shot = readShot(data)
  if (!shot) return
  const course = layout(room.hole)
  const r = round(room, state.seed)
  installState(r, state)
  const simulation = commit(r, course, shot)
  if (!simulation) return
  while (simulation.outcome === 'moving') step(course, simulation)
  if (!settle(r, simulation, r.serial)) return
  if (simulation.outcome === 'water' || simulation.outcome === 'fault' || simulation.relief)
    recoverWaitingBalls(r, course)
  room.match = snapshot(r)
  return shot
}

/** Preserve seat numbers, including a player who left after holing out.
 * With at least two people remaining the rest of the group keeps playing. */
export function withdraw(room: Room, index: number) {
  if (!room.match) {
    room.members.splice(index, 1)
    return
  }
  const state = room.match
  // Leaving a finished scorecard must never remove its winner.
  room.members[index].left = state.stage === 'final' ? 'finished' : 'withdrew'
  if (state.stage === 'final') return
  state.seats[index].done = true
  if (state.seats.every((seat) => seat.done)) state.stage = 'final'
  else while (state.seats[state.turn].done) state.turn = (state.turn + 1) % state.seats.length
}
