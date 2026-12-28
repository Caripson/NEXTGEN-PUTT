import * as T from 'three'
import { DEG, blend, clamp, offset, type Part, type Point } from '../course/model'
import { objects, type Collection } from '../course/objects'
import { hearths } from './objects/fire'
import { halos, type Lantern } from './objects/lamps'
import { Art, place, tint, type Paint } from './art'
import type { SceneTime } from './types'

import { restingCamel } from './objects/camel'
import { lightTree } from './objects/lightTree'
import { ObservationWheels } from './objects/wheel'
import { Mills } from './objects/mill'
import { yacht } from './coast'
import { plant } from './objects/plants'
import { terrain } from './objects/terrain'
import { architecture } from './objects/architecture'
import { props } from './objects/details'
import { seaside } from './objects/seaside'
import { batches, local, buildKit, type Model, type Batches } from './objects/kit'
type Random = () => number
import { Meadow } from './reeds'
import { Foliage } from './foliage'
import { palm } from './botany'
export { clump } from './botany'
export function blossoms(art: Art, base: Point, n: number, spread: number, rnd: Random, color: Paint) {
  for (let i = 0; i < n; i++) {
    const p = offset(base, rnd() * 360, rnd() * spread, 0, rnd() * 0.17)
    art.put('leaf', p, 0.36, 0.25, 0.3, tint('#317749', 0.65 + rnd() * 0.62), rnd() * 3)
    const head = place(p, rnd() * 0.17 - 0.08, 0.13, rnd() * 0.17 - 0.08)
    for (let k = 0; k < 4; k++) {
      art.put(
        'leaf',
        offset(head, k * 90, 0.034),
        0.062,
        0.056,
        0.076,
        tint(color, 0.65 + rnd() * 0.66),
        k * 1.57,
      )
    }
    art.put('leaf', place(head, 0, 0.026), 0.043, 0.044, 0.043, '#ffb537')
  }
}
export function house(
  art: Art,
  p: Point,
  size: number,
  yaw = 0,
  color: Paint = '#ae3e31',
  finishes?: Pick<Batches, 'tile' | 'glass'>,
) {
  const at = (x: number, y: number, z: number) => offset(p, yaw, z * size, x * size, y * size)
  const box = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    c: Paint,
    rz = 0,
    batch = art,
  ) => batch.put('box', at(x, y, z), w * size, h * size, l * size, c, yaw * DEG, 0, rz)
  box(0, 0.35, 0, 1, 0.7, 1.42, color)
  for (const s of [-1, 1]) {
    box(s * 0.27, 0.84, 0, 0.67, 0.077, 1.59, '#363439', -s * 0.59)
    for (let i = 0; i < 6; i++) {
      const t = i * 0.092
      box(
        s * (t + 0.042),
        1.045 - 0.654 * t,
        0,
        0.122,
        0.033,
        1.602,
        tint('#534443', 1 - 0.035 * i),
        -s * 0.616,
        finishes?.tile,
      )
    }
    for (const z of [-0.803, 0.803]) box(s * 0.272, 0.847, z, 0.673, 0.064, 0.035, '#fff0d6', -s * 0.59)
    art.beam(at(s * 0.563, 0.611, -0.804), at(s * 0.563, 0.611, 0.804), size * 0.025, '#39382d')
    art.beam(at(s * 0.547, 0.61, 0.654), at(s * 0.54, 0.043, 0.654), size * 0.019, '#514942')
    for (const z of [-0.7, 0.7]) box(0.48 * s, 0.35, z, 0.063, 0.76, 0.072, '#fff2d6')
    const gable = s * 0.71
    art.tri(at(-0.5, 0.7, gable), at(0.5, 0.7, gable), at(0, 1.04, gable), color)
    box(0, 0.29, gable, 0.54, 0.58, 0.04, '#fff3db')
    box(0, 0.265, gable * 1.015, 0.47, 0.52, 0.047, '#58352f')
    box(0, 0.265, s * 0.753, 0.015, 0.52, 0.012, '#945041')
    for (const k of [-1, 1]) {
      art.beam(at(k * 0.21, 0.48, s * 0.756), at(k * 0.024, 0.07, s * 0.756), 0.02 * size, '#a96248')
      box(0.052 * k, 0.242, s * 0.771, 0.019, 0.063, 0.029, '#e1a34b')
    }
    for (let j = -5; j <= 5; j++) {
      box(0.502 * s, 0.35, j * 0.121, 0.018, 0.7, 0.013, tint(color, 0.73))
    }
    for (let j = 0; j < 3; j++) {
      const z = -0.456 + j * 0.45
      box(0.514 * s, 0.42, z, 0.023, 0.276, 0.24, '#fff6da')
      box(0.531 * s, 0.42, z, 0.02, 0.216, 0.184, '#213647', 0, finishes?.glass)
      box(0.542 * s, 0.464, z, 0.007, 0.128, 0.182, '#4e7581', 0, finishes?.glass)
      if (finishes) {
        box(0.557 * s, 0.286, z, 0.056, 0.016, 0.28, '#e1d3ac')
        box(0.527 * s, 0.561, z, 0.046, 0.017, 0.254, '#e1d3ac')
        for (const t of [-1, 1]) {
          box(0.535 * s, 0.424, z + t * 0.101, 0.023, 0.24, 0.013, '#fff5df')
          box(0.539 * s, 0.27, z + t * 0.084, 0.02, 0.034, 0.022, '#fff3d4')
        }
      }
      box(0.548 * s, 0.42, z, 0.012, 0.224, 0.014, '#ffe9c9')
      box(0.548 * s, 0.438, z, 0.012, 0.015, 0.187, '#ffe9c9')
      box(0.544 * s, 0.289, z, 0.067, 0.022, 0.271, '#fff6da')
    }
  }
  box(0.23, 1, 0.26, 0.12, 0.43, 0.13, '#883f34')
  box(0.23, 1.213, 0.26, 0.159, 0.052, 0.171, '#695754')
  box(0.23, 1.244, 0.26, 0.128, 0.018, 0.137, '#463635')
  box(0, 1.071, 0, 0.068, 0.056, 1.63, '#322c28')
}
export function bamboo(art: Art, p: Point, h: number, rnd: Random, far = false) {
  const yaw = rnd() * 360
  const end = offset(p, yaw, (rnd() - 0.5) * 0.24 * h, 0, h)
  const green = tint('#77904a', 0.43 + rnd() * 0.84)
  const width = Math.min(0.0225 * h, 0.186)
  const tip = blend(p, end, 0.744)
  art.beam(p, tip, width, green, 'taper')
  art.beam(tip, end, width * 0.735, tint(green, 1.138), 'taper')
  for (let i = 1; i < 12; i += far ? 3 : 1) {
    const q = blend(p, end, i / 12)
    art.beam(q, blend(p, end, i / 12 + 0.005), (1.068 - 0.025 * i) * width, tint(green, 0.43))
    if (!far)
      art.beam(q, blend(p, end, i / 12 - 0.0019), (1.092 - 0.025 * i) * width, tint('#c6cb82', 0.87))
    if (i > 5 && rnd() < 0.7) {
      for (let j = 0; j < 6; j++) {
        const a = yaw + i * 95 + j * 13
        const tip = offset(q, a, h * (0.1 + 0.08 * rnd()), 0, h * (0.12 - 0.19 * rnd()))
        art.tri(
          q,
          offset(blend(q, tip, 0.52), a, 0, h * 0.017, h * 0.023),
          tip,
          tint('#529343', 0.52 + 0.67 * rnd()),
        )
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
export function decor(parts: Part[], detail: boolean, lampMap?: T.Texture) {
  const group = new T.Group(),
    solid = new Art({
      box: 'teak',
      rod: 'bark',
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
  const quality = detail ? (parts.length > 80 ? 'medium' : 'high') : 'low'
  const needles = new Foliage('spruce', quality)
  const blades = new Meadow('rush', quality)
  const flowers = new Foliage('bougainvillea', quality)
  const sprays = new Foliage('spray', quality)
  const lights: Lantern[] = []
  const wings = new Mills()
  const wheels = new ObservationWheels()
  const fronds = new Foliage('frond', quality)
  let palms = 0
  let landforms = 0
  for (const [index, p] of parts.entries()) {
    const larger =
      p.decor === 'cliff' || p.decor === 'islet' || p.decor === 'mesa' || p.decor === 'stoneArch'
    const model = local(kit, p, detail && index < 36 && (!larger || landforms++ < 8)),
      rnd = model.rnd
    const h = p.height ?? 2,
      a = p.yaw * DEG
    switch (p.decor) {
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
          bamboo(solid, offset(p, i * 72, h * 0.08), h * (0.76 + rnd() * 0.37), rnd, !model.detail)
        break
      case 'reeds':
        blades.add(p, h, 0xd4eec2)
        blades.add(place(p, h * 0.157, 0, h * 0.18), h * 0.77, 0xe9f9af)
        break
      case 'flowers': {
        solid.put('box', place(p, 0, -h * 0.103), h * 0.88, h * 0.23, h * 1.02, '#a74e2d', a)
        solid.put('box', place(p, 0, -h * 0.011), h * 0.94, h * 0.065, h * 1.09, '#e2904c', a)
        solid.put('box', place(p, 0, h * 0.024), h * 0.8, h * 0.021, h * 0.96, '#58332d', a)
        flowers.tuft(place(p, 0, h * 0.035), h * 0.9, 6, p.color ?? 0xffffff)
        blossoms(solid, place(p, 0, h * 0.055), 11, h * 0.335, rnd, p.color ?? '#ff4f63')
        break
      }
      case 'redHouse':
        house(solid, p, h, p.yaw, p.color, model.detail ? kit : undefined)
        break
      case 'gardenLight': {
        props(model)
        const center = place(p, 0, h * 0.698)
        paper.put('box', center, h * 0.186, h * 0.234, h * 0.186, '#ffe189', a)
        lights.push({ center, size: h * 1.52 })
        break
      }
      case 'lantern': {
        const at = (k: number) => place(p, 0, k * h)
        const wood = '#69452d'
        solid.put('rod', at(0.25), h * 0.23, h * 0.91, h * 0.23, wood, a)
        solid.put('box', at(0.5), h * 0.47, h * 0.1, h * 0.47, '#382836', a)
        paper.put('box', at(0.735), h * 0.337, h * 0.366, h * 0.337, '#fff3ba', a)
        for (const y of [0.485, 0.557, 0.916, 0.958]) {
          solid.put('box', at(y), h * 0.455, h * 0.016, h * 0.455, '#ab7943', a)
        }
        for (let i = 0; i < 4; i++) {
          const side = p.yaw + i * 90
          for (const y of [0.606, 0.865]) {
            solid.put(
              'box',
              offset(at(y), side, -0.17 * h),
              h * 0.35,
              0.011 * h,
              0.012 * h,
              wood,
              side * DEG,
            )
          }
          for (const s of [-1, 1]) {
            solid.put(
              'box',
              offset(at(0.729), side, -0.17 * h, s * 0.127 * h),
              h * 0.011,
              0.389 * h,
              0.014 * h,
              wood,
              side * DEG,
            )
          }
          const cap = (u: number, angle: number) =>
            offset(at(0.961 + 0.147 * u + 0.027 * u * u), side + angle, (0.382 - 0.325 * u) * h)
          solid.quad(cap(0, -45), cap(0, 45), cap(1, 45), cap(1, -45), '#42322c', '#86533d')
          solid.beam(cap(0, -45), cap(1, -45), h * 0.019, '#97683b')
        }
        for (let i = 0; i < 4; i++) {
          solid.put(
            'box',
            offset(at(0.73), p.yaw + i * 90 + 45, h * 0.254),
            h * 0.037,
            h * 0.42,
            h * 0.037,
            wood,
            a,
          )
        }
        solid.put('box', at(0.94), h * 0.52, h * 0.08, h * 0.52, wood, a)
        solid.put('round', at(1.134), h * 0.14, h * 0.04, h * 0.14, '#754933')
        solid.put('orb', at(1.168), h * 0.094, h * 0.1, h * 0.094, '#efaa62')
        lights.push({ center: at(0.735), size: h * 2.02 })
        break
      }
      case 'buoy':
        solid.put('cone', place(p, 0, h * 0.4), h * 0.55, h * 0.94, h * 0.55, p.color ?? '#ee513e', a)
        solid.put('round', place(p, 0, h * 0.05), h * 0.665, h * 0.123, h * 0.665, '#3b2d32')
        solid.put('round', place(p, 0, h * 0.865), h * 0.114, h * 0.188, h * 0.114, '#302332')
        emissive.put('orb', place(p, 0, h * 0.975), h * 0.169, h * 0.135, h * 0.169, '#ffb631')
        solid.put('rod', place(p, 0, h * 0.18), h * 0.66, h * 0.16, h * 0.66, '#fff1c4', a)
        break
      case 'tower':
        solid.put('taper', place(p, 0, h * 0.43), h * 0.36, h * 0.88, h * 0.36, '#ffe7c0', a)
        solid.put('round', place(p, 0, h * 0.77), h * 0.33, h * 0.14, h * 0.33, p.color ?? '#c54631', a)
        solid.put('round', place(p, 0, h * 0.9), h * 0.39, h * 0.07, h * 0.39, '#4e4350', a)
        emissive.put('rod', place(p, 0, h * 0.98), h * 0.19, h * 0.13, h * 0.19, '#ffdd83', a)
        solid.put('cone', place(p, 0, h * 1.09), h * 0.34, h * 0.14, h * 0.34, p.color ?? '#c54631', a)
        for (let i = 0; i < 12; i++) {
          const at = (k: number, t: number) => offset(p, p.yaw + k * 30, 0.163 * h, 0, t * h)
          kit.metal.beam(at(i, 0.894), at(i, 1.043), h * 0.009, '#273647')
          kit.metal.beam(at(i, 1.028), at(i + 1, 1.028), h * 0.009, '#4e5867')
          kit.metal.beam(at(i, 0.966), at(i + 1, 0.966), h * 0.006, '#4e5867')
          if (i % 3 === 0)
            for (let j = 0; j < 3; j++) {
              const t = 0.32 + j * 0.162
              kit.wood.put(
                'box',
                at(i, t),
                0.039 * h,
                0.071 * h,
                0.029 * h,
                '#264e5a',
                a + 30 * i * DEG,
              )
            }
        }
        kit.metal.beam(place(p, 0, h * 1.12), place(p, 0, h * 1.255), h * 0.012, '#41333a')
        break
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
      case 'boat':
        yacht(kit.painted, p, p.yaw, h * 0.873, p.color ?? '#d94932')
        break
      default:
        if (p.decor) builders[objects[p.decor].group](model)
    }
  }
  buildKit(group, kit)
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
          shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
          float u=min(abs(vLamp.x),abs(vLamp.z));
          float d=length(vec2(u,vLamp.y*.81));
          float strength=exp(-d*d*5.2);
          float lines=sin(vLamp.y*89.)*.026;
          vec3 paperColor=vec3(.61,.53,.42);
          outgoingLight=paperColor*(.46+.47*strength+lines)+lit*vec3(2.4,1.14,.36)*strength;
          #include <opaque_fragment>
        `,
          )
      }
    }
  })
  group.add(needles.build(), blades.build(), flowers.build(), sprays.build())
  const kindle = hearths(
    group,
    parts.filter((p) => p.decor === 'fire'),
    detail,
  )
  const glows = lights.length ? halos(lights, lampMap) : undefined
  if (glows) group.add(glows.mesh)
  group.add(wheels.build(), wings.build(), solid.build(), lit, shades, fronds.build())
  return {
    group,
    update(t: SceneTime, brightness = 1) {
      const amount = clamp((0.81 - t.daylight) * 2.22 * brightness, 0, 1.55)
      illuminated.value = amount
      glows?.update(amount, t.seconds, t.reduced)
      kindle?.(t)
      lit.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.material.color.setScalar(0.38 + amount * 1.48)
      })
      wings.update(t.reduced ? 0 : t.seconds)
      wheels.update(t.reduced ? 0 : t.seconds, amount)
    },
  }
}
