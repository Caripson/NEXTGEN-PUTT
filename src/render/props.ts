import * as T from 'three'
import { DEG, blend, clamp, offset, point, seeded, type Part, type Point } from '../course/model'
import { Art, glow, place, radialTexture, tint, v3, type Paint } from './art'
import type { SceneTime } from './types'

type Random = () => number
export function clump(
  art: Art,
  p: Point,
  height: number,
  rnd: Random,
  color: Paint = '#508d51',
  n = 12,
) {
  for (let i = 0; i < n; i++) {
    const a = 360 * rnd(),
      r = height * rnd() * 0.55
    const base = offset(p, a, r)
    const tip = offset(base, a, height * (0.14 + 0.27 * rnd()), 0, height * (0.34 + 0.66 * rnd()))
    const edge = offset(blend(base, tip, 0.5), a, -0.06 * height, 0.07 * height)
    art.tri(base, edge, tip, tint(color, 0.44), tint(color, 0.87), tint(color, 1.42))
    art.tri(base, edge, offset(base, a, 0, 0.1 * height), tint(color, 0.52))
  }
}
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
function palm(wood: Art, p: Point, height: number, yaw: number, rnd: Random, detail: boolean) {
  const h = height
  const centre = (u: number) =>
    offset(p, yaw, h * (0.35 * u - 0.18 * u * u), h * 0.042 * Math.sin(u * 4), u * h)
  const rings = detail ? 22 : 12
  for (let i = 0; i < rings; i++) {
    const t = i / rings
    const a = centre(t),
      b = centre((i + 1.07) / rings)
    wood.beam(
      a,
      b,
      h * (0.058 - 0.028 * t),
      tint(i % 3 ? '#996545' : '#81543e', 0.78 + 0.38 * rnd()),
      'taper',
    )
    if (detail) wood.beam(a, blend(a, b, 0.12), h * (0.059 - 0.027 * t), '#513635')
  }
  const leaves = new Art()
  for (let i = 0; i < 7; i++) {
    wood.put(
      'orb',
      offset(centre(1), i * 57, h * 0.037, 0, -h * (0.01 + 0.034 * rnd())),
      h * 0.042,
      h * 0.057,
      h * 0.049,
      i % 2 ? '#9a6830' : '#b5913b',
    )
  }
  const count = detail ? 17 : 11
  for (let k = 0; k < count; k++) {
    const a = k * 137.507 + rnd() * 18
    const len = h * (0.29 + rnd() * 0.21)
    const lift = k % 4 === 0 ? 0.97 : k % 3 === 0 ? 0.82 : 0.55
    const sag = (0.67 + 0.34 * rnd()) * len
    const spine = (t: number) =>
      offset(point(), a, t * len, Math.sin(t * 5) * len * 0.025, lift * len * t - sag * t * t)
    const color = tint(
      ['#2b7037', '#216044', '#669431', '#398248', '#87a52e'][k % 5],
      0.72 + 0.54 * rnd(),
    )
    const segments = detail ? 21 : 10
    for (let i = 0; i < segments; i++) {
      const t = i / segments,
        u = (i + 1) / segments
      const b = spine(t),
        c = spine(u)
      if (i % 3 === 0)
        leaves.beam(b, spine(Math.min(1, t + 3 / segments)), len * (0.014 - 0.008 * t), '#9b9e3f')
      for (const sign of [-1, 1]) {
        const end = (v: number, shorten: number) => {
          const w = (0.14 + 0.03 * rnd()) * Math.sin(v * Math.PI) ** 0.72 * len * shorten
          return offset(spine(v), a, 0.87 * w, sign * w, -w * (0.44 + rnd() * 0.56))
        }
        const outer = end(t, 0.98),
          tip = end(u, rnd() > 0.23 ? 1 : 0.64)
        const base = tint(color, 0.68 + t * 0.61)
        leaves.tri(b, c, outer, base, base, tint(base, 1.45))
        leaves.tri(c, tip, outer, base, tint(base, 1.58), tint(base, 1.37))
      }
    }
  }
  const fronds = leaves.build()
  fronds.position.copy(v3(centre(1)))
  return fronds
}

