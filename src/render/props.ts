import type { Course } from '../course/geometry'
import { pondAt } from '../course/pond'
import { gardenLamp } from './objects/gardenLamp'
import { lantern, lampshade, harbourLamp } from './objects/lantern'
import * as T from 'three'
import { DEG, blend, clamp, offset, type Part, type Point } from '../course/model'
import { objects, type Collection } from '../course/objects'
import { hearths } from './objects/fire'
import { halos, type Lantern } from './objects/lamps'
import { Art, place, tint, type Paint } from './art'
import type { SceneTime } from './types'

import { beacon } from './objects/beacon'
import { moored } from './objects/steamer'
import { house } from './objects/boathouse'
export { house } from './objects/boathouse'
import { restingCamel } from './objects/camel'
import { lightTree } from './objects/lightTree'
import { Flowers } from './objects/blooms'
import { wildlife } from './objects/wildlife'
import { Windsocks } from './objects/windsock'
import { ObservationWheels } from './objects/wheel'
import { Mills } from './objects/mill'
import { yacht } from './coast'
import { plant } from './objects/plants'
import { terrain } from './objects/terrain'
import { landmark } from './objects/landmarks'
import { architecture } from './objects/architecture'
import { props } from './objects/details'
import { seaside } from './objects/seaside'
import { batches, local, buildKit, type Model } from './objects/kit'
type Random = () => number
import { Meadow } from './reeds'
import { Foliage } from './foliage'
import { palm } from './botany'
export { clump } from './botany'
export function bamboo(
  art: Art,
  p: Point,
  h: number,
  rnd: Random,
  far = false,
  hue: Paint = '#808f3f',
) {
  const yaw = rnd() * 360
  const end = offset(p, yaw, (rnd() - 0.5) * 0.24 * h, 0, h)
  const green = tint(hue, 0.43 + rnd() * 0.84)
  const width = Math.min(0.0225 * h, 0.186)
  art.beam(p, end, width, green, far ? 'cane' : 'culm')
  // Attach branching sprays at the upper nodes. A folded, tapered blade
  // catches light independently of the shadowed side of the stem.
  for (let i = 1; i < 12; i += far ? 3 : 1) {
    if (i <= 5 || rnd() >= 0.7) continue
    const q = blend(p, end, i / 12)
    const heading = yaw + i * 95
    const elbow = offset(q, heading + 28, h * 0.062, 0, h * 0.028)
    if (!far) art.beam(q, elbow, width * 0.142, green, 'taper')
    for (let j = 0; j < 6; j++) {
      const a = heading + j * 13
      const tip = offset(q, a, h * (0.1 + 0.08 * rnd()), 0, h * (0.12 - 0.19 * rnd()))
      const color = tint('#698f43', 0.52 + 0.67 * rnd())
      const root = far ? q : blend(q, elbow, j / 7)
      const mid = blend(root, tip, 0.518)
      const broad = 0.011 * h
      const left = offset(mid, a, 0, broad, 0.012 * h)
      if (far) art.tri(q, left, tip, color)
      else {
        const rib = offset(mid, a, 0, 0, 0.017 * h)
        const right = offset(mid, a, 0, -broad, 0.011 * h)
        art.quad(root, left, tip, rib, tint(color, 0.58), color)
        art.quad(root, rib, tip, right, tint(color, 0.71), tint(color, 1.28))
      }
    }
  }
  return end
}
export function boulder(art: Art, p: Point, size: number, rnd: Random, color: Paint = '#9c8573') {
  art.put(
    'clod',
    p,
    size * (0.85 + rnd() * 0.45),
    size * (0.6 + rnd() * 0.76),
    size * 0.86,
    tint(color, 0.7 + rnd() * 0.53),
    rnd() * 3,
    rnd() * 0.6,
    rnd() * 0.3,
  )
}
/** These palms sit on small tidal rocks below the main deck. */
export const tidalPalm = (p: Part) =>
  p.kind === 'decor' && p.decor === 'palm' && p.y < -0.65 && (!p.mount || p.mount === 'auto')
