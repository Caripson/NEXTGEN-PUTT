import * as T from 'three'
import { DEG, point, type Part } from '../../course/model'
import { leaves, orbit, orbitRadius, pendulum, pendulumFrame } from '../../course/kinematics'
import { Art, tint, v3 } from '../art'
import type { SceneTime } from '../types'

const gold = '#e6ac50',
  old = '#95572b',
  iron = '#262c31',
  cream = '#ffefb9'
const half = Math.PI * 0.5

interface Drive {
  base: T.Group
  drive: (phase: number, time: SceneTime) => void
}

/** Two independently moving leaves share a controller and occupy a single
 * slot in the replay. The visible rounded ends are the physical end caps. */
function doubleDoor(p: Part, fine: boolean): Drive {
  const base = new T.Group()
  const panels = leaves(p, 0).map(({ radius: r }, index) => {
    const a = new Art({ halfRound: 'brass', round: 'brass', box: 'teak', rod: 'brass' })
    const h = p.height!,
      s = p.length! * 0.5 - r,
      c = p.color ?? '#a6342b',
      sign = index ? 1 : -1
    a.put('box', point(0, h * 0.5), 2 * s, h, 2 * r, c)
    for (const dir of [-1, 1]) {
      const x = dir * s
      const end = dir === -sign ? gold : '#46272a'
      // Inlay the two bands instead of nesting cylinders. Even fully
      // closed, the two noses only touch at the physical meeting point.
      let bottom = 0
      for (const [top, paint] of [
        [0.039, end],
        [0.119, old],
        [0.881, end],
        [0.961, old],
        [1, end],
      ] as const) {
        a.put(
          'halfRound',
          point(x, (h * (bottom + top)) / 2),
          2 * r,
          h * (top - bottom),
          2 * r,
          paint,
          dir < 0 ? Math.PI : 0,
        )
        bottom = top
      }
      a.put('box', point(0, h * (0.5 + 0.428 * dir)), 2 * s, h * 0.13, 2 * r + 0.004, '#4b322a')
      if (fine) {
        const z = dir * r
        for (let i = -2; i <= 2; i++)
          a.put(
            'box',
            point(i * s * 0.329, h * 0.5, z),
            s * 0.306,
            0.71 * h,
            0.078 * r,
            tint(c, 0.87 + 0.08 * Math.abs(i)),
          )
        for (const side of [-1, 1]) {
          a.put('box', point(side * s * 0.85, h * 0.5, z), s * 0.053, 0.71 * h, 0.111 * r, gold)
          for (const y of [0.075, 0.924])
            a.put('rod', point(side * s * 0.86, h * y, z), r * 0.27, 0.26 * r, r * 0.27, gold, 0, half)
        }
        const disc = Math.min(h * 0.411, s * 0.78)
        a.put('round', point(0, h * 0.5, z), disc, r * 0.181, disc, gold, 0, half)
        a.put('round', point(0, h * 0.5, z * 1.1), disc * 0.757, r * 0.082, disc * 0.757, iron, 0, half)
        a.put('rod', point(0, h * 0.5, z * 1.17), disc * 0.365, r * 0.12, disc * 0.365, cream, 0, half)
      }
    }
    const group = a.build()
    group.rotation.y = -p.yaw * DEG
    base.add(group)
    return group
  })
  return {
    base,
    drive(phase) {
      const pair = leaves(p, phase)
      for (const [i, { a, b }] of pair.entries())
        panels[i].position.set((a.x + b.x) * 0.5, a.y, (a.z + b.z) * 0.5)
    },
  }
}

/** Naval bollard with an inset brass compass and a rubber striking face. */
function buoy(p: Part, fine: boolean): Drive {
  const a = new Art({ round: 'rubber', box: 'brass', rod: 'brass', mesh: 'brass' })
  const r = orbitRadius(p),
    h = p.height!,
    c = p.color ?? '#187f91'
  const ring = (y: number, radius: number, thickness: number, paint: string) =>
    a.put('round', point(0, h * y), 2 * r * radius, h * thickness, 2 * r * radius, paint)
  ring(0.5, 0.955, 0.92, c)
  ring(0.47, 1, 0.48, '#292231')
  for (const t of [0.075, 0.855]) ring(t, 0.976, 0.11, gold)
  for (const t of [0.29, 0.645]) ring(t, 1.004, 0.052, cream)
  ring(0.949, 0.882, 0.086, iron)
  ring(0.986, 0.725, 0.028, c)
  if (fine) {
    for (let i = 0; i < 16; i++) {
      const turn = (i * Math.PI) / 8,
        x = Math.sin(turn) * r,
        z = -Math.cos(turn) * r
      a.put(
        'box',
        point(x * 0.8, h * 0.996, z * 0.8),
        r * 0.041,
        h * 0.017,
        r * (i % 4 ? 0.069 : 0.178),
        gold,
        turn,
      )
      if (i % 2) continue
      const length = i % 4 ? 0.411 : 0.697
      const tip = point(x * length, h * 1.013, z * length)
      for (const k of [-1, 1])
        a.tri(
          point(0, 1.03 * h),
          tip,
          point(k * 0.125 * z, 1.009 * h, -k * 0.125 * x),
          k < 0 ? gold : cream,
        )
    }
    a.put('rod', point(0, h * 1.022), r * 0.212, h * 0.023, r * 0.212, old)
  }
  const base = a.build()
  return {
    base,
    drive(phase, time) {
      base.position.copy(v3(orbit(time.drives?.get(p.id) ?? p, phase).a))
      base.rotation.y = -(phase + p.yaw) * DEG
    },
  }
}