export function house(art: Art, p: Point, size: number, yaw = 0, color: Paint = '#ae3e31') {
  const at = (x: number, y: number, z: number) => offset(p, yaw, z * size, x * size, y * size)
  const box = (x: number, y: number, z: number, w: number, h: number, l: number, c: Paint, rz = 0) =>
    art.put('box', at(x, y, z), w * size, h * size, l * size, c, yaw * DEG, 0, rz)
  box(0, 0.35, 0, 1, 0.7, 1.42, color)
  for (const s of [-1, 1]) {
    box(s * 0.27, 0.84, 0, 0.67, 0.085, 1.59, '#3c3540', -s * 0.59)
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
      box(0.531 * s, 0.42, z, 0.02, 0.216, 0.184, '#274457')
      box(0.542 * s, 0.464, z, 0.007, 0.128, 0.182, '#4e7581')
      box(0.548 * s, 0.42, z, 0.012, 0.224, 0.014, '#ffe9c9')
      box(0.548 * s, 0.438, z, 0.012, 0.015, 0.187, '#ffe9c9')
      box(0.544 * s, 0.289, z, 0.067, 0.022, 0.271, '#fff6da')
    }
  }
  box(0.23, 1, 0.26, 0.12, 0.43, 0.13, '#883f34')
}
export function pine(art: Art, p: Point, h: number, rnd: Random) {
  art.put('taper', place(p, 0, h * 0.36), 0.08 * h, h * 0.72, 0.08 * h, '#573e31')
  for (let i = 0; i < 4; i++) {
    const w = (0.55 - 0.085 * i) * h
    art.put(
      'cone',
      place(p, 0, (0.42 + i * 0.14) * h),
      w,
      h * 0.42,
      w,
      tint('#25644e', 0.66 + i * 0.16 + rnd() * 0.18),
      rnd() * 3,
    )
  }
}
export function bamboo(art: Art, p: Point, h: number, rnd: Random) {
  const yaw = rnd() * 360
  const end = offset(p, yaw, (rnd() - 0.5) * 0.24 * h, 0, h)
  const green = tint('#669044', 0.48 + rnd() * 0.8)
  art.beam(p, end, 0.027 * h, green, 'taper')
  for (let i = 1; i < 12; i++) {
    const q = blend(p, end, i / 12)
    art.beam(q, blend(p, end, i / 12 + 0.006), 0.03 * h, tint(green, 0.62))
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
}
export function boulder(art: Art, p: Point, size: number, rnd: Random, color: Paint = '#9c8573') {
  art.put(
    'stone',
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
export const tidalPalm = (p: Part) => p.kind === 'decor' && p.decor === 'palm' && p.y < -0.65
export function decor(parts: Part[], detail: boolean) {
  const group = new T.Group(),
    solid = new Art(),
    emissive = new Art()
  const rnd = seeded(717)
  const glowMap = radialTexture([
    [0, '#ffffee'],
    [0.12, '#ffc075bc'],
    [0.39, '#ffa74840'],
    [1, '#ff771000'],
  ])
  const lights: T.Sprite[] = []
  const fronds: T.Group[] = []
  for (const p of parts) {
    const h = p.height ?? 2,
      a = p.yaw * DEG
    switch (p.decor) {
      case 'palm':
        fronds.push(palm(solid, p, h, p.yaw, rnd, detail && fronds.length < 12))
        break
      case 'pine':
        pine(solid, p, h, rnd)
        break
      case 'rock':
        boulder(solid, p, h, rnd)
        break
      case 'bamboo':
        for (let i = 0; i < 5; i++)
          bamboo(solid, offset(p, i * 72, h * 0.08), h * (0.76 + rnd() * 0.37), rnd)
        break
      case 'reeds':
        clump(solid, p, h, rnd)
        break
      case 'flowers': {
        solid.put('box', place(p, 0, -h * 0.103), h * 0.88, h * 0.23, h * 1.02, '#a74e2d', a)
        solid.put('box', place(p, 0, -h * 0.011), h * 0.94, h * 0.065, h * 1.09, '#e2904c', a)
        solid.put('box', place(p, 0, h * 0.024), h * 0.8, h * 0.021, h * 0.96, '#58332d', a)
        blossoms(solid, place(p, 0, h * 0.055), 17, h * 0.414, rnd, '#ff4f63')
        break
      }
      case 'redHouse':
        house(solid, p, h, p.yaw)
        break
      case 'lantern': {
        const at = (k: number) => place(p, 0, k * h)
        const wood = '#563936'
        solid.put('rod', at(0.25), h * 0.23, h * 0.91, h * 0.23, wood, a)
        solid.put('box', at(0.5), h * 0.47, h * 0.1, h * 0.47, '#382836', a)
        emissive.put('box', at(0.735), h * 0.36, h * 0.39, h * 0.36, '#ffcc6a', a)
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
        solid.put('cone', at(1.05), h * 0.69, h * 0.17, h * 0.69, '#663b38', a)
        solid.put('orb', at(1.168), h * 0.094, h * 0.1, h * 0.094, '#efaa62')
        const light = glow(glowMap, at(0.735), '#ffbd66', h * 2.35)
        light.material.depthTest = true
        light.material.opacity = 0.4
        light.material.sizeAttenuation = true
        lights.push(light)
        break
      }
      case 'buoy':
        solid.put('cone', place(p, 0, h * 0.4), h * 0.55, h * 0.94, h * 0.55, '#ee513e', a)
        solid.put('rod', place(p, 0, h * 0.18), h * 0.66, h * 0.16, h * 0.66, '#fff1c4', a)
        break
      case 'tower':
        solid.put('taper', place(p, 0, h * 0.43), h * 0.36, h * 0.88, h * 0.36, '#ffe7c0', a)
        solid.put('round', place(p, 0, h * 0.77), h * 0.33, h * 0.14, h * 0.33, '#c54631', a)
        solid.put('round', place(p, 0, h * 0.9), h * 0.39, h * 0.07, h * 0.39, '#4e4350', a)
        emissive.put('rod', place(p, 0, h * 0.98), h * 0.19, h * 0.13, h * 0.19, '#ffdd83', a)
        solid.put('cone', place(p, 0, h * 1.09), h * 0.34, h * 0.14, h * 0.34, '#c04d32', a)
        break
      case 'windmill': {
        solid.put('taper', place(p, 0, h * 0.44), h * 0.57, h * 0.9, h * 0.57, '#ad7959')
        solid.put('cone', place(p, 0, h * 0.98), h * 0.48, h * 0.21, h * 0.48, '#493338')
        const hub = offset(p, p.yaw, -h * 0.31, 0, h * 0.8)
        for (let k = 0; k < 4; k++) {
          const q = (k * Math.PI) / 2 + 0.63
          solid.beam(
            hub,
            offset(hub, p.yaw, 0, Math.sin(q) * h * 0.72, Math.cos(q) * h * 0.72),
            h * 0.076,
            '#f1dfba',
            'box',
            h * 0.035,
          )
        }
        break
      }
      case 'boat':
        solid.put('stone', place(p, 0, h * 0.15), h * 0.65, h * 0.35, h * 1.86, '#ab5933', a)
        solid.put('box', place(p, 0, h * 0.36), h * 0.64, h * 0.13, h * 1.63, '#e1c49b', a)
        solid.put('rod', place(p, 0, h * 0.81), h * 0.038, h, h * 0.038, '#422a25')
        solid.tri(
          place(p, 0, h * 0.5),
          place(p, 0, h * 1.32),
          offset(p, p.yaw, -h * 0.64, 0, h * 0.5),
          '#ff7662',
        )
    }
  }
  const lit = emissive.build(false, false)
  group.add(solid.build(), lit, ...fronds, ...lights)
  if (!lights.length) glowMap.dispose()
  return {
    group,
    update(t: SceneTime, brightness = 1) {
      const amount = clamp((0.69 - t.daylight) * 1.58 * brightness, 0, 1)
      lights.forEach(
        (s, i) => (s.material.opacity = amount * (0.91 + 0.06 * Math.sin(t.seconds * 3 + i))),
      )
      lit.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.material.color.setScalar(0.38 + amount * 1.48)
      })
      fronds.forEach((o, i) => {
        const f = t.reduced
          ? 0
          : (0.85 + 0.65 * Math.sin(i + 1.87 * t.seconds) + 0.34 * Math.sin(3 * t.seconds - i)) * 0.018
        o.rotation.set(f * t.wind.z, 0.03 * Math.sin(f * 20), -f * t.wind.x)
      })
    },
  }
}
