/** Authoring helpers only. The nine exports contain plain Studio parts. */
import { trackSection } from '../src/course/geometry'
import {
  DEG,
  defaults,
  normalAngle,
  offset,
  part,
  point,
  type Kind,
  type Hole,
  type Part,
  type Point,
  type Decoration,
  type Conditions,
  type Place,
  type Trim,
} from '../src/course/model'

/** Lay out a path by its true deck centreline. Branches keep their own pose. */
class Path {
  constructor(
    public parts: Part[],
    public pos: Point,
    public width: number,
    public yaw = 0,
    public layer = 'Approach',
  ) {}
  branch(forward = 0, side = 0, yaw = 0, up = 0) {
    return new Path(
      this.parts,
      offset(this.pos, this.yaw, forward, side, up),
      this.width,
      normalAngle(this.yaw + yaw),
      this.layer,
    )
  }
  add(kind: Kind, forward = 0, side = 0, attrs: Partial<Part> = {}, yaw = 0, up = 0) {
    const p = offset(this.pos, this.yaw, forward, side, up)
    const piece: Part = {
      ...part(kind, 'p' + (this.parts.length + 1), p.x, p.z, p.y, normalAngle(this.yaw + yaw)),
      layer: this.layer,
      ...attrs,
    }
    this.parts.push(piece)
    return piece
  }
  prop(decor: Decoration, forward: number, side: number, height: number, yaw = 0, up = 0) {
    this.add(
      'decor',
      forward,
      side,
      {
        decor,
        height,
        mount:
          decor === 'lantern'
            ? 'pier'
            : ['rorbu', 'balloon', 'iceberg', 'cableCar'].includes(decor)
              ? 'none'
              : 'auto',
        layer: 'Scenery',
      },
      yaw,
      up,
    )
  }
  pair(decor: Decoration, forward: number, side: number, height: number, turn = 0, up = 0) {
    for (const s of [-1, 1]) this.prop(decor, forward, side * s, height, turn * s, up)
  }
  run(length: number, attrs: Partial<Part> = {}, kind: Kind = 'straight') {
    const p = this.add(kind, 0, 0, { width: this.width, length, ...attrs })
    const end = trackSection(p, 1)
    this.pos = end.center
    this.yaw = normalAngle(end.yaw)
    return this
  }
  bend(turn: number, radius: number, bank = 0, attrs: Partial<Part> = {}) {
    return this.run(Math.abs(turn * DEG) * radius, { turn, bank, ...attrs }, bank ? 'bank' : 'curve')
  }
  /** Join adjacent widths with short transverse rails, never broad invisible walls. */
  span(from: number, to: number, forward = 0, trim: Trim = 'brass') {
    if (Math.abs(to - from) > 0.001)
      this.add(
        'rail',
        forward,
        (from + to) / 2,
        { length: Math.abs(to - from), trim, height: 0.185 },
        90,
      )
  }
  neck(width: number, trim?: Trim) {
    for (const sign of [-0.5, 0.5]) this.span(sign * this.width, sign * width, 0, trim)
    this.width = width
    return this
  }
  /** A flat diagonal return. Its collision rail is the polygon's own edge. */
  cushion(sign: 1 | -1, trim: Trim = 'brass') {
    const r = this.width / 2,
      a = r + 0.85
    const outline = [
      [-r, a],
      [r, a],
      [r, r],
      [a, r],
      [a, -r],
      [r, -r],
      [-r, r],
    ].map(([x, z], i) => ({
      x: x / (2 * a),
      z: z / (2 * a),
      rail: i !== 0 && i !== 3,
    }))
    this.add('contour', a, 0, { width: 2 * a, length: 2 * a, outline, mirror: sign === -1, trim })
    this.pos = offset(this.pos, this.yaw, a, a * sign)
    this.yaw = normalAngle(this.yaw + sign * 90)
    return this
  }
  finish(diameter: number, forward = 0.42, side = 0) {
    const r = diameter / 2
    const d = Math.sqrt(r * r - this.width ** 2 / 4)
    this.add('green', d, 0, {
      width: diameter,
      turn: 360 - (2 * Math.asin(this.width / diameter)) / DEG,
    })
    this.add('cup', d + forward, side)
  }
}

