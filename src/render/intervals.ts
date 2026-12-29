import type { Place } from '../course/model'
import type { Detail, Quality } from './types'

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
