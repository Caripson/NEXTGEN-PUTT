import { landfall, localEvents, type Impact } from './immersion'
import { phaseAt, type Course } from '../course/geometry'
import { blend, clamp, distance, mix, point, surfaces, type Hole, type Point } from '../course/model'
import { active, createRound, current, type Mode, type Player, type Round } from '../rules/match'
import { linger, type Reel } from './reels'
import {
  atRest,
  nextLie,
  type Ball,
  type Outcome,
  type PhysicsEvent,
  type Rotation,
  type Shot,
  type Simulation,
} from '../simulation/physics'
import { DT, HZ, daylightAt, shotSeed, windAt } from '../simulation/world'

/** One frame per physics tick. Extra channels store the actual angles of moving parts. */
const BASE = 18
export interface Clip {
  id: string
  roundId: string
  serial: number
  mode?: Mode
  holeIndex?: number
  completed?: boolean
  recorded: number
  hole: Hole
  flag: number
  player: Player
  stroke: number
  from: Ball
  shot: Shot
  seed: number
  seconds: number
  outcome: Outcome
  remaining: number
  length: number
  stride: number
  data: Float32Array
  events: PhysicsEvent[]
  impact?: Impact
  favorite: boolean
}
export class Recorder {
  private frames: number[] = []
  private stride: number
  private last = -1
  private impact?: Impact
  private base
  constructor(
    private c: Course,
    r: Round,
    s: Simulation,
    flag: number,
  ) {
    const p = r.pending!
    this.stride = BASE + c.movers.length
    this.base = {
      id: r.id + '-' + p.serial,
      roundId: r.id,
      serial: p.serial,
      mode: r.mode,
      holeIndex: r.index,
      hole: structuredClone(c.hole),
      flag,
      player: { ...current(r) },
      stroke: active(r).strokes + 1,
      from: structuredClone(p.from),
      shot: { ...p.shot },
      seed: p.seed,
      seconds: p.seconds,
    }
    this.append(s)
  }
  append(s: Simulation) {
    if (s.age === this.last) return
    if (s.age !== this.last + 1) throw Error('Missing replay sample')
    this.last = s.age
    this.impact ??= landfall(this.c, s)
    const b = s.ball,
      h = this.c.hole.conditions
    const wind = windAt(h, s.seed, s.tick)
    this.frames.push(
      b.x,
      b.y,
      b.z,
      ...b.q,
      b.vx,
      b.vy,
      b.vz,
      b.ground ? 1 : 0,
      surfaces.indexOf(b.surface),
      b.shelter,
      wind.x,
      wind.z,
      wind.speed,
      wind.bearing,
      daylightAt(h, this.base.seconds + s.age * DT),
    )
    for (const p of this.c.movers) this.frames.push(phaseAt(p, s.tick * DT))
  }
  finish(s: Simulation): Clip {
    this.append(s)
    return {
      ...this.base,
      recorded: Date.now(),
      outcome: s.outcome,
      remaining: distance(nextLie(s), this.c.cup),
      stride: this.stride,
      length: s.age,
      data: Float32Array.from(this.frames),
      events: structuredClone(localEvents(s, this.impact)),
      ...(this.impact && s.outcome === 'water' ? { impact: this.impact } : {}),
      favorite: false,
    }
  }
}
/** A hard putt turns through more than 75 degrees per tick. Interpolate
 * along the rotation arc so each fraction of a tick covers the same
 * fraction of the distance rolled. A quaternion and its negative coincide. */
function turn(ball: Ball, from: Rotation, to: Rotation, t: number) {
  const [x, y, z, w] = from
  const [u, v, s, r] = to
  const dot = x * u + y * v + z * s + w * r
  const sign = dot < 0 ? -1 : 1
  let left = 1 - t,
    right = t,
    spin = 2 * HZ * sign
  if (Math.abs(dot) < 0.99999) {
    const angle = Math.acos(Math.abs(dot))
    const scale = 1 / Math.sin(angle)
    left = Math.sin(left * angle) * scale
    right = Math.sin(right * angle) * scale
    spin *= angle * scale
  }
  const q = ball.q
  for (let k = 0; k < 4; k++) q[k] = left * from[k] + sign * right * to[k]
  const length = Math.hypot(...q) || 1
  for (let k = 0; k < 4; k++) q[k] /= length
  // Vector part of to * conjugate(from). Recover the actual angular
  // velocity for the shutter even when a replay starts in mid-air.
  ball.omegaX = spin * (u * w - r * x - v * z + s * y)
  ball.omegaY = spin * (v * w - r * y - s * x + u * z)
  ball.omegaZ = spin * (s * w - r * z - u * y + v * x)
}

/** Present a live stroke on the same fractional clock as a replay. */
export function interpolateBall(a: Ball, b: Ball, t: number): Ball {
  const ball = atRest(blend(a, b, t))
  turn(ball, a.q, b.q, t)
  ball.vx = mix(a.vx, b.vx, t)
  ball.vy = mix(a.vy, b.vy, t)
  ball.vz = mix(a.vz, b.vz, t)
  const state = t < 1 ? a : b
  // Only an interval supported at both ends can follow a seam on the
  // deck. Keep the free path into a jump, a bounce or the cup.
  ball.ground = t === 0 || t === 1 ? state.ground : a.ground && b.ground
  ball.surface = state.surface
  ball.shelter = state.shelter
  return ball
}

