import { floorAt, planeY, type Course } from '../course/geometry'
import { SpreadRun } from './spreadRun'
import type { Area, Plane, Scale } from './spread'
import { clamp, direction, distance, normalAngle, type Point } from '../course/model'
import { sample } from '../replay/timeline'
import type { Shot } from '../simulation/physics'
import { HZ } from '../simulation/world'
import {
  firstLie,
  studyShot,
  type StudyJob,
  type StudyResult,
  type StudyTrack,
  type Answer,
  type Lie,
} from './study'

interface Previous {
  from: Lie
  track: StudyTrack
}
export interface LabSettings {
  seed: number
  command?: Shot
  reference?: StudyTrack
}

/** One worker and at most one in-flight request plus the latest change.
 * A fast swipe cannot queue obsolete simulations or draw a stale result. */
export class Lab {
  lie: Lie
  shot: Shot
  tab: 'tune' | 'data' | 'map' = 'tune'
  sweep?: SpreadRun
  target?: Area
  outside = false
  private plane: Plane = 'direction'
  private scale: Scale = 'regular'
  private worker?: Worker
  private sent = 0
  private version = 0
  private scheduled = 0
  private timeout = 0
  private disposed = false
  private fallback = false
  private refresh = 0
  history: Previous[] = []
  result?: StudyResult
  pending = false
  failed = false
  playing = false
  cursor = 0
  rate = 1
  constructor(
    readonly course: Course,
    readonly settings: LabSettings,
    private redraw: () => void,
  ) {
    this.lie = firstLie(course)
    this.shot = settings.command ?? { yaw: course.tee.yaw, power: 0.58, tick: HZ }
    this.schedule()
  }
  get state() {
    if (!this.result) return
    return sample(this.result.clip, this.cursor)
  }
  get ready() {
    return !this.pending && !this.failed && !!this.result
  }
  private schedule() {
    this.version++
    this.pending = true
    this.failed = false
    this.playing = false
    this.cursor = 0
    if (!this.scheduled && !this.sent) this.scheduled = requestAnimationFrame(() => this.dispatch())
    this.redraw()
  }
  private dispatch() {
    this.scheduled = 0
    if (this.disposed) return
    const job: StudyJob = {
      id: this.version,
      lie: this.lie,
      shot: this.shot,
      seed: this.settings.seed,
    }
    this.sent = job.id
    if (!this.fallback) {
      try {
        if (!this.worker) {
          this.worker = new Worker(new URL('./study-worker.ts', import.meta.url), { type: 'module' })
          this.worker.onmessage = (e: MessageEvent<Answer>) => this.receive(e.data)
          this.worker.onerror = (e) => {
            e.preventDefault()
            this.retryOnPage()
          }
          this.worker.onmessageerror = () => this.retryOnPage()
          job.hole = this.course.hole
        }
        this.worker.postMessage(job)
        this.timeout = self.setTimeout(() => this.retryOnPage(), 10000)
        return
      } catch {
        this.retryOnPage()
        return
      }
    }
    let result: StudyResult | undefined
    try {
      result = studyShot(this.course, job)
    } catch {
      /* A broken draft stays editable. */
    }
    this.receive({ id: job.id, result })
  }
  private retryOnPage() {
    if (this.disposed || this.fallback) return
    clearTimeout(this.timeout)
    this.worker?.terminate()
    this.worker = undefined
    this.fallback = true
    this.dispatch()
  }
  private receive({ id, result }: Answer) {
    if (this.disposed || id !== this.sent) return
    clearTimeout(this.timeout)
    this.sent = 0
    if (id !== this.version) {
      this.dispatch()
      return
    }
    this.pending = false
    this.failed = !result
    this.result = result
    this.redraw()
  }
  show(tab: Lab['tab']) {
    this.tab = tab
    this.outside = false
    if (tab === 'map' && !this.sweep) this.scan()
    else this.redraw()
  }
  scan(plane = this.plane, scale = this.scale) {
    this.sweep?.dispose()
    this.plane = plane
    this.scale = scale
    this.sweep = new SpreadRun(
      this.course,
      { lie: this.lie, shot: this.shot, seed: this.settings.seed },
      plane,
      scale,
      this.redraw,
    )
    this.sweep.run()
    this.redraw()
  }
  select(i: number) {
    const map = this.sweep
    if (!map || !map.grid.commands[i]) return
    map.selected = i
    this.set(map.grid.commands[i], true)
  }
  zone(p?: Point, radius = this.target?.radius ?? 1) {
    const floor = p && floorAt(this.course, p.x, p.z, p.y + 0.03)
    this.outside = !!p && (!floor || Math.abs(planeY(floor, p.x, p.z) - p.y) > 0.03)
    if (!this.outside) this.target = p ? { centre: p, radius: clamp(radius, 0.1, 5) } : undefined
    this.redraw()
  }
  private clearMap() {
    this.sweep?.dispose()
    this.sweep = undefined
    if (this.tab === 'map') this.tab = 'tune'
  }
  set(patch: Partial<Shot>, fromGrid = false) {
    const s = { ...this.shot, ...patch }
    if (!Object.values(s).every(Number.isFinite)) return
    if (Math.abs(s.yaw) > 180) s.yaw = normalAngle(s.yaw)
    s.power = clamp(s.power, 0.01, 1)
    s.tick = clamp(Math.round(s.tick), 0, 30 * HZ)
    if (s.yaw === this.shot.yaw && s.power === this.shot.power && s.tick === this.shot.tick) return
    if (!fromGrid) this.clearMap()
    this.shot = s
    if (!this.history.length) this.settings.command = s
    this.schedule()
  }
  seed(n: number) {
    if (this.history.length || !Number.isFinite(n)) return
    this.clearMap()
    this.settings.seed = clamp(Math.round(n), 0, 0xffffffff)
    this.schedule()
  }
  aim(p: Point) {
    if (distance(this.lie.ball, p) > 0.02)
      this.set({ yaw: Math.round(direction(this.lie.ball, p) * 100) / 100 })
  }
  toggleReference() {
    if (this.settings.reference) this.settings.reference = undefined
    else if (this.ready) this.settings.reference = this.result?.track
    this.redraw()
  }
  next() {
    const out = this.result
    if (!this.ready || !out || out.done) return
    this.clearMap()
    this.history.push({ from: this.lie, track: out.track })
    this.lie = out.next
    const { ball } = this.lie
    this.shot = {
      yaw: direction(ball, this.course.cup),
      power: clamp(0.171 * Math.sqrt(distance(ball, this.course.cup)), 0.035, 0.68),
      tick: HZ,
    }
    this.result = undefined
    this.schedule()
  }
  back(first = false) {
    const prev = first ? this.history[0] : this.history.at(-1)
    if (!prev) return
    this.clearMap()
    this.history.length = first ? 0 : this.history.length - 1
    this.lie = prev.from
    this.shot = { ...prev.track.shot }
    this.result = undefined
    this.schedule()
  }
  seek(n: number) {
    if (!this.ready || !Number.isFinite(n)) return
    this.playing = false
    this.cursor = clamp(n, 0, this.result!.clip.length)
    this.redraw()
  }
  switchSpeed() {
    this.rate = this.rate === 1 ? 0.25 : 1
    this.redraw()
  }
  play() {
    if (!this.ready) return
    if (this.cursor >= this.result!.clip.length) this.cursor = 0
    this.playing = !this.playing
    this.refresh = 0
    this.redraw()
  }
  pause() {
    if (!this.playing) return
    this.playing = false
    this.redraw()
  }
  advance(dt: number) {
    if (!this.playing || !this.result) return
    this.refresh += Math.min(0.075, dt)
    if (this.refresh < 1 / 36) return
    this.cursor = Math.min(this.result.clip.length, this.cursor + this.rate * HZ * this.refresh)
    this.refresh = 0
    if (this.cursor === this.result.clip.length) this.playing = false
    this.redraw()
  }
  dispose() {
    this.disposed = true
    this.clearMap()
    this.worker?.terminate()
    clearTimeout(this.timeout)
    cancelAnimationFrame(this.scheduled)
  }
}
