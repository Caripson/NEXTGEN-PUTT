/** NEXTGEN PUTT · Created by Johan Caripson
 * Independent of the physics state. One instanced draw during flight, one
 * at the cup. No render targets and no timers survive a shot or replay.
 */
import * as T from 'three'
import type { Point } from '../course/model'
import type { Motion } from '../replay/flight'
import type { CupOrbit } from './cup-orbit'
import { fireworks } from './fireworks'
import { wake } from './wake'
import { splash } from './splash'
import type { WaterEntry } from '../replay/immersion'

export function shotEffects() {
  const trail = wake(),
    spark = fireworks()
  const drops = splash()
  const group = new T.Group()
  group.add(trail.mesh, spark.mesh, drops.mesh)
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
  ) {
    trail.update(motion, head, camera, colour, height)
    spark.update(motion?.cup, cup, camera, height, orbit)
    drops.update(entry, camera, height)
    group.visible = trail.mesh.visible || spark.mesh.visible || drops.mesh.visible
  }
  return { group, update }
}