function regulator(p: Part, fine: boolean): Drive {
  const base = new T.Group()
  base.position.copy(v3(p))
  base.rotation.y = -p.yaw * DEG
  const { post: r, radius: b, rod, arm } = pendulumFrame(p)
  const side = p.width! * 0.5 + r,
    h = p.height!,
    paint = p.color ?? '#195849'
  const piers = new Art({ round: 'brass', box: 'brass', hex: 'paint' })
  const top = new Art({ round: 'brass', box: 'paint', rod: 'brass', hex: 'brass' })
  for (const sign of [-1, 1]) {
    const x = sign * side
    piers.put('hex', point(x, h * 0.5), r * 1.76, h, r * 1.76, paint)
    for (const [t, length, col] of [
      [0.055, 0.11, iron],
      [0.127, 0.034, old],
      [0.171, 0.054, gold],
      [0.882, 0.076, old],
      [0.94, 0.04, gold],
    ] as const)
      piers.put('round', point(x, t * h), 2 * r, length * h, 2 * r, col)
    if (fine)
      for (let i = 0; i < 6; i++) {
        const turn = (i * Math.PI) / 3
        piers.put(
          'box',
          point(x + Math.sin(turn) * r * 0.741, h * 0.52, -Math.cos(turn) * r * 0.741),
          0.092 * r,
          0.56 * h,
          r * 0.068,
          gold,
          turn,
        )
      }
    top.put('hex', point(x, h), r * 2.03, 1.99 * r, 2.03 * r, old)
    top.put('round', point(x, h + r), 1.25 * r, r * 0.26, 1.25 * r, gold)
  }
  top.put('box', point(0, h), 2 * side, 2 * r, 1.74 * r, paint)
  for (const sign of [-1, 1])
    top.put('box', point(0, h + sign * r * 0.74), 2 * side, r * 0.16, 1.81 * r, gold)
  const face = Math.min(1.59 * r, 0.19 * p.width!)
  const dial = new Art('brass')
  for (const sign of [-1, 1]) {
    top.put('round', point(0, h, r * sign), face * 2, 0.4 * r, face * 2, gold, 0, half)
    top.put('round', point(0, h, r * sign * 1.21), face * 1.713, 0.15 * r, face * 1.713, cream, 0, half)
    if (fine)
      for (let i = 0; i < 12; i++) {
        const angle = (i * Math.PI) / 6
        top.put(
          'box',
          point(face * 0.714 * Math.sin(angle), h + face * 0.714 * Math.cos(angle), sign * r * 1.294),
          r * (i % 3 ? 0.04 : 0.082),
          r * 0.24,
          r * 0.043,
          iron,
          0,
          0,
          -angle,
        )
      }
    dial.put('box', point(0, face * 0.3, sign * r * 1.365), r * 0.079, face * 0.81, r * 0.06, '#7c241d')
    dial.put('rod', point(0, 0, sign * r * 1.41), 0.263 * r, 0.122 * r, 0.263 * r, old, 0, half)
  }
  const weight = new Art({ rod: 'alloy', round: 'brass', sphere: 'brass' })
  weight.put('rod', point(0, -arm * 0.5), rod * 2, arm, rod * 2, '#ac853e')
  weight.put('sphere', point(0, -arm), b * 2, b * 2, b * 2, gold)
  for (const t of [-1, 1]) {
    weight.put('round', point(0, -arm + t * b * 0.17), b * 1.99, b * 0.033, b * 1.99, old)
    weight.put('round', point(0, -arm, t * b * 0.971), b * 0.57, b * 0.065, b * 0.57, paint, 0, half)
    weight.put('round', point(0, -arm, t * b), b * 0.33, b * 0.044, b * 0.33, cream, 0, half)
  }
  weight.put('round', point(0, -arm + b * 0.98), b * 0.48, b * 0.161, b * 0.48, old)
  const pend = weight.build(),
    clock = top.build(),
    hand = dial.build()
  hand.position.y = h
  pend.position.y = h
  clock.add(hand)
  base.add(piers.build(), clock, pend)
  return {
    base,
    drive(phase, time) {
      clock.visible = !(time.plan || time.survey)
      pend.rotation.z = pendulum(p, phase).angle
      hand.rotation.z = -phase * DEG
    },
  }
}
export function clockworkModel(p: Part, fine: boolean): Drive {
  if (p.kind === 'pendulum') return regulator(p, fine)
  if (p.kind === 'shutters') return doubleDoor(p, fine)
  return buoy(p, fine)
}