// New items automatically enter the renderer via the same collection as the shelf.
const builders: Record<Collection, (m: Model) => void> = {
  buildings: architecture,
  details: props,
  nature: plant,
  terrain,
  waterfront: seaside,
}
export function decor(parts: Part[], detail: boolean, lampMap?: T.Texture, course?: Course) {
  const group = new T.Group(),
    solid = new Art({
      box: 'teak',
      rod: 'bark',
      cane: 'bamboo',
      culm: 'bamboo',
      taper: 'bark',
      stone: 'rock',
      clod: 'rock',
      crown: 'leaves',
      cone: 'alloy',
      mesh: 'cloth',
    }),
    emissive = new Art(),
    paper = new Art()
  const kit = batches(detail)
  kit.fall.course = course
  kit.pennants.alpine = course?.hole.conditions.place === 'bled'
  const pads = new Art('cloth')
  const quality = detail ? (parts.length > 80 ? 'medium' : 'high') : 'low'
  const needles = new Foliage('spruce', quality)
  const blades = new Meadow('rush', quality)
  const fineBlooms =
    detail && parts.filter((p) => p.decor === 'flowers' || p.decor === 'wildflowers').length <= 32
  const flowers = new Flowers(fineBlooms)
  const sprays = new Foliage('spray', quality)
  const lights: Lantern[] = []
  const wings = new Mills()
  const wheels = new ObservationWheels()
  const windsocks = new Windsocks()
  const fronds = new Foliage('frond', quality)
  let cabins = 0
  let ferries = 0
  let palms = 0
  let landforms = 0
  for (const [index, p] of parts.entries()) {
    const larger =
      p.decor === 'cliff' ||
      p.decor === 'islet' ||
      p.decor === 'mesa' ||
      p.decor === 'stoneArch' ||
      p.decor === 'sphinx' ||
      p.decor === 'castle' ||
      p.decor === 'dune' ||
      p.decor === 'waterfall'
    const model = local(kit, p, detail && index < 36 && (!larger || landforms++ < 8)),
      rnd = model.rnd
    const h = p.height ?? 2,
      a = p.yaw * DEG
    switch (p.decor) {
      case 'lotus':
        if (course && pondAt(course, p)) seaside({ ...model, green: pads })
        else seaside(model)
        break
      case 'koi':
      case 'butterfly':
        break
      case 'palm':
        palm(solid, fronds, p, h, p.yaw, rnd, detail && palms++ < 12, kit.stem)
        break
      case 'pine':
        needles.fir(solid, p, h, index > 26)
        break
      case 'rock':
        boulder(solid, p, h, rnd)
        break
      case 'bamboo':
        sprays.tuft(place(p, 0, h * 0.36), h * 0.37, 5, 0xa9ceb3)
        sprays.tuft(place(p, 0, h * 0.63), h * 0.42, 4, 0xc0e4a6)
        for (let i = 0; i < 5; i++)
          bamboo(
            solid,
            offset(p, p.yaw + i * 72, h * 0.08),
            h * (0.76 + rnd() * 0.37),
            rnd,
            !model.detail,
            p.color,
          )
        break
      case 'reeds':
        blades.add(p, h, 0xd4eec2)
        blades.add(place(p, h * 0.157, 0, h * 0.18), h * 0.77, 0xe9f9af)
        break
      case 'wildflowers': {
        flowers.bed(p, h, rnd, p.color ?? '#ffbe24', fineBlooms ? 18 : 6, 0.344, p.yaw)
        blades.add(place(p, 0, -0.063 * h), h * 0.5, 0xa7cb68)
        sprays.tuft(p, h * 0.378, 4, 0xacc896)
        break
      }
      case 'flowers': {
        solid.put('box', place(p, 0, -h * 0.103), h * 0.88, h * 0.23, h * 1.02, '#a74e2d', a)
        solid.put('box', place(p, 0, -h * 0.011), h * 0.94, h * 0.065, h * 1.09, '#e2904c', a)
        solid.put('box', place(p, 0, h * 0.024), h * 0.8, h * 0.021, h * 0.96, '#58332d', a)
        if (fineBlooms) {
          for (const s of [-1, 1]) {
            model.box(kit.wood, 0, 0.026, s * 0.517, 0.927, 0.058, 0.081, '#bd6c39')
            model.box(kit.wood, s * 0.426, 0.026, 0, 0.076, 0.058, 2 * 0.517 - 0.081, '#c6753b')
            for (const v of [-1, 1]) {
              model.box(kit.metal, s * 0.413, -0.111, v * 0.48, 0.065, 0.201, 0.068, '#47372c')
              model.box(kit.metal, s * 0.413, -0.082, v * 0.512, 0.021, 0.022, 0.021, '#cf993d')
            }
          }
        }
        flowers.bed(
          place(p, 0, 0.024 * h),
          h,
          rnd,
          p.color ?? '#ff5064',
          fineBlooms ? 19 : 7,
          0.342,
          p.yaw,
        )
        sprays.tuft(place(p, 0, 0.025 * h), h * 0.58, 6, 0x89b266)
        break
      }
      case 'redHouse':
        house(
          kit.painted,
          p,
          h,
          p.yaw,
          p.color,
          model.detail && cabins++ < 8 ? kit : undefined,
          !!p.mirror,
        )
        break
      case 'gardenLight':
        lights.push(gardenLamp(model, paper))
        break
      case 'lantern':
        lights.push(
          course?.hole.conditions.place === 'lofoten' || course?.hole.conditions.place === 'waitomo'
            ? harbourLamp(model, paper)
            : lantern(model, paper),
        )
        break
      case 'buoy':
        solid.put('cone', place(p, 0, h * 0.4), h * 0.55, h * 0.94, h * 0.55, p.color ?? '#ee513e', a)
        solid.put('round', place(p, 0, h * 0.05), h * 0.665, h * 0.123, h * 0.665, '#3b2d32')
        solid.put('round', place(p, 0, h * 0.865), h * 0.114, h * 0.188, h * 0.114, '#302332')
        emissive.put('orb', place(p, 0, h * 0.975), h * 0.169, h * 0.135, h * 0.169, '#ffb631')
        solid.put('rod', place(p, 0, h * 0.18), h * 0.66, h * 0.16, h * 0.66, '#fff1c4', a)
        break
      case 'tower': {
        const center = beacon(model)
        lights.push({ center, size: 1.021 * h })
        break
      }
      case 'windmill': {
        wings.add(
          kit.stone,
          p,
          p.yaw,
          h * 0.804,
          p.color,
          model.detail && wings.count < 8,
          (p.speed ?? -18) * DEG,
          (p.phase ?? 35) * DEG,
        )
        break
      }
      case 'windsock':
        windsocks.add(kit.metal, p, h, p.color)
        break
      case 'wheel': {
        const sign = p.mirror ? -1 : 1
        wheels.add(
          kit.metal,
          p,
          p.yaw,
          h,
          model.detail && wheels.count < 5,
          p.color,
          sign * (p.speed ?? 3),
          sign * (p.phase ?? 0),
        )
        break
      }
      case 'lightTree':
        lightTree(kit.metal, emissive, p, h, p.yaw, model.detail && index < 12, p.color, !!p.mirror)
        break
      case 'camel':
        restingCamel(kit.cloth, p, a, h, model.detail, !!p.mirror, p.color)
        break
      case 'steamer':
        moored(kit.painted, p, h, a, model.detail && ferries++ < 8, !!p.mirror, p.color)
        break
      case 'boat':
        yacht(kit.painted, p, p.yaw, h * 0.873, p.color ?? '#d94932')
        break
      default:
        if (p.decor && !landmark(model, emissive)) builders[objects[p.decor].group](model)
    }
  }
  buildKit(group, kit)
  const leaves = pads.build()
  if (leaves.children.length) {
    leaves.traverse((node) => {
      node.userData.pondPlant = true
    })
    group.add(leaves)
  }
  const lit = emissive.build(false, false)
  const shades = paper.build(false, false)
  const illuminated = { value: 0 }
  shades.traverse((o) => {
    if (o instanceof T.InstancedMesh) {
      const m = o.material as T.MeshBasicMaterial
      m.onBeforeCompile = (shader) => {
        shader.uniforms.lit = illuminated
        shader.vertexShader =
          'varying vec3 vLamp;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\n vLamp=position;',
          )
        shader.fragmentShader =
          'varying vec3 vLamp; uniform float lit;\n' +
          shader.fragmentShader.replace('#include <opaque_fragment>', lampshade)
      }
    }
  })
  group.add(needles.build(), blades.build(), flowers.build(), sprays.build())
  const animals = wildlife(group, parts, detail && parts.length <= 60, false, course)
  const kindle = hearths(
    group,
    parts.filter((p) => p.decor === 'fire'),
    detail,
  )
  const glows = lights.length ? halos(lights, lampMap) : undefined
  if (glows) group.add(glows.mesh)
  group.add(
    windsocks.build(),
    wheels.build(),
    wings.build(),
    solid.build(),
    lit,
    shades,
    fronds.build(),
  )
  return {
    group,
    update(t: SceneTime, brightness = 1) {
      const shade = course?.hole.conditions.place === 'kyoto' ? 0.2 : 0
      const amount = clamp((0.81 + shade - t.daylight) * 2.22 * brightness, 0, 1.55)
      illuminated.value = amount
      glows?.update(amount, t.seconds, t.reduced)
      kit.fall.update(t)
      kit.pennants.update(t)
      kindle?.(t)
      animals(t)
      lit.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.material.color.setScalar(0.38 + amount * 1.48)
      })
      wings.update(t.reduced ? 0 : t.seconds)
      windsocks.update(t)
      wheels.update(t.reduced ? 0 : t.seconds, amount)
    },
  }
}