/** Sample only the recording. */
export function sample(clip: Clip, frame: number) {
  const age = clamp(frame, 0, clip.length)
  const { data, stride } = clip
  const i = Math.floor(age),
    t = age - i,
    a = i * stride,
    b = Math.min(i + 1, clip.length) * stride
  const at = (k: number) => mix(data[a + k], data[b + k], t)
  const ball = atRest(point(at(0), at(1), at(2)))
  const orientation = (k: number): Rotation => [data[k + 3], data[k + 4], data[k + 5], data[k + 6]]
  turn(ball, orientation(a), orientation(b), t)
  ball.vx = at(7)
  ball.vy = at(8)
  ball.vz = at(9)
  ball.ground = !!data[a + 10] && (t === 0 || !!data[b + 10])
  ball.surface = surfaces[data[a + 11]]
  ball.shelter = at(12)
  const wind = { x: at(13), z: at(14), speed: at(15), bearing: at(16) }
  const phases = Array.from({ length: stride - BASE }, (_, j) => at(BASE + j))
  return {
    ball,
    time: {
      seconds: clip.seconds + age * DT,
      tick: clip.shot.tick + age,
      daylight: at(17),
      wind,
      phases,
    },
  }
}
export function trace(clip: Clip) {
  const out: Point[] = []
  for (let i = 0; i < clip.data.length; i += clip.stride)
    out.push(point(clip.data[i], clip.data[i + 1], clip.data[i + 2]))
  return out
}
export function highlight(clip: Clip) {
  const cup = clip.hole.parts.find((p) => p.kind === 'cup')!
  const length = distance(clip.from, cup)
  const banks = clip.events.filter((e) => e.kind === 'bank').length
  const jump = clip.events.some((e) => e.kind === 'land' && e.energy > 1.5)
  const rim = clip.events.filter((e) => e.kind === 'lip').length >= 2
  const sunk = clip.outcome === 'sunk',
    ace = sunk && clip.stroke === 1
  const rating =
    (ace ? 140 : sunk ? 75 : clip.outcome === 'stopped' ? 0 : -45) +
    Math.min(banks, 4) * 4 +
    (jump ? 14 : 0) +
    (rim ? 6 : 0) +
    Math.min(22, length) -
    (sunk ? 0 : Math.min(40, clip.remaining * 2))
  return { ace, sunk, banks, jump, rim, length, rating }
}
export class Playback {
  cursor = 0
  slow = false
  paused = false
  camera: 'cup' | 'shot' = 'cup'
  private event = 0
  private hold = 0
  constructor(
    readonly clip: Clip,
    readonly instant = false,
    readonly sequence?: { reel: Reel; index: number },
  ) {
    if (instant) this.seek(Math.max(0, clip.length - HZ * 2.35))
    else if (highlight(clip).length > 4) this.camera = 'shot'
  }
  get done() {
    return this.cursor >= this.clip.length
  }
  get rate() {
    return this.paused ? 0 : this.slow ? 0.33 : 1
  }
  get coast() {
    return this.hold
  }
  get next() {
    const sequence = this.sequence
    return sequence && sequence.index + 1 < sequence.reel.clips.length ? sequence.index + 1 : undefined
  }
  get advanceTo() {
    return !this.paused && this.done && this.hold >= linger ? this.next : undefined
  }
  get state() {
    return sample(this.clip, this.cursor)
  }
  seek(frame: number) {
    this.cursor = clamp(frame, 0, this.clip.length)
    this.event = 0
    this.hold = 0
    while (
      this.event < this.clip.events.length &&
      this.clip.events[this.event].tick < this.clip.shot.tick + this.cursor
    )
      this.event++
  }
  toggle() {
    if (this.done) {
      this.seek(0)
      this.paused = false
    } else this.paused = !this.paused
  }
  advance(dt: number, emit: (event: PhysicsEvent) => void) {
    if (this.paused) return false
    this.cursor = Math.min(this.clip.length, this.cursor + dt * HZ * this.rate)
    while (
      this.event < this.clip.events.length &&
      this.clip.events[this.event].tick <= this.clip.shot.tick + this.cursor
    )
      emit(this.clip.events[this.event++])
    if (this.done) this.hold += dt
    return this.instant && this.hold > 0.47
  }
}
/** XOR in shotSeed is its own inverse. A fresh solo session sees the exact stored wind. */
export function challengeRound(c: Course, clip: Clip, name: string) {
  const r = createRound(
    'challenge',
    [clip.hole],
    [{ name, color: clip.player.color, pattern: clip.player.pattern, avatar: clip.player.avatar }],
    c,
    shotSeed(clip.seed, 0, 0),
  )
  active(r).ball = structuredClone(clip.from)
  r.seconds = clip.seconds
  r.tick = clip.shot.tick
  return r
}
