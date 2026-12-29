import {
  DEG,
  normalAngle,
  clamp,
  type SkyMode,
  type Panorama,
  type Sky,
  type Conditions,
} from '../course/model'
import { HZ, daylightAt, shotSeed, windAt } from '../simulation/world'

export const lightingChoices = ['day', 'gold', 'moon', 'polar', 'meteor'] as const
export type LightingChoice = (typeof lightingChoices)[number]
export function dial(x: number, y: number) {
  if (!Number.isFinite(x + y) || Math.hypot(x, y) < 0.112) return undefined
  return Math.round(Math.atan2(x, -y) / DEG)
}
export function azimuth(env: Conditions, value: number | undefined) {
  const sky = {
    mode: 'local' as const,
    ...env.sky,
    azimuth: value === undefined ? undefined : clamp(value, -180, 180),
  }
  return sky.mode === 'local' && sky.azimuth === undefined && !sky.panorama ? undefined : sky
}

/** Temporary conditions for a single camera and the first playtest stroke.
 * The view clock and camera never become part of a saved hole. All changes
 * are committed together, so one Undo restores the previous environment. */
export class SkyStudio {
  framing?: { shotHeight: number; offsetX: number; offsetY: number }
  edited: Conditions
  compare = false
  running: boolean
  rate = 1
  seconds = 0
  private previous: Conditions[] = []
  private future: Conditions[] = []
  private hold?: Conditions
  constructor(
    readonly original: Conditions,
    readonly seed: number,
    readonly direct: boolean,
    reduced = false,
  ) {
    this.edited = original
    this.running = !reduced
  }
  get changed() {
    return JSON.stringify(this.edited) !== JSON.stringify(this.original)
  }
  get canUndo() {
    return this.previous.length > 0
  }
  get canRedo() {
    return this.future.length > 0
  }
  get visible() {
    return this.compare ? this.original : this.edited
  }
  private remember(old: Conditions) {
    if (JSON.stringify(old) === JSON.stringify(this.edited)) return
    this.previous.push(old)
    if (this.previous.length > 64) this.previous.shift()
    this.future = []
  }
  begin() {
    this.release()
    this.hold = this.edited
  }
  release(cancel = false) {
    if (!this.hold) return
    if (cancel) this.edited = this.hold
    else this.remember(this.hold)
    this.hold = undefined
  }
  undo() {
    this.release()
    const before = this.previous.pop()
    if (!before) return
    this.compare = false
    this.future.push(this.edited)
    this.edited = before
  }
  redo() {
    this.release()
    const after = this.future.pop()
    if (!after) return
    this.compare = false
    this.previous.push(this.edited)
    this.edited = after
  }
  set(
    diff: Partial<
      Pick<
        Conditions,
        'wind' | 'bearing' | 'gust' | 'lights' | 'cycle' | 'sky' | 'weather' | 'daylight'
      >
    >,
  ) {
    this.compare = false
    const old = this.edited
    this.edited = { ...old, ...diff }
    if (!this.hold) this.remember(old)
  }
  reset() {
    this.release()
    this.compare = false
    const old = this.edited
    this.edited = this.original
    this.remember(old)
  }
  get preset() {
    const mode = this.edited.sky?.mode ?? 'local'
    if (mode !== 'local') return mode
    return this.edited.daylight >= 0.7 ? 'day' : 'gold'
  }
  panorama(value?: Panorama) {
    const sky: Sky = { mode: 'local', ...this.edited.sky }
    if (value) sky.panorama = value
    else delete sky.panorama
    this.set({
      sky: sky.mode === 'local' && sky.azimuth === undefined && !sky.panorama ? undefined : sky,
    })
  }
  choose(choice: LightingChoice, heading: number) {
    const mode: SkyMode = choice === 'day' || choice === 'gold' ? 'local' : choice
    const { sky: old } = this.edited
    const position = normalAngle(Math.round(heading) + 7)
    const sky: Sky = { mode, azimuth: old?.azimuth ?? position }
    if (old?.panorama) sky.panorama = old.panorama
    if (mode !== 'local')
      sky.phase = old?.phase ?? (choice === 'meteor' ? 0.167 : choice === 'polar' ? 0.35 : 0.5)
    this.set({
      sky,
      daylight: choice === 'day' ? 0.97 : choice === 'gold' ? 0.51 : 0.081,
      cycle: false,
    })
    this.seconds = 0
  }
  get sample() {
    const env = this.visible
    const tick = Math.round(this.seconds * HZ)
    const seconds = tick / HZ
    return {
      ambience: env,
      seconds,
      tick,
      wind: windAt(env, shotSeed(this.seed, 0, 0), tick),
      daylight: daylightAt(env, seconds),
    }
  }
  seek(seconds: number) {
    this.running = false
    this.seconds = clamp(seconds, 0, 132)
  }
  play() {
    if (this.seconds >= 132) this.seconds = 0
    this.running = !this.running
  }
  advance(dt: number) {
    if (!this.running) return false
    const before = Math.floor(this.seconds * 8)
    this.seconds = Math.min(132, this.seconds + dt * this.rate)
    if (this.seconds >= 132) this.running = false
    return !this.running || Math.floor(this.seconds * 8) !== before
  }
}