function course(
  id: string,
  name: string,
  par: number,
  place: Place,
  parts: Part[],
  changes: Partial<Conditions>,
): Hole {
  return { id, name, par, revision: 1, conditions: { ...defaults(place), ...changes }, parts }
}
function sunVault() {
  const p = new Path([], point(0, 0, 1.8), 3.2, 0, 'Procession')
  p.add('tee', 1.8)
  p.pair('stupa', 6.78, 3.56, 3.21, 12)
  p.pair('fire', 4.97, 1.94, 0.88)
  p.pair('fern', 3.3, 2.06, 0.64)
  p.pair('palm', 6.8, 4.9, 3.4, 28)
  p.prop('stupa', 14.7, -9.6, 8.7, 14)
  p.prop('acacia', 10, -4.75, 3.5)
  p.prop('balloon', 22.8, 6.45, 3.27, -21, 5.87)
  p.prop('palm', 9.4, 5.6, 4.65, -13)
  p.add('pyramidGate', 7.9, 0, { width: 1.24, length: 2.55, height: 1.72, color: '#ca7245' })
  for (const s of [-1, 1]) p.add('sand', 10.48, s * 1.13, { width: 0.87, length: 2.46 })
  p.run(12, { walls: 7 })
  p.prop('palm', 5.7, -3.2, 3.42, -24)
  p.cushion(1)
  p.layer = 'Solar causeway'
  p.pair('stupa', 1.6, 2.95, 2.41)
  p.neck(2.42).run(5.5, { rise: 0.52, surface: 'stone', trim: 'brass' }, 'bridge')
  p.neck(3.2)
  p.pair('fire', 1.12, 2.21, 0.78)
  p.add('shutters', 3.18, 0, {
    width: 2.14,
    length: 0.69,
    phase: 22,
    speed: 67,
    height: 0.39,
    trim: 'brass',
  })
  p.pair('palm', 4.8, 3.66, 2.77, -15)
  p.run(7.5)
  p.cushion(-1)
  p.layer = 'Treasury'
  p.prop('stupa', 5.7, 6.73, 5.7, 18)
  p.prop('acacia', 4.2, -3.49, 1.85, -25)
  p.pair('fern', 2.4, 2.45, 0.83)
  p.add('sand', 3.4, -0.92, { width: 1.28, length: 3.34 })
  p.run(6.7)
  p.bend(-74, 4.2, 0.135, { edgeWidth: 0.22, trim: 'brass' })
  p.pair('fire', 0.45, 2.25, 0.81)
  p.add('bumper', 1.86, 0.46, { width: 0.66, trim: 'brass' })
  p.prop('stupa', 10.62, 6.7, 6.92, -18)
  p.prop('stupa', 7.5, -4.36, 4.92, 44)
  p.run(4.5)
  p.pair('fire', 5.08, 3.04, 1.04)
  p.finish(6.32, 0.82, -0.67)
  return course('sun-vault', 'Sun Vault', 5, 'bagan', p.parts, {
    wind: 3.9,
    bearing: 106,
    gust: 0.32,
    daylight: 0.48,
    turf: '#217f69',
    border: 'brass',
  })
}

/** A wide shelf drops on to the marked landing. A longer switchback
 * emerges from the same shelf, bypassing the open water in both directions. */
function jadeHollow() {
  const p = new Path([], point(0, 3.15, 1.8), 3.12, 0, 'Headwater')
  p.add('tee', 1.8)
  p.prop('fern', 3.65, -2.81, 1.25)
  p.prop('glowArch', 5.45, 4.86, 3.64, -40)
  p.pair('lantern', 4, 1.84, 0.96)
  p.prop('waterfall', 5.9, -6.5, 5.83, -55, -3.36)
  p.prop('cliff', 5.86, -7.46, 7.35, 12, -3.42)
  p.pair('stalagmite', 7.2, 2.1, 1.18, 7)
  p.pair('geode', 3.65, 3.98, 1.42, 25)
  p.add('cave', 6.77, 0, { width: 1.75, length: 3, height: 1.76 })
  p.run(8.42, { walls: 7, shelter: 0.9 })
  const fork = 6.4,
    ramp = 2.1,
    gap = 4.18,
    landing = 4.3,
    drop = 2.24
  const side = p.branch(fork / 2, -fork / 2, -90)
  side.layer = 'Hanging garden'
  side.pair('lantern', 2, 1.83, 0.8)
  side.run(3.2, { surface: 'wood' }, 'bridge')
  const radius = (fork + ramp + gap + landing) / 2
  side.bend(90, radius, 0.14, { rise: -drop * 0.5, edgeWidth: 0.23 })
  side.prop('waterfall', 1.4, 4.92, 4.78, 90, -2.14)
  side.prop('cliff', 2.16, 6.42, 5.69, 28, -2.21)
  side.pair('fern', 0, 3.05, 1.45)
  side.prop('stalagmite', 2.33, -2.92, 5.72, 74)
  side.bend(90, radius, 0.12, { rise: -drop * 0.5, edgeWidth: 0.22 })
  side.pair('lantern', 1.06, 1.9, 0.75)
  side.run(3.2, { surface: 'wood' }, 'bridge')
  p.run(fork, { mirror: true }, 'fork')
  p.pair('windsock', 0.62, 1.94, 2.05)
  p.run(ramp, { rise: 0.41, trim: 'brass' }, 'ramp')
  p.pos = offset(p.pos, 0, gap, 0, -drop - 0.41)
  p.layer = 'Lower pool'
  p.pair('stalagmite', 0.42, 2.86, 2.15, 56, -0.92)
  p.prop('waterfall', 2.9, 5.02, 6.68, 65, -0.99)
  p.prop('cliff', 2.72, 6.76, 7.87, 32, -1.09)
  p.run(landing, { trim: 'brass' }, 'landing')
  p.run(fork, { mirror: true }, 'fork')
  p.add('inlay', -0.86, 1.04, { width: 0.91, length: 1.6, surface: 'rough' })
  p.prop('fern', -0.94, 2.74, 1.14)
  p.bend(82, 4.8, 0.18, { trim: 'stone' })
  p.add('cave', 3.5, 0.38, { width: 1.54, length: 2.73, height: 1.74 })
  p.pair('stalagmite', 1.74, 2.15, 1.37)
  p.prop('stalagmite', 0.48, -2.65, 5.1, -74)
  p.prop('fern', 4.2, -2.72, 1.59, 39, -1.87)
  p.run(6.7, { shelter: 0.96 })
  p.layer = 'The spring'
  p.bend(-55, 4, 0.09)
  p.neck(2.14).run(3.43, { surface: 'wood' }, 'bridge')
  p.pair('lantern', 0.04, 1.72, 0.74)
  p.pair('stalagmite', 3.22, 4.59, 2.31)
  p.prop('waterfall', 8.62, 2.13, 5.1, 14, -0.96)
  p.prop('glowArch', 9.64, 2.46, 5.73, 3, -1.11)
  p.finish(6.14, 1.1, 0.71)
  return course('jade-hollow', 'Jade Hollow', 5, 'waitomo', p.parts, {
    wind: 5.8,
    bearing: 99,
    gust: 0.36,
    daylight: 0.31,
    turf: '#338c74',
    border: 'wood',
    lights: 1.4,
  })
}

