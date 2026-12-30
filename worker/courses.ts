import { compile, type Course } from '../src/course/geometry'
import { readCourse } from '../src/course/format'
import type { OriginalId } from '../src/course/model'
import aurora_pass from '../public/holes/aurora-pass.ngputt.json'
import cenote_dive from '../public/holes/cenote-dive.ngputt.json'
import crown_keep from '../public/holes/crown-keep.ngputt.json'
import heather_loop from '../public/holes/heather-loop.ngputt.json'
import jade_hollow from '../public/holes/jade-hollow.ngputt.json'
import kinderdijk from '../public/holes/kinderdijk.ngputt.json'
import krabi from '../public/holes/krabi.ngputt.json'
import kyoto from '../public/holes/kyoto.ngputt.json'
import madeira from '../public/holes/madeira.ngputt.json'
import neon_cascade from '../public/holes/neon-cascade.ngputt.json'
import sands_of_time from '../public/holes/sands-of-time.ngputt.json'
import singapore from '../public/holes/singapore.ngputt.json'
import stockholm from '../public/holes/stockholm.ngputt.json'
import sugarloaf from '../public/holes/sugarloaf.ngputt.json'
import sun_vault from '../public/holes/sun-vault.ngputt.json'
import tylosand from '../public/holes/tylosand.ngputt.json'
import vik from '../public/holes/vik.ngputt.json'
import wadi from '../public/holes/wadi.ngputt.json'

const files = {
  'aurora-pass': aurora_pass,
  'cenote-dive': cenote_dive,
  'crown-keep': crown_keep,
  'heather-loop': heather_loop,
  'jade-hollow': jade_hollow,
  kinderdijk: kinderdijk,
  krabi: krabi,
  kyoto: kyoto,
  madeira: madeira,
  'neon-cascade': neon_cascade,
  'sands-of-time': sands_of_time,
  singapore: singapore,
  stockholm: stockholm,
  sugarloaf: sugarloaf,
  'sun-vault': sun_vault,
  tylosand: tylosand,
  vik: vik,
  wadi: wadi,
} satisfies Record<OriginalId, unknown>

// Only bundled originals can be played. No client-supplied geometry, scores,
// ball positions or URLs enter the worker. Cache the most recent layouts.
const cache = new Map<OriginalId, Course>()
export function layout(id: OriginalId) {
  const previous = cache.get(id)
  if (previous) return previous
  const hole = readCourse(JSON.stringify(files[id])).holes[0]
  if (hole.id !== id) throw new Error('Invalid original')
  const course = compile(hole)
  if (cache.size >= 4) cache.delete(cache.keys().next().value!)
  cache.set(id, course)
  return course
}
