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
import {
  itinerary,
  totals,
  validLength,
  type MatchLength,
  type ResultAction,
  type Series,
} from '../src/online/series'

export interface Participant extends Profile {
  token: string
  ready: boolean
  rounds?: boolean
  away?: number
  left?: 'withdrew' | 'finished'
}
export interface Room {
  code: string
  kind: 'private' | 'random'
  hole: OriginalId
  members: Participant[]
  match?: MatchState
  length?: MatchLength
  series?: Series
  updated: number
}
export function table(room: Room, you: number): Table {
  return {
    code: room.code,
    kind: room.kind,
    hole: room.hole,
    match: room.match,
    length: room.length,
    series: room.series,
    you,
    players: room.members.map(({ name, avatar, color, ready, away, left }) => ({
      name,
      avatar,
      color,
      ready,
      connected: !away && !left,
      left: left === 'withdrew',
      departed: left === 'finished',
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
function openHole(room: Room, starter: number) {
  const r = round(room, crypto.getRandomValues(new Uint32Array(1))[0])
  r.turn = starter
  room.members.forEach((p, i) => {
    p.ready = false
    r.seats[i].done = !!p.left
  })
  room.match = snapshot(r)
  return r.id
}

function startSeries(room: Room, length: MatchLength, starter: number, game: number) {
  const holes =
    game === 1 && length === 1 ? [room.hole] : itinerary(length, game > 1 ? room.hole : undefined)
  room.length = length
  room.hole = holes[0]
  room.series = {
    id: openHole(room, starter),
    game,
    holes,
    starter,
    index: 0,
    offset: 0,
    scores: [],
    replies: room.members.map(() => ({})),
  }
}

export function begin(room: Room, rounds = true) {
  if (rounds && (room.members.length === 2 || (room.length ?? 1) > 1))
    startSeries(room, room.length ?? 1, 0, 1)
  else openHole(room, 0)
}

function finishHole(room: Room) {
  const series = room.series
  const state = room.match!
  if (!series || state.stage !== 'final') return
  const regulation = series.index < series.holes.length
  if (regulation)
    series.scores.push(
      state.seats.map(({ strokes, max }, i) => (room.members[i].left ? null : { strokes, max })),
    )
  const next = series.holes[series.index + 1]
  if (next) series.next = next
  // Use the original field size. If six friends leave an eight-player
  // round, the two still playing keep their agreed format.
  else if (room.members.length === 2) {
    const [a, b] = regulation ? totals(series) : state.seats.map((seat) => seat.strokes)
    if (a === b) series.next = itinerary(1, room.hole)[0]
    else series.winner = a < b ? 0 : 1
  }
}

function rotate(room: Room, series: Series) {
  let seat = series.starter
  do seat = (seat + 1) % room.members.length
  while (room.members[seat].left)
  return seat
}

/** Wait for the result to have been shown on each screen. In particular,
 * the first viewer to finish cannot skip another player's putt. */
function advance(room: Room, series: Series) {
  if (!series.next || room.members.some((p, i) => !p.left && (p.away || !series.replies[i].next)))
    return
  if (room.members.filter((p) => !p.left).length < 2) return
  series.offset += room.match!.serial
  series.index++
  series.starter = rotate(room, series)
  series.replies = room.members.map(() => ({}))
  room.hole = series.next
  delete series.next
  openHole(room, series.starter)
}

/** Accept only bounded, seat-specific replies to this exact finished hole.
 * Neither applause nor choosing a rematch can affect a live shot. */
export function respond(room: Room, seat: number, cmd: ResultAction) {
  const series = room.series
  if (
    !series ||
    room.match?.stage !== 'final' ||
    cmd.match !== room.match.id ||
    !room.members[seat] ||
    room.members[seat].left ||
    room.members[seat].away
  )
    return false
  const reply = series.replies[seat]
  if (cmd.type === 'next') {
    if (!series.next || reply.next) return false
    reply.next = true
    advance(room, series)
    return true
  }
  if (room.members.length !== 2 || room.members.some((p) => p.left || p.away)) return false
  const other = series.replies[1 - seat]
  if (cmd.type === 'react') {
    if (reply.reaction || (cmd.reaction !== 'applause' && cmd.reaction !== 'congrats')) return false
    if (cmd.reaction === 'congrats' && series.winner !== 1 - seat) return false
    reply.reaction = cmd.reaction
    return true
  }
  if (cmd.type !== 'rematch' || series.winner === undefined || !validLength(cmd.length)) return false
  if (room.kind === 'private' && seat !== 0 && other.length !== cmd.length) return false
  // One proposal each. A different second vote can only accept the other offer.
  if (other.length === cmd.length) {
    startSeries(room, cmd.length, rotate(room, series), series.game + 1)
    return true
  }
  if (reply.length) return false
  reply.length = cmd.length
  return true
}
/** A lost connection never carries consent into another match. This also
 * covers replacement sockets which arrive before the first one closes. */
export function resetConsent(room: Room, member: Participant) {
  if (!room.series) return
  for (const reply of room.series.replies) delete reply.length
  delete room.series.replies[room.members.indexOf(member)].next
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
  finishHole(room)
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
  const finished = state.stage === 'final' && !room.series?.next
  room.members[index].left = finished ? 'finished' : 'withdrew'
  if (finished) {
    resetConsent(room, room.members[index])
    return
  }
  if (state.stage === 'final' && room.series) {
    advance(room, room.series)
    return
  }
  state.seats[index].done = true
  if (state.seats.every((seat) => seat.done)) {
    state.stage = 'final'
    finishHole(room)
  } else while (state.seats[state.turn].done) state.turn = (state.turn + 1) % state.seats.length
}
