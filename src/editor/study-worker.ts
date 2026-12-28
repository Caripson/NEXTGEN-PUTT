import { compile, type Course } from '../course/geometry'
import { studyShot, type StudyJob, type Answer } from './study'

let course: Course | undefined
self.onmessage = (event: MessageEvent<StudyJob>) => {
  const job = event.data
  try {
    if (job.hole) course = compile(job.hole)
    if (!course) throw Error('No trial course')
    const result = studyShot(course, job)
    self.postMessage({ id: job.id, result } satisfies Answer, { transfer: [result.clip.data.buffer] })
  } catch {
    self.postMessage({ id: job.id } satisfies Answer)
  }
}
