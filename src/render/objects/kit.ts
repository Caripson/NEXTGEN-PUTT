import * as T from 'three'
import { DEG, offset, seeded, type Part, type Point } from '../../course/model'
import { Art, type Paint } from '../art'
import { Foliage } from '../foliage'
import { Pennants } from './pennant'
import { Cascades } from './cascade'
import { Glacier } from './ice'
import { Boughs } from './boughs'
import { Relief } from '../relief'

/** One shared set of instance batches per course, not a draw call per brick. */
export function batches(detail: boolean) {
  return {
    stone: new Art({
      clod: 'rock',
      block: 'rock',
      stone: 'rock',
      box: 'masonry',
      taper: 'masonry',
      round: 'masonry',
      hex: 'basalt',
      mesh: 'masonry',
    }),
    broadleaf: new Foliage('jungle', detail ? 'high' : 'low'),
    sakura: new Foliage('sakura', detail ? 'high' : 'low'),
    skyline: new Art('city'),
    limestone: new Art('limestone'),
    basalt: new Art('basalt'),
    court: new Art('garden'),
    ashlar: new Art('ashlar'),
    flowstone: new Art('flowstone'),
    autumn: new Foliage('spruce', detail ? 'high' : 'low', true),
    chamber: new Art('chamber'),
    pennants: new Pennants(),
    metal: new Art('alloy'),
    wood: new Art('teak'),
    stem: new Art('bark'),
    boughs: new Boughs(),
    filament: new Art('filament'),
    crystal: new Art('quartz'),
    ice: new Glacier(),
    snow: new Art('snow'),
    glass: new Art('glass'),
    pane: new Art('pane'),
    siding: new Art('siding'),
    tile: new Art('tile'),
    cloth: new Art('cloth'),
    leaves: new Art('blade'),
    green: new Art({ crown: 'leaves', block: 'hedge', rod: 'bark', taper: 'bark', mesh: 'cloth' }),
    painted: new Art('paint'),
    sand: new Art('sand'),
    fall: new Cascades(),
    hearth: new Art({ clod: 'firestone', rod: 'cinders', round: 'basalt', stone: 'cinders' }),
    canyon: new Relief(detail ? 'medium' : 'low'),
    land: new Relief(detail ? 'medium' : 'low'),
  }
}
export type Batches = ReturnType<typeof batches>
export function buildKit(group: T.Group, kit: Batches) {
  for (const batch of Object.values(kit)) {
    const obj =
      batch instanceof Relief ? batch.build(batch === kit.canyon ? 'sandstone' : 'rock') : batch.build()
    if (obj.children.length || obj instanceof T.Mesh) group.add(obj)
  }
}
export function local(kit: Batches, p: Part, detail: boolean) {
  const h = p.height ?? 2,
    a = p.yaw * DEG
  const flip = p.mirror ? -1 : 1
  const at = (x: number, y: number, z: number) => offset(p, p.yaw, z * h, x * h * flip, y * h)
  const box = (
    art: Art,
    x: number,
    y: number,
    z: number,
    w: number,
    t: number,
    d: number,
    c: Paint,
    rx = 0,
    rz = 0,
    yaw = 0,
  ) => art.put('box', at(x, y, z), h * w, h * t, h * d, c, a + yaw * flip, rx, rz * flip)
  const solid = (
    art: Art,
    shape: Parameters<Art['put']>[0],
    x: number,
    y: number,
    z: number,
    w: number,
    t: number,
    d: number,
    c: Paint,
    rx = 0,
    rz = 0,
    yaw = 0,
  ) => art.put(shape, at(x, y, z), h * w, h * t, h * d, c, a + yaw * flip, rx, rz * flip)
  const beam = (
    art: Art,
    v: Point,
    w: Point,
    r: number,
    c: Paint,
    kind: Parameters<Art['put']>[0] = 'rod',
  ) => art.beam(v, w, r * h, c, kind)
  // A tree does not change shape when a neighbouring object is deleted.
  const rnd = seeded(Array.from(p.id).reduce((n, s) => Math.imul(n, 31) + s.charCodeAt(0), 771))
  return { p, h, a, rnd, detail, at, box, solid, beam, ...kit }
}
export type Model = ReturnType<typeof local>
