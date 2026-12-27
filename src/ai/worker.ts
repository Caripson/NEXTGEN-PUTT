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
self.onmessage = (event: MessageEvent<Job>) => {
  const { token, hole, request } = event.data
  try {
    if (!cached || cached.course.hole.id !== hole.id || cached.course.hole.revision !== hole.revision)
      cached = new Navigation(compile(hole))
    const result = plan(cached, request, 790)
    self.postMessage({ token, result } satisfies Reply)
  } catch {
    self.postMessage({ token } satisfies Reply)
  }
}
