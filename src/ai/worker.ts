import { compile } from '../course/geometry'
import type { Hole } from '../course/model'
import { Navigation } from './navigation'
import { plan, type Plan, type Request } from './planner'

export interface Job {
  token: number
  hole: Hole
  request: Request
}
export interface Reply {
  token: number
  result?: Plan
}
let cached: Navigation | undefined
let identity = ''
self.onmessage = (event: MessageEvent<Job>) => {
  const { token, hole, request } = event.data
  try {
    // Unsaved edits and independently imported files can reuse an ID and
    // revision. Never plan against another copy's geometry or weather.
    const key = JSON.stringify(hole)
    if (!cached || identity !== key) {
      cached = new Navigation(compile(hole))
      identity = key
    }
    const result = plan(cached, request, 790)
    self.postMessage({ token, result } satisfies Reply)
  } catch {
    self.postMessage({ token } satisfies Reply)
  }
}
