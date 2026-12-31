import { originalIds, type OriginalId } from '../course/model'
import { colors, validAvatar } from '../rules/styles'
import type { Player, Round, Seat } from '../rules/match'
import type { Shot } from '../simulation/physics'
import { HZ } from '../simulation/world'
import type { MatchLength, ResultAction, Series } from './series'

export { avatarCount } from '../rules/styles'
export const seatsPerRoom = 8
export const codeLength = 6
export const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const cleanCode = (code: string) => code.replace(/[\s-]/g, '').toUpperCase()
export const validCode = (code: unknown): code is string =>
  typeof code === 'string' && code.length === codeLength && [...code].every((c) => alphabet.includes(c))
export const validCourse = (id: unknown): id is OriginalId => originalIds.some((key) => id === key)

export interface Profile {
  name: string
  avatar: number
  /** A palette colour. Older clients and rooms omit it. */
  color?: string
}
export function displayName(name: string) {
  return name
    .normalize('NFC')
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .replace(/\s+/gu, ' ')
    .trim()
}
export function readProfile(input: unknown): Profile | undefined {
  if (!input || typeof input !== 'object') return
  const { name, avatar, color } = input as Profile
  if (typeof name !== 'string' || !validAvatar(avatar)) return
  if (color !== undefined && !colors.includes(color)) return
  const clean = displayName(name)
  if (clean.length > 18 || !/[\p{L}\p{N}]/u.test(clean)) return
  return { name: clean, avatar, ...(color !== undefined && { color }) }
}
/** One cover per profile, independent of the seat or who tees off first. */
export function golfer({ name, avatar, color = colors[0] }: Profile): Player {
  return { name, avatar, color, pattern: color === colors[0] ? 'classic' : 'stripe' }
}

export function readShot(input: unknown): Shot | undefined {
  if (!input || typeof input !== 'object') return
  const { yaw, power, tick } = input as Shot
  if (
    !Number.isFinite(yaw) ||
    Math.abs(yaw) > 360 ||
    !Number.isFinite(power) ||
    power <= 0 ||
    power > 1 ||
    !Number.isInteger(tick) ||
    tick < 0 ||
    tick > 60 * 60 * HZ
  )
    return
  return { yaw, power, tick }
}

/** The server decides the lie, stroke counts, order and finish. Only the
 * command is simulated again by the browser for the animation. */
export interface MatchState {
  id: string
  seed: number
  turn: number
  serial: number
  stage: 'ready' | 'final'
  seats: Seat[]
}
export function installState(r: Round, state: MatchState) {
  r.id = state.id
  r.seed = state.seed
  r.turn = state.turn
  r.serial = state.serial
  r.stage = state.stage
  r.seats = structuredClone(state.seats)
  r.tick = 0
  delete r.pending
  r.scores = r.seats.map(({ strokes, max }) => (state.stage === 'final' ? [{ strokes, max }] : []))
}

export interface Member extends Profile {
  connected: boolean
  ready: boolean
  left: boolean
  departed?: boolean
}
export interface Table {
  code: string
  kind: 'private' | 'random'
  hole: OriginalId
  players: Member[]
  you: number
  match?: MatchState
  length?: MatchLength
  series?: Series
}

export type Command =
  | { type: 'hello'; token?: string; code?: string; rounds?: boolean }
  | { type: 'ping' | 'leave' | 'start' }
  | { type: 'queue'; profile: Profile }
  | { type: 'create'; profile: Profile; hole: OriginalId; length?: MatchLength }
  | { type: 'join'; profile: Profile; code: string }
  | { type: 'ready'; match: string }
  | { type: 'shoot'; match: string; serial: number; shot: Shot }
  | ResultAction
export type Failure =
  'profile' | 'missing' | 'full' | 'started' | 'host' | 'waiting' | 'turn' | 'invalid' | 'busy'
export type Exit = 'left' | 'expired' | 'opponent' | 'notFound'
export type Update =
  | { type: 'hello'; token: string; resumed?: boolean }
  | { type: 'pong' }
  | { type: 'presence'; online: number; waiting: number }
  | { type: 'queued' }
  | { type: 'table'; table: Table }
  | { type: 'stroke'; table: Table; shot: Shot }
  | { type: 'closed'; reason: Exit }
  | { type: 'error'; reason: Failure }

export const allReady = (players: Member[]) =>
  players.every((player) => player.left || (player.connected && player.ready))