/** The green bends around the keep. Slice the moat at the narrow stone
 * causeway or take either grass verge. Every water pocket is physical. */
function crownKeep() {
  const p = new Path([], point(0, 0.52, 1.85), 3.12, 0, 'Outer ward')
  p.add('tee', 1.85)
  p.pair('wildflowers', 3.44, 2.1, 0.71)
  p.prop('larch', 5.7, -2.74, 4.4, 16)
  p.prop('larch', 5.2, 3.54, 4.76, -26)
  p.pair('fire', 5.9, 2.16, 0.8)
  p.add('castleGate', 7.77, 0, { width: 1.55, length: 1.82, height: 1.77 })
  p.pair('hedge', 8.4, 2.96, 1.22, 0)
  p.prop('chapel', 16.61, 7.79, 6.47, 33, -0.28)
  p.prop('larch', 11.1, 2.98, 3.22, 18)
  p.run(10.2, { walls: 7 })
  p.bend(-87, 4.67, 0.205, { trim: 'stone', edgeWidth: 0.34 })
  p.layer = 'Drawbridge'
  p.pair('fire', 0.88, 1.88, 0.84)
  p.prop('windsock', 2.92, 1.46, 2.4)
  p.add('pendulum', 4.4, 0, { width: 1.96, height: 1.66, speed: 83, phase: 20 })
  p.neck(2.42, 'stone').run(8.16, { trim: 'wood', surface: 'wood' }, 'bridge')
  p.neck(3.12, 'stone')
  p.pair('larch', 0.2, 2.82, 4.34)
  p.pair('wildflowers', 1, 2.13, 0.52)
  p.bend(119, 4.96, 0.14, { rise: 0.93, edgeWidth: 0.28, trim: 'stone' })
  p.layer = 'The moat'
  p.neck(6.6, 'stone')
  p.pair('fire', 1.42, 3.87, 0.78)
  p.pair('larch', 5.34, 4.7, 4.62, 13)
  p.prop('castle', 6.3, 9.76, 6.68, -51, -0.47)
  p.prop('ruins', 5.87, -7.2, 3.31, 70, -0.35)
  for (const s of [-1, 1]) {
    p.add('water', 5.78, s * 1.164, {
      width: 1.53,
      length: 5.48,
      outline: [
        { x: -0.39, z: 0.5 },
        { x: 0.39, z: 0.5 },
        { x: 0.5, z: 0.44 },
        { x: 0.5, z: -0.44 },
        { x: 0.39, z: -0.5 },
        { x: -0.39, z: -0.5 },
        { x: -0.5, z: -0.44 },
        { x: -0.5, z: 0.44 },
      ],
    })
    p.add('inlay', 6.81, s * 2.83, { surface: 'rough', width: 0.82, length: 3.72 })
    p.add('bumper', 9.59, s * 1.19, { width: 0.57, trim: 'stone' })
  }
  p.add('inlay', 5.78, 0, { surface: 'stone', width: 0.79, length: 6.11 })
  p.run(12.37)
  p.layer = 'Inner ward'
  p.neck(3.12, 'stone')
  p.prop('larch', 0.51, -3.04, 4.78, 12)
  p.prop('hedge', 0.74, 2.85, 1.14)
  p.bend(87, 4.33, 0.16, { rise: -0.74 })
  p.pair('fire', 1.41, 2.15, 0.79)
  p.add('castleGate', 2.88, -0.22, { width: 1.56, length: 1.78, height: 1.75 })
  p.pair('wildflowers', 4.84, 1.99, 0.65)
  p.run(6.23)
  p.pair('larch', 4.6, 4.14, 4.96)
  p.prop('chapel', 11.46, 1.71, 7.23, -13)
  p.finish(6.38, 0.88, 0.71)
  return course('crown-keep', 'Crown Keep', 5, 'bled', p.parts, {
    wind: 6.3,
    bearing: 127,
    gust: 0.29,
    daylight: 0.77,
    turf: '#4e9760',
    border: 'stone',
  })
}

