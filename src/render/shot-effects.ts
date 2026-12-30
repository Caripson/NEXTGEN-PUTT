/** NEXTGEN PUTT · Created by Johan Caripson
 * One optional batch per visible effect. No render targets and no timers
 * survive a shot or replay.
 */
import * as T from 'three'
import type { Point } from '../course/model'
import type { Motion } from '../replay/flight'
import type { CupOrbit } from './cup-orbit'
import { shows } from './particles/festival'
import { fireworks } from './fireworks'
import { wake } from './wake'
import { splash } from './splash'
import { fragments } from './particles/fragments'
import type { Course } from '../course/geometry'
import type { WaterEntry } from '../replay/immersion'

export function shotEffects() {
  const trail = wake(),
    spark = fireworks()
  const drops = splash(),
    debris = fragments()
  const group = new T.Group()
  group.add(trail.mesh, spark.mesh, drops.mesh, debris.mesh)
  group.visible = false
  function update(
    motion: Motion | undefined,
    head: Point,
    cup: Point,
    camera: T.PerspectiveCamera,
    colour: string,
    height: number,
    orbit?: CupOrbit,
    entry?: WaterEntry,
    course?: Course,
    daylight = 1,
    show = shows[course?.hole.conditions.place ?? 'krabi'],
    wind?: T.Vector2,
  ) {
    trail.update(motion, head, camera, colour, height, show)
    spark.update(motion?.cup, cup, camera, height, orbit, show)
    drops.update(entry, camera, height, wind)
    debris.update(motion, course, daylight, camera, height)
    group.visible =
      trail.mesh.visible || spark.mesh.visible || drops.mesh.visible || debris.mesh.visible
  }
  return { group, update }
}
