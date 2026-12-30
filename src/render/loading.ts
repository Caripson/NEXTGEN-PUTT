/** A frame request can be suspended while a browser switches surfaces or
 * presents native video. Keep the loader independent of that one callback. */
export function loadingFrame() {
  return new Promise<void>((resolve) => {
    const finish = () => {
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      resolve()
    }
    const timer = setTimeout(finish, 180)
    const frame = requestAnimationFrame(finish)
  })
}

/** Dynamic imports and Three's image loader have no AbortSignal. Only their
 * caller owns the live stage, so a late resolution cannot bind stale maps. */
export async function loadWithin<T>(work: Promise<T>, ms = 30000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Course resource timed out')), ms)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

export function softwareRenderer(gl: WebGLRenderingContext | WebGL2RenderingContext) {
  try {
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    return (
      !!info &&
      /SwiftShader|llvmpipe|softpipe|software rasterizer/i.test(
        gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
      )
    )
  } catch {
    return false
  }
}

/** A software GPU shares the CPU with the UI and other tabs. If it is
 * still drawing, keep processing input and physics but don't queue
 * another copy of the scene. The next draw uses the latest state. */
export class FrameQueue {
  private fence: WebGLSync | null = null
  private started = 0
  private resume = 0
  constructor(private gl: WebGL2RenderingContext) {}

  ready(now: number) {
    if (!this.fence) return now >= this.resume
    const elapsed = now - this.started
    if (elapsed < 5000 && this.gl.clientWaitSync(this.fence, 0, 0) === this.gl.TIMEOUT_EXPIRED)
      return false
    this.clear()
    // At single-digit frame rates a new full-scene command submitted
    // immediately can starve other contexts (including one restoring
    // programs). Give the browser a short gap to service those clients.
    if (elapsed > 100) {
      this.resume = now + Math.min(120, elapsed * 0.12)
      return false
    }
    return true
  }
  submitted(now: number) {
    this.fence = this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    this.started = now
    this.gl.flush()
  }
  clear() {
    if (this.fence && !this.gl.isContextLost()) this.gl.deleteSync(this.fence)
    this.fence = null
    this.resume = 0
  }
}

/** Separate the first, most expensive draws of two tabs on a driver prone
 * to resetting the device. Never hold up play for a suspended background
 * tab or for a browser that blocks access to origin-scoped locks. */
export async function isolatedFrame(submit: () => Promise<void>) {
  let entered = false
  try {
    if (navigator.locks) {
      return await navigator.locks.request(
        'ngputt.first-frame',
        { signal: AbortSignal.timeout(6000) },
        () => {
          entered = true
          return submit()
        },
      )
    }
  } catch (error) {
    if (entered) throw error
  }
  return submit()
}