/** A folded figure of eight. On the way out the ball passes below the
 * high beam, then climbs back over its own path from right to left. */
function auroraPass() {
  const p = new Path([], point(0, 0.26, 1.98), 2.88, 0, 'Black beach')
  p.add('tee', 1.98)
  p.prop('rorbu', 19.8, -5.34, 4.64, 12, -0.58)
  p.pair('lantern', 3.47, 1.85, 0.89)
  p.prop('iceberg', 5.38, -2.91, 1.22, 17, -1.24)
  p.prop('rorbu', 7.51, -5.84, 3.92, 48, -0.58)
  p.prop('iceberg', 5.39, 3.07, 1.31, 6, -1.24)
  p.prop('windsock', 6.73, 1.95, 2.1)
  p.add('inlay', 6.4, 0.74, { width: 1.26, length: 2.52, surface: 'rough' })
  p.pair('lantern', 8.4, 1.74, 0.94)
  p.pair('lantern', 14.9, 1.74, 0.94)
  p.add('slider', 16.39, 0, { width: 1.83, length: 0.62, height: 0.29, phase: 57, speed: 83 })
  p.pair('iceberg', 17.72, 3.72, 2.23, 25, -1.23)
  p.run(19.2, { walls: 7 })
  p.layer = 'The climb'
  p.bend(90, 4.23, 0.134, { rise: 0.64, trim: 'stone' })
  p.pair('fire', 1.15, 2.09, 0.9)
  p.run(8.7, { rise: 2.18, surface: 'stone', trim: 'brass' })
  p.prop('cliff', 4.64, -2.62, 4.74, 16, -2.7)
  p.prop('windsock', 0.62, -1.7, 2.3)
  p.cushion(1, 'rubber')
  p.pair('lantern', 1.14, 1.77, 0.91)
  p.run(5.1, { surface: 'wood' }, 'bridge')
  p.bend(90, 3.98, 0.13, { edgeWidth: 0.25 })
  p.layer = 'Sky crossing'
  p.pair('fire', 0.75, 2.11, 0.97)
  p.add('inlay', 1.72, 0.86, { width: 1.02, length: 2.24, surface: 'rough' })
  p.run(3.88)
  p.neck(2.06)
  p.pair('lantern', 1.04, 1.31, 0.84)
  p.pair('lantern', 5.46, 1.31, 0.94)
  p.prop('windsock', 10.48, -1.41, 2.42)
  p.add('gate', 8.4, 0, { width: 1.44, length: 0.41, height: 1.29 })
  p.run(12.63, { surface: 'wood', trim: 'brass' }, 'bridge')
  p.pair('fire', 0.18, 2.46, 0.92)
  p.layer = 'Downhill'
  p.neck(3.42)
  p.bend(82, 4.85, 0.19, { rise: -1.3, edgeWidth: 0.28 })
  p.prop('rorbu', 1.2, -4.46, 4.36, 30, -2.46)
  p.add('bumper', 1.8, -0.52, { width: 0.72 })
  p.prop('iceberg', 4.44, 4.18, 1.89, -12, -2.74)
  p.run(4.99)
  p.pair('fire', 4.79, 3.98, 0.97)
  p.prop('rorbu', 9.42, 0.45, 3.07, 13, -1.7)
  p.finish(6.7, 0.76, 0.62)
  return course('aurora-pass', 'Aurora Pass', 6, 'lofoten', p.parts, {
    sky: { mode: 'polar', azimuth: 18, phase: 0.42 },
    wind: 8.45,
    bearing: 9,
    gust: 0.43,
    daylight: 0.11,
    weather: 'snow',
    turf: '#337e7f',
    border: 'stone',
    lights: 1.56,
  })
}

/** Two lanes from the first roof to the second. A fast lane on the left,
 * and a continuous descent with a braking strip and a turnstile on the right. */
