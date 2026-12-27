import { direction, distance, clamp } from '../course/model'
import type { Course } from '../course/geometry'
import { active, current, seedFor, type Round } from '../rules/match'
import type { Shot } from '../simulation/physics'
import { shotSeed } from '../simulation/world'
import type { Job, Reply } from './worker'
/** Keep expensive trial worlds off the UI thread, including imported courses. */
export class Opponent {
  private worker?: Worker
  private token = 0
  private timer?: number
  private deadline = 0
  private command?: Shot
  private thinking = false
  fast = false
  get preview() {
    return this.command
  }
  get planning() {
    return this.thinking
  }
  get waitingTick() {
    return this.deadline - 48
  }
  cancel() {
    this.token++
    this.command = undefined
    this.thinking = false
    window.clearTimeout(this.timer)
  }
  dispose() {
    this.cancel()
    this.worker?.terminate()
    this.worker = undefined
  }
  start(r: Round, c: Course, onAim: (yaw: number) => void) {
    const level = current(r).cpu
    if (!level || this.command || this.thinking || r.stage !== 'ready') return
    const token = ++this.token
    const ball = active(r).ball
    const earliest = (this.deadline = r.tick + 139)
    this.thinking = true
    const deliver = (shot?: Shot) => {
      if (token !== this.token || !this.thinking) return
      window.clearTimeout(this.timer)
      this.thinking = false
      const goal = c.cup
      this.command = shot ?? {
        yaw: distance(c.tee, ball) < 0.08 ? c.tee.yaw : direction(ball, goal),
        power: clamp(Math.sqrt(2.08 * distance(ball, goal) + 1.62) / 8.8, 0.12, 0.87),
        tick: earliest,
      }
      onAim(this.command.yaw)
    }
    const fail = () => {
      if (token !== this.token) return
      this.worker?.terminate()
      this.worker = undefined
      deliver()
    }
    try {
      this.worker ??= new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
      this.worker.onmessage = (message: MessageEvent<Reply>) => {
        const reply = message.data
        if (reply.token === token) deliver(reply.result?.shot)
      }
      this.worker.onerror = fail
      const request = {
        ball,
        level,
        seed: seedFor(r),
        earliest,
        person: r.turn,
        nextSeed: shotSeed(r.seed, r.index, active(r).strokes + 1),
      }
      this.timer = window.setTimeout(fail, 2800)
      this.worker.postMessage({ token, hole: c.hole, request } satisfies Job)
    } catch {
      fail()
    }
  }
  release(tick: number) {
    if (!this.command || this.command.tick > tick) return
    const shot = this.command
    this.cancel()
    return shot
  }
}
