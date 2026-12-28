import type { Course } from '../course/geometry'
import type { StudyQuery } from './study'
import {
  cells,
  grid,
  probe,
  side,
  type Batch,
  type Cell,
  type Grid,
  type GridJob,
  type Plane,
  type Progress,
  type Scale,
} from './spread'

/** One short-lived worker, destroyed immediately on cancellation. Posting a
 * row at a time makes the cost visible without emitting 81 redraws. */
export class SpreadRun {
  readonly grid: Grid
  readonly batch: Batch
  values: Cell[] = []
  selected: number
  private worker?: Worker
  private disposed = false
  private timer = 0
  private frame = 0
  failed = false
  constructor(
    private c: Course,
    query: StudyQuery,
    plane: Plane,
    scale: Scale,
    private redraw: () => void,
  ) {
    this.grid = grid(query.shot, plane, scale)
    this.selected = this.grid.anchor
    this.batch = { ...query, commands: this.grid.commands }
  }
  get complete() {
    return this.values.length === cells
  }
  run() {
    if (this.disposed || this.worker || this.complete || this.frame) return
    try {
      const w = new Worker(new URL('./study-worker.ts', import.meta.url), { type: 'module' })
      this.worker = w
      w.onmessage = (event: MessageEvent<Progress>) => {
        if (w !== this.worker) return
        const { row, values } = event.data
        if (!values || row * side !== this.values.length || values.length !== side) {
          this.fallback()
          return
        }
        this.values.push(...values)
        if (this.complete) this.release()
        else this.watch()
        this.redraw()
      }
      w.onerror = (e) => {
        e.preventDefault()
        if (w === this.worker) this.fallback()
      }
      w.onmessageerror = () => {
        if (w === this.worker) this.fallback()
      }
      w.postMessage({ ...this.batch, hole: this.c.hole } satisfies GridJob)
      this.watch()
    } catch {
      this.fallback()
    }
  }
  private watch() {
    clearTimeout(this.timer)
    this.timer = self.setTimeout(() => this.fallback(), 12000)
  }
  private fallback() {
    this.release()
    if (this.disposed || this.frame || this.complete) return
    // Keep an interactive fallback if module workers are restricted.
    const advance = () => {
      if (this.disposed) return
      this.frame = 0
      const start = performance.now()
      try {
        do {
          const shot = this.batch.commands[this.values.length]
          this.values.push(probe(this.c, this.batch, shot))
        } while (!this.complete && performance.now() - start < 5)
        if (!this.complete) this.frame = requestAnimationFrame(advance)
      } catch {
        this.failed = true
      }
      this.redraw()
    }
    this.frame = requestAnimationFrame(advance)
  }
  private release() {
    clearTimeout(this.timer)
    this.worker?.terminate()
    this.worker = undefined
  }
  dispose() {
    this.disposed = true
    this.release()
    if (this.frame) cancelAnimationFrame(this.frame)
  }
}