function neonCascade() {
  const p = new Path([], point(0, 6.2, 2), 5.8, 0, 'Launch deck')
  p.add('tee', 2)
  p.prop('neonSign', 5.8, -3.91, 4.13, 37, -0.82)
  p.add(
    'decor',
    8.55,
    4.2,
    { decor: 'neonSign', height: 4.7, layer: 'Scenery', color: '#08c4ff' },
    -48,
    -0.83,
  )
  p.pair('gardenLight', 3.3, 3.21, 1)
  p.pair('gardenLight', 8.4, 3.2, 1.08)
  p.prop('radioTower', 20.45, -9.34, 11.91, -23, -2.43)
  p.prop('skyscraper', 8.1, 12.76, 11.8, 14, -6.11)
  p.prop('skyscraper', 23.17, -6.68, 9.21, 40, -6.1)
  p.prop('skyscraper', 7.4, -7.39, 10.68, -21, -6.07)
  p.add('inlay', 6.77, 0, { width: 5.7, length: 0.75, surface: 'stone' })
  p.add('bumper', 7.94, 0.18, { width: 0.87, trim: 'rubber' })
  p.run(10.82, { walls: 7 })
  const fast = p.branch(0, -1.51)
  fast.width = 2.78
  fast.pair('gardenLight', 0.08, 1.66, 0.68)
  fast.run(2.12, { rise: 0.46, trim: 'brass' }, 'ramp')
  fast.pos = offset(fast.pos, 0, 3.76, 0, -2.61)
  fast.pair('gardenLight', 0.13, 1.66, 0.68)
  fast.run(4.12, { trim: 'brass' }, 'landing')
  const brake = p.branch(0, 1.67)
  brake.width = 2.46
  brake.layer = 'Switch lane'
  brake.run(7.05, { rise: -2.15, surface: 'felt', trim: 'rubber' }, 'bridge')
  brake.add('inlay', 1.22, 0, { surface: 'rough', width: 2.41, length: 2.35 })
  brake.add('turnstile', 1.46, 0, { length: 1.75, phase: 17, speed: -37, trim: 'rubber' })
  brake.run(2.95)
  p.span(-0.12, 0.44)
  p.pos = offset(p.pos, 0, 10, 0, -2.15)
  p.layer = 'Prism plaza'
  p.span(-0.12, 0.44)
  p.pair('neonSign', 4.9, 5.3, 4.12, 27, -0.82)
  p.add('orbit', 3.28, 0.07, {
    width: 3.47,
    length: 1.19,
    height: 0.5,
    speed: 83,
    phase: -15,
    route: {
      loop: true,
      pins: [
        { x: -1.84, z: 0, hold: 9 },
        { x: 0, z: -1.08 },
        { x: 1.84, z: 0, hold: 9 },
        { x: 0, z: 1.08 },
      ],
    },
  })
  p.add('water', 6.7, -2.22, { width: 1.08, length: 3.05 })
  p.add('inlay', 6.4, 2.1, { width: 1.28, length: 3.3, surface: 'rough' })
  p.run(8.67)
  p.pair('gardenLight', 0.3, 2.25, 1.18)
  p.neck(3.43)
  p.bend(97, 5.16, 0.145, { rise: -1.08, trim: 'brass', edgeWidth: 0.25 })
  p.layer = 'The carousel'
  p.pair('gardenLight', 0.87, 2, 1)
  p.prop('skyscraper', 3.35, 7.88, 11.4, 27, -3.23)
  p.prop('skyscraper', 4.5, -11.21, 10.65, 7, -3.21)
  p.add('shutters', 4.5, 0.1, {
    width: 2.39,
    length: 0.65,
    height: 0.47,
    speed: 93,
    phase: 58,
    trim: 'brass',
  })
  p.pair('gardenLight', 7.82, 2, 0.97)
  p.run(8.63, { surface: 'wood' }, 'bridge')
  p.bend(132, 5.61, 0.186, { rise: -0.98, edgeWidth: 0.28, trim: 'rubber' })
  p.layer = 'Sky garden'
  p.pair('neonSign', 2.4, 3.8, 4.6, 47, -0.28)
  p.add('sand', 2.38, -1.08, { width: 1.14, length: 2.88 })
  p.add('bumper', 3.92, 0.1, { width: 0.7, height: 0.46, trim: 'brass' })
  p.pair('gardenLight', 6.58, 2.04, 1)
  p.run(7.4)
  p.pair('neonSign', 5.81, 4.98, 3.77, 74, -0.87)
  p.pair('gardenLight', 6.81, 2.73, 1.23)
  p.finish(7.49, 1.12, -0.94)
  return course('neon-cascade', 'Neon Cascade', 6, 'tokyo', p.parts, {
    sky: { mode: 'meteor', azimuth: -49, phase: 0.48 },
    wind: 7.8,
    bearing: -64,
    gust: 0.33,
    daylight: 0.13,
    turf: '#258678',
    border: 'rubber',
    lights: 1.59,
  })
}
/** Cut the rotating beam on the hourglass neck. The outer line carries
 * speed through a 173 degree right return, towards the second pyramid. */
