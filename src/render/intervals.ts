import type { Place } from '../course/model'
import type { Detail, Quality } from './types'

/** Treat a long browser stall in an otherwise fluid game as an implicit
 * pause. Nothing was shown while the tab could not produce a frame. Keep
 * input, the ball, obstacles and the camera on the same presentation time.
 * This never alters measured frame times or steps in a recorded stroke. */
export class PresentationClock {
  private steady = 0
  private allowance = 0
  private cadence = 1 / 60

  reset() {
    this.steady = this.allowance = 0
    this.cadence = 1 / 60
  }

  advance(seconds: number) {
    if (seconds <= 0) {
      this.reset()
      return 0
    }
    if (seconds < 0.08) {
      // One interruption can span two frames with a short callback in
      // between. Require eight normal frames before allowing another pair.
      if (this.steady === 0) this.cadence = seconds
      else this.cadence += (seconds - this.cadence) * 0.2
      this.steady = Math.min(8, this.steady + 1)
      if (this.steady === 8) this.allowance = 2
    } else {
      this.steady = 0
      if (seconds >= 0.25 && this.allowance > 0) {
        this.allowance--
        return Math.max(1 / 120, Math.min(1 / 30, this.cadence))
      }
      // A sustained low frame rate must still advance a round normally.
      this.allowance = 0
    }
    return seconds
  }
}

export interface SceneSample {
  place: Place
  phase: 'ready' | 'moving'
  quality: Quality
  detail: Detail
  width: number
  height: number
  viewportWidth: number
  viewportHeight: number
  dpr: number
}
export type FrameSample = SceneSample & { ms: number }

/** Opt-in and session-local. A pause breaks the interval rather than adding
 * time spent outside play. Oldest samples are evicted in constant time. */
export class FrameIntervals {
  private ring: FrameSample[] = []
  private head = 0
  private previous?: { now: number; scene: SceneSample }

  constructor(private readonly capacity = 1800) {}
  interrupt() {
    this.previous = undefined
  }
  observe(now: number, scene: SceneSample) {
    // The completed interval describes the scene that was just rendered.
    const prev = this.previous
    this.previous = { now, scene }
    if (!prev || now <= prev.now) return
    this.ring[this.head] = { ...prev.scene, ms: now - prev.now }
    this.head = (this.head + 1) % this.capacity
  }
  report() {
    if (!this.ring.length) return
    const frames = this.ring.slice(this.head).concat(this.ring.slice(0, this.head))
    const times = frames.map((f) => f.ms).sort((a, b) => a - b)
    const n = times.length
    const mean = times.reduce((a, b) => a + b) / n
    return {
      format: 'ngputt.frame-intervals',
      version: 1,
      source: 'requestAnimationFrame',
      n,
      fps: 1000 / mean,
      mean,
      p95: times[Math.ceil(n * 0.95) - 1],
      worst: times[n - 1],
      frames,
    }
  }
}

/** A stable 30 Hz display or power-saving cap is itself within the mobile
 * target. Retain the current detail there, but still react to missed frames. */
export function underPressure(mean: number, steady30: number, count: number) {
  return mean > 29 && (mean > 35 || steady30 / count < 0.94)
}

/** Distinguish sustained sub-10 fps from a shader compilation, one
 * interrupted frame or the regular cadence of a power-saving display. */
export class CriticalFrames {
  private streak = 0
  observe(seconds: number) {
    this.streak = seconds >= 0.1 ? Math.min(5, this.streak + 1) : 0
    return this.streak === 5
  }
  reset() {
    this.streak = 0
  }
}

type Adjustment = 'emergency' | 'lower' | 'trim' | 'recover'

/** Cost of one picture, separate from the simulation clock. A single
 * program compilation or OS interruption must not blur the next putt.
 * An expensive shot can request one change, applied only once the ball
 * and camera settle. Stable capped 30 Hz displays keep their detail. */
export class AutoFrames {
  private stalls = new CriticalFrames()
  private pending?: Adjustment
  private samples = 0
  private totalMs = 0
  private steady30 = 0
  private late = 0
  private busy = 0
  private fast = 0
  private recoverAfter = 2

  reset() {
    this.stalls.reset()
    this.pending = undefined
    this.busy = this.fast = 0
    this.recoverAfter = 2
    this.clearWindow()
  }
  private clearWindow() {
    this.samples = this.totalMs = this.steady30 = this.late = 0
  }
  observe(dt: number, locked: boolean): Adjustment | undefined {
    if (dt <= 0) return
    if (this.stalls.observe(dt)) this.pending = 'emergency'
    this.totalMs += Math.min(68, dt * 1000)
    if (dt >= 0.031 && dt <= 0.036) this.steady30++
    if (dt >= 0.022) this.late++
    if (++this.samples === 48) {
      const ms = this.totalMs / this.samples
      const slow = underPressure(ms, this.steady30, this.samples)
      const busy = ms > 21.8 && this.late >= 17 && this.steady30 < 45
      this.busy = busy ? this.busy + 1 : 0
      this.fast = ms < 17.5 && this.late <= 2 ? this.fast + 1 : 0
      if (slow && this.pending !== 'emergency') this.pending = 'lower'
      else if (this.busy >= 2 && !this.pending) this.pending = 'trim'
      else if (this.fast >= this.recoverAfter && !locked && !this.pending) this.pending = 'recover'
      this.clearWindow()
    }
    if (locked || !this.pending) return
    const action = this.pending
    this.reset()
    // After lowering the resolution, demand several seconds of sustained
    // headroom before allocating a larger buffer. A view close to the
    // performance boundary otherwise keeps oscillating in sharpness.
    if (action !== 'recover') this.recoverAfter = 7
    return action
  }
}

/** Cap each quality separately. On a large desktop a DPR cap alone can
 * still leave Medium and Low drawing the same 4.3 million pixels as High.
 * Only the WebGL canvas is scaled. Camera input and UI stay in CSS pixels. */
export const resolutions = ['100', '85', '70', '60'] as const
export type Resolution = (typeof resolutions)[number]
const budget: Record<Detail, number> = { low: 1_440_000, medium: 2_670_000, high: 4_300_000 }
export function rasterScale(
  detail: Detail,
  requested: number,
  width: number,
  height: number,
  resolution: Resolution = '100',
) {
  // Cap first. Otherwise a 5K monitor could display exactly the same
  // image at 100%, 85% and 70%, even after an explicit user choice.
  const native = Math.min(requested, Math.sqrt(budget[detail] / Math.max(1, width * height)))
  return native * (Number(resolution) / 100)
}
export function automaticDetail(width: number, height: number, cores: number): Detail {
  return cores <= 4 || Math.min(width, height) < 720 ? 'medium' : 'high'
}

/** A slow scene may lower quality immediately. Recover one step at a time
 * only when a new hole would need a rebuild anyway. A string of good
 * frames avoids upgrading on a single lucky refresh or paused menu. */
export class Headroom {
  private stable = 0
  observe(smoothMs: number, elapsed: number) {
    this.stable = smoothMs < 18.4 && elapsed < 0.052 ? this.stable + 1 : 0
  }
  reset() {
    this.stable = 0
  }
  next(current: Detail, ceiling: Detail): Detail {
    if (this.stable < 240 || ceiling === 'low') return current
    if (current === 'low') return 'medium'
    if (current === 'medium' && ceiling === 'high') return 'high'
    return current
  }
}
