import { compile, type Course } from '../course/geometry'
import { studyShot, type StudyJob, type Answer } from './study'

import { probe, side, type Progress, type GridJob } from './spread'

function map(job: GridJob) {
  try {
    const c = compile(job.hole)
    for (let row = 0; row < side; row++) {
      const values = job.commands.slice(row * side, (row + 1) * side).map((shot) => probe(c, job, shot))
      self.postMessage({ row, values } satisfies Progress)
    }
  } catch {
    self.postMessage({ row: -1 } satisfies Progress)
  }
}
let course: Course | undefined
self.onmessage = (event: MessageEvent<StudyJob | GridJob>) => {
  const job = event.data
  if ('commands' in job) return map(job)
  try {
    if (job.hole) course = compile(job.hole)
    if (!course) throw Error('No trial course')
    const result = studyShot(course, job)
    self.postMessage({ id: job.id, result } satisfies Answer, { transfer: [result.clip.data.buffer] })
  } catch {
    self.postMessage({ id: job.id } satisfies Answer)
  }
}