function sandsOfTime() {
  const p = new Path([], point(0, 0.27, 1.8), 4.72, 0, 'The Sphinx')
  p.add('tee', 1.8)
  p.pair('obelisk', 4.53, 2.95, 4.35, 7)
  p.pair('fire', 6.04, 2.62, 0.83)
  p.prop('sphinx', 6.82, -5.24, 2.96, 38)
  p.prop('acacia', 9.8, -4.22, 4.11, 21)
  p.prop('pyramid', 16.6, -10.52, 10.83, 13, -0.6)
  p.prop('camel', 6.21, 4.96, 2.14, -131)
  p.prop('dune', 9.35, 5.23, 1.86, 32, -0.51)
  for (const s of [-1, 1]) {
    p.add('sand', 7.77, s * 1.54, { width: 1.55, length: 3.71 }, s * 13)
    p.add('bumper', 5.61, s * 0.93, { width: 0.66, height: 0.3, trim: 'stone' })
  }
  p.run(10.27, { walls: 7 })
  p.layer = 'The hourglass'
  p.neck(2.03)
  p.pair('fire', 0.71, 1.65, 0.92)
  p.add('rotor', 3.31, 0, { length: 1.58, height: 0.21, speed: -52, phase: 17, trim: 'brass' })
  p.pair('obelisk', 5.72, 1.87, 2.62, -24)
  p.run(6.42, { surface: 'wood', trim: 'brass' }, 'bridge')
  p.neck(3.21)
  p.add('pyramidGate', 2.92, -0.23, { width: 1.63, length: 2.41, height: 1.81 })
  p.pair('fire', 1.21, 1.94, 1.12)
  p.prop('palm', 3.7, -3.39, 4.87, 38)
  p.run(5.25)
  p.layer = 'Solar arc'
  p.bend(87, 5.8, 0.208, { rise: 0.58, edgeWidth: 0.31, trim: 'brass' })
  p.prop('pyramid', 1.75, -9.43, 8.35, 13, -0.73)
  p.pair('agave', 1.21, 2.43, 0.95)
  p.prop('sphinx', 0.43, 4.56, 2.72, -58, -0.71)
  p.run(3.64, { surface: 'stone' })
  p.bend(86, 5.8, 0.146, { rise: -0.58, edgeWidth: 0.24, trim: 'brass' })
  p.pair('fire', 1.63, 2.04, 1.02)
  p.prop('acacia', 5.82, -5.81, 5.18, 7)
  p.prop('camel', 4.89, 3.98, 1.93, -13)
  p.add('sand', 3.19, -1.03, { width: 1.06, length: 3.35 })
  p.add('bumper', 4.97, 0.62, { width: 0.7, height: 0.33, trim: 'brass' })
  p.run(7.86)
  p.pair('obelisk', 4.16, 4.02, 4.21, -21)
  p.pair('fire', 0.38, 2.4, 0.96)
  p.prop('ruins', 9.83, -3.61, 4.82, 36)
  p.finish(6.34, 0.96, -0.82)
  return course('sands-of-time', 'Sands of Time', 4, 'giza', p.parts, {
    wind: 4.7,
    bearing: -124,
    gust: 0.43,
    daylight: 0.78,
    turf: '#34795d',
    border: 'brass',
  })
}

/** A descending spiral skirts a shaft of open water. The shorter line
 * carries a broken pier to the left bank. Both paths rejoin at water level. */
