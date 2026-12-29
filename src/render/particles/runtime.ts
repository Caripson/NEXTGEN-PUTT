import { seeded } from '../../course/model'

export type ParticleMode = 'auto' | 'webgpu' | 'webgl' | 'off'
export type ParticleState =
  | 'idle'
  | 'probing'
  | 'ready'
  | 'active'
  | 'webgl'
  | 'unavailable'
  | 'software'
  | 'single'
  | 'lost'
  | 'slow'
  | 'low'
  | 'off'
export const capacity = 4096
export const stride = 8
export function particleSeeds(count: number) {
  const seeds = new Float32Array(count * 4),
    r = seeded(1914)
  for (let i = 0; i < seeds.length; i++) seeds[i] = r()
  return seeds
}
export interface AirFrame {
  seconds: number
  mode: number
  count: number
  meanX: number
  meanZ: number
  windX: number
  windZ: number
}
export interface Stream {
  /** Return immediately. Any device readback finishes on a later browser turn. */
  send(frame: AirFrame, read: (flight: Float32Array) => void): boolean
  destroy(): void
}
type Request = (
  hardwareOnly: boolean,
  onLose: () => void,
) => Promise<Stream | 'software' | 'unavailable'>
const start: Request = async (hardwareOnly, lose) => {
  if (!globalThis.navigator?.gpu) return 'unavailable'
  const { connect } = await import('./weather-gpu')
  return connect(hardwareOnly, lose)
}
// On this specific Metal driver, simultaneous ANGLE and WebGPU work
// coincided with GPU resets during course changes. Avoid opening a second
// device and perform the same wind field in the WebGL vertex shader.
// This is a local check. Do not retain, log or transmit renderer strings.
export function singleDevice(renderer: unknown) {
  return (
    typeof renderer === 'string' &&
    /ANGLE Metal Renderer: (?:AMD )?Radeon(?:\(TM\))? R9 M390\b/i.test(renderer)
  )
}
export function avoidDualDevice(gl: WebGLRenderingContext | WebGL2RenderingContext) {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    return !!ext && singleDevice(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
  } catch {
    return false
  }
}
const waiting = 1 / 24
const tolerance = 0.134
/** One optional WebGPU compute device for the lifetime of a 3D view.
 * The current frame never waits for a submission. A map that returns after
 * a seek, a course switch, or a more recent frame cannot touch the display. */
export class ParticleRuntime {
  state: ParticleState = 'idle'
  private generation = 0
  private stream?: Stream
  private mode?: ParticleMode
  private field?: Float32Array
  private previous?: AirFrame
  private available?: AirFrame
  private output?: Float32Array
  private batch = 0
  private newest = 0
  private late = 0
  private failures = 0
  private attempts = 0
  private failure?: 'lost' | 'slow'
  get dispatches() {
    return this.attempts
  }
  get completed() {
    return this.newest
  }
  constructor(
    private readonly request: Request = start,
    readonly single = false,
  ) {}
  configure(mode: ParticleMode, low: boolean, reduced: boolean) {
    // Only an explicit engine change may retry after a failed device.
    // Automatic quality changes and reduced motion can be short-lived.
    if (mode !== this.mode) this.failure = undefined
    const basic =
      mode === 'off' || reduced
        ? 'off'
        : low
          ? 'low'
          : mode === 'webgl'
            ? 'webgl'
            : this.single
              ? 'single'
              : this.failure
    if (
      mode === this.mode &&
      (basic ? basic === this.state : !['webgl', 'low', 'off', 'single'].includes(this.state))
    )
      return
    this.stop()
    this.mode = mode
    this.state = basic ?? 'idle'
  }
  /** A WebGL interruption can arrive before WebGPU reports device loss.
   * Invalidate outstanding transfers even while the adapter is opening. */
  interrupt() {
    if (this.stream || this.state === 'probing') this.fail('lost')
  }
  private fail(reason: 'lost' | 'slow') {
    this.stop()
    this.failure = this.state = reason
  }
  private begin() {
    const token = this.generation
    this.state = 'probing'
    const lose = () => {
      if (token !== this.generation) return
      this.fail('lost')
    }
    void this.request(this.mode === 'auto', lose)
      .then((stream) => {
        if (token !== this.generation) {
          if (typeof stream !== 'string') stream.destroy()
          return
        }
        if (typeof stream === 'string') this.state = stream
        else {
          this.stream = stream
          this.state = 'ready'
        }
      })
      .catch(lose)
  }
  private clear() {
    this.batch++
    this.field = this.output = undefined
    this.previous = this.available = undefined
    this.failures = this.late = 0
  }
  reset() {
    this.clear()
    if (this.stream) this.state = 'ready'
  }
  private stop() {
    this.generation++
    this.clear()
    this.stream?.destroy()
    this.stream = undefined
  }
  dispose() {
    this.stop()
    this.mode = undefined
    this.state = 'idle'
  }
  /** Return the render-time offset from the last valid position / velocity pair.
   * Only new frames write the display's typed array, never retained GPU views. */
  sample(
    frame: AirFrame,
    target: Float32Array,
    uploaded: (sample: Readonly<AirFrame>) => void,
  ): number | undefined {
    if (this.state === 'idle' && this.mode) this.begin()
    const gpu = this.stream
    if (!gpu || frame.count < 1 || frame.count > capacity || target.length < frame.count * stride)
      return
    const prev = this.previous
    if (
      prev &&
      (target !== this.field ||
        prev.mode !== frame.mode ||
        prev.count !== frame.count ||
        prev.meanX !== frame.meanX ||
        prev.meanZ !== frame.meanZ ||
        frame.seconds < prev.seconds - 0.0001 ||
        frame.seconds > prev.seconds + 0.55)
    )
      this.reset()
    this.field = target
    const last = this.previous
    if (!last || frame.seconds - last.seconds >= waiting - 0.0001) {
      const key = this.batch,
        id = this.attempts + 1
      try {
        const sent = gpu.send(frame, (result) => {
          if (key !== this.batch || id <= this.newest) return
          this.newest = id
          if (
            result.length !== frame.count * stride ||
            !Number.isFinite(result[0]) ||
            !Number.isFinite(result.at(-1))
          ) {
            this.fail('lost')
            return
          }
          // Detach from the mapped range before unmap(). Avoid any
          // extra copy on later display frames reusing this sample.
          this.output ??= new Float32Array(frame.count * stride)
          this.output.set(result)
          this.available = frame
        })
        if (sent) {
          this.attempts = id
          this.previous = frame
          this.failures = 0
        } else if (++this.failures > 45) {
          this.fail('slow')
          return
        }
      } catch {
        this.fail('lost')
        return
      }
    }
    if (!this.available || !this.output) return
    const lag = frame.seconds - this.available.seconds
    if (lag < -0.001 || lag > tolerance) {
      this.state = 'ready'
      if (++this.late > 18) {
        this.fail('slow')
      }
      return
    }
    this.late = 0
    if (this.displayed !== this.newest) {
      target.set(this.output)
      this.displayed = this.newest
      // Wind belongs to this completed batch even if a newer request is in flight.
      uploaded(this.available)
    }
    this.state = 'active'
    return lag
  }
  private displayed = 0
}