function cenoteDive() {
  const p = new Path([], point(0, 4.6, 1.8), 3.29, 0, 'Forest rim')
  p.add('tee', 1.8)
  p.prop('palm', 5.57, -3.42, 5.9, 37, -0.63)
  p.prop('waterfall', 10.81, -7.11, 8.8, -34, -5.57)
  p.prop('cliff', 10.92, -8.13, 9.21, -24, -5.39)
  p.pair('flowers', 3.46, 2.07, 0.81)
  p.prop('fern', 8.37, 2.74, 1.57)
  p.pair('lantern', 5.86, 2.03, 0.77)
  p.add('inlay', 6.83, -0.24, { surface: 'wood', width: 1.13, length: 4.31 }, -11)
  p.add('bumper', 7.08, 0.64, { width: 0.73, trim: 'wood' })
  p.run(10.92, { walls: 7 })
  p.bend(-96, 5.82, 0.169, { rise: -1.6, trim: 'wood', edgeWidth: 0.27 })
  p.pair('fern', 1.74, 2.51, 1.38)
  p.add('cave', 3.77, -0.22, { width: 1.65, height: 1.86, length: 4.28 })
  p.prop('stalagmite', 5.47, 3.19, 3.33, -5)
  p.prop('waterfall', 4.84, 5.97, 7.63, 31, -3.91)
  p.prop('cliff', 5.18, 7.28, 8.49, 26, -3.96)
  p.run(7.52, { shelter: 0.98 })
  p.bend(-96, 5.41, 0.193, { rise: -0.64, trim: 'wood' })
  p.layer = 'Broken pier'
  p.neck(5.46, 'wood')
  p.pair('windsock', 2.18, 3.46, 2.22, 35)
  p.pair('lantern', 4.02, 3.09, 0.72)
  p.run(4.9)
  const jump = p.branch(0, -1.47)
  jump.width = 2.52
  jump.run(2.05, { rise: 0.28, surface: 'wood', trim: 'brass' }, 'ramp')
  jump.pos = offset(jump.pos, jump.yaw, 4.36, 0, -2.16)
  jump.run(5.31, { trim: 'brass' }, 'landing')
  const ford = p.branch(0, 1.674)
  ford.width = 2.112
  ford.layer = 'Riverwalk'
  ford.run(7.97, { rise: -1.88, surface: 'wood', trim: 'wood' }, 'bridge')
  ford.add('inlay', 1.7, -0.46, { width: 1.18, length: 2.4, surface: 'rough' })
  ford.run(3.75)
  p.span(-0.21, 0.618)
  p.prop('palm', 5.98, 4.67, 6.74, -32, -3.08)
  p.prop('lotus', 6.44, -4.59, 1.55, 27, -3.28)
  p.pos = offset(p.pos, p.yaw, 11.72, 0, -1.88)
  p.span(-0.21, 0.618)
  p.layer = 'Blue pool'
  p.add('water', 3.6, 1.41, { width: 1.32, length: 2.84 })
  p.prop('waterfall', 3.1, -5.49, 6.61, 67, -1.44)
  p.prop('cliff', 3.21, -6.8, 7.85, 34, -1.58)
  p.pair('geode', 1.81, 3.53, 1.76, 21, -0.32)
  p.run(6.39)
  p.neck(2.49)
  p.pair('lantern', 0.62, 2.88, 0.96)
  p.pair('fern', 2.75, 4.09, 1.6)
  p.prop('palm', 8.65, 1.44, 6.99, 51, -0.74)
  p.finish(6.84, 1.18, -0.73)
  return course('cenote-dive', 'Cenote Dive', 4, 'cenote', p.parts, {
    wind: 5.1,
    bearing: 127,
    gust: 0.29,
    daylight: 0.58,
    turf: '#2b9264',
    border: 'wood',
    lights: 1.3,
    weather: 'fireflies',
  })
}
/** A long links zigzag. Both angled returns are playable stone. Keep the
 * long line off the row of grass tongues or stop short and set the angle. */
function heatherLoop() {
  const p = new Path([], point(0, 0.65, 1.96), 3.51, 0, 'The links')
  p.add('tee', 1.96)
  p.prop('pine', 16.43, -4.76, 5.27, 7, -0.83)
  p.prop('castle', 23.8, -10.65, 9.23, 31, -1.43)
  p.prop('pine', 6.42, -3.4, 6.25, 18)
  p.prop('birch', 5.04, 3.54, 4.75, -18)
  p.pair('wildflowers', 3.04, 2.18, 0.81)
  p.pair('wildflowers', 8.57, 2.29, 0.7)
  p.pair('fire', 10.27, 2.21, 0.94)
  p.prop('windsock', 6.48, 2.22, 2.23)
  p.run(5.43, { walls: 7 })
  p.run(5.42, { rise: 0.31 }, 'hill')
  p.add('castleGate', 2.52, 0.38, { width: 1.55, height: 1.68, length: 2.31 })
  p.run(4.72)
  p.cushion(1, 'stone')
  p.layer = 'The rough'
  p.neck(5.66, 'stone')
  for (let i = 0; i < 3; i++) {
    const s = i === 1 ? -1 : 1
    p.add('inlay', 3.1 + 4 * i, 1.1 * s, { width: 3.37, length: 1.92, surface: 'rough' }, -s * 13)
    p.add('sand', 3.24 + i * 4, -2.14 * s, { width: 1.24, length: 2.38 })
    p.prop('wildflowers', 3.2 + i * 4, -3.26 * s, 0.7)
    p.prop('rock', 4.3 + i * 4, -3.59 * s, 1.72)
  }
  p.pair('pine', 1.15, 4.59, 4.63, 31)
  p.run(14.86)
  p.neck(3.21, 'stone')
  p.layer = 'Sea stack'
  p.bend(-134, 4.87, 0.152, { rise: 1.15, edgeWidth: 0.28, trim: 'stone' })
  p.pair('fire', 0.71, 2.36, 0.87)
  p.prop('tower', 6.62, 5.51, 5.23, 11, -1.61)
  p.neck(2.16, 'stone')
  p.add('slider', 3.49, 0, { width: 1.57, length: 0.57, height: 0.31, speed: 91, phase: 110 })
  p.run(7.32, { surface: 'wood', trim: 'wood' }, 'bridge')
  p.neck(3.21)
  p.layer = 'The croft'
  p.bend(-67, 4.79, 0.163, { rise: -1.16, edgeWidth: 0.26 })
  p.prop('ruins', 2.17, 5.92, 4.15, -32, -0.86)
  p.prop('pine', 4.61, -4.28, 5.49, 19)
  p.prop('windsock', 2.76, -1.98, 2.58)
  p.pair('wildflowers', 5.7, 2.37, 0.73)
  p.add('sand', 3.92, -0.81, { width: 1.48, length: 2.65 })
  p.run(7.96)
  p.pair('fire', 0.75, 3.14, 0.99)
  p.prop('ruins', 4.16, -5.71, 3.54, -24, -0.78)
  p.prop('birch', 5.97, 4.76, 5.47, 11, -0.41)
  p.finish(6.74, 0.92, 0.71)
  return course('heather-loop', 'Heather Loop', 5, 'highlands', p.parts, {
    wind: 9.16,
    bearing: -87,
    gust: 0.48,
    daylight: 0.72,
    turf: '#528945',
    border: 'stone',
  })
}

/** A waving promenade above the bay. Players can ride the bank on the
 * two downhill turns and thread a narrow island between twin pools. */
function sugarloaf() {
  const p = new Path([], point(0, 5.53, 2.06), 3.44, 0, 'Summit')
  p.add('tee', 2.06)
  p.pair('palm', 5.42, 3.29, 5.57, 26, -0.41)
  p.pair('flowers', 3.95, 2.31, 0.68, 19)
  p.pair('gardenLight', 8.84, 2.15, 1.14, 27)
  p.prop('windsock', 6.31, -2.23, 2.8)
  p.prop('agave', 7.54, 3.11, 0.91)
  p.add('shutters', 7.15, 0.15, {
    width: 2.14,
    length: 0.52,
    height: 0.38,
    phase: 14,
    speed: 71,
    trim: 'brass',
  })
  p.run(10.73, { walls: 7 })
  p.layer = 'The wave'
  p.bend(73, 5.31, 0.218, { rise: -1.78, edgeWidth: 0.27, trim: 'wood' })
  p.prop('palm', 0.96, -3.6, 6.8, -67, -1.71)
  p.pair('flowers', 1.34, 2.21, 0.77)
  p.run(3.31, { surface: 'wood' }, 'bridge')
  p.bend(-107, 5.76, 0.177, { rise: -1.59, edgeWidth: 0.24, trim: 'wood' })
  p.pair('gardenLight', 0.43, 3.72, 0.93)
  p.prop('skyscraper', 5.05, 9.25, 5.72, 22, -3.12)
  p.prop('palm', 5.81, -7.12, 6.7, 4, -2.87)
  p.neck(6.32)
  p.layer = 'Tidal gardens'
  for (const s of [-1, 1]) {
    p.add('water', 4.73, s * 1.77, { width: 2.39, length: 4.7 })
    p.prop('lotus', 3.43, s * 3.86, 1.58, 24, -3.11)
    p.prop('flowers', 7.58, s * 3.71, 0.92)
  }
  p.add('inlay', 4.71, 0, { width: 1.12, length: 4.83, surface: 'stone' })
  p.add('turnstile', 8.97, 0, { length: 2.69, phase: -37, speed: 39, trim: 'wood' })
  p.run(11.31)
  p.neck(3.48)
  p.cushion(1, 'brass')
  p.layer = 'The beach'
  p.pair('gardenLight', 0.84, 2.16, 1.03)
  p.add('sand', 3.16, 1.09, { width: 1.16, length: 3.27 })
  p.prop('palm', 4.94, 3.92, 5.16, 51)
  p.prop('parasol', 3.08, -3.46, 2.31, 21, -0.34)
  p.prop('lounger', 4.19, -3.42, 0.78, 6, -0.3)
  p.run(7.28)
  p.bend(124, 5.25, 0.213, { rise: -1.61, edgeWidth: 0.28, trim: 'brass' })
  p.pair('flowers', 1.48, 2.04, 0.71)
  p.prop('windsock', 3.62, -2.16, 2.61)
  p.neck(2.58)
  p.add('gate', 3.42, 0.22, { width: 1.39, height: 1.27, length: 0.49 })
  p.run(6.28, { surface: 'wood' }, 'bridge')
  p.layer = 'Copacabana'
  p.pair('gardenLight', 1.87, 4.42, 1.12)
  p.prop('palm', 6.83, -5.77, 6.77, 37, -0.97)
  p.prop('palm', 7.19, 4.62, 4.89, -58, -0.73)
  p.prop('parasol', 8.88, -1.91, 2.41, 18)
  p.finish(7.68, 1.26, -0.62)
  return course('sugarloaf', 'Sugarloaf', 5, 'rio', p.parts, {
    wind: 7.85,
    bearing: 127,
    gust: 0.37,
    daylight: 0.74,
    turf: '#258863',
    border: 'wood',
  })
}

export function expedition() {
  return [
    sunVault(),
    jadeHollow(),
    crownKeep(),
    auroraPass(),
    neonCascade(),
    sandsOfTime(),
    cenoteDive(),
    heatherLoop(),
    sugarloaf(),
  ]
}
