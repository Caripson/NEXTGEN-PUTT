/** Build plain JSON originals from the very same parts used by Course Studio. */
import { writeFileSync, mkdirSync } from 'node:fs'
import {
  DEG,
  offset,
  defaults,
  type Hole,
  envelope,
  part,
  point,
  type Conditions,
  type Part,
  type Place,
  type Kind,
  type Point,
} from '../src/course/model'
import { soften, unitOutline } from '../src/course/contour'
import { example, scenes } from '../src/editor/scenes'
import { expedition } from './expedition'
import { trackSection } from '../src/course/geometry'
import { schema, writeCourse } from '../src/course/format'

const tour: Hole[] = []
let parts: Part[] = []
function add(kind: Kind, x: number, z: number, yaw = 0, props: Partial<Part> = {}, y = 0) {
  const piece = { ...part(kind, 'p' + (parts.length + 1), x, z, y, yaw), ...props }
  parts.push(piece)
  return piece
}
function after(p: Part, kind: Kind, props: Partial<Part>) {
  const { center, yaw } = trackSection(p, 1)
  return add(kind, center.x, center.z, yaw, props, center.y)
}
function rail(a: Point, b: Point, props: Partial<Part> = {}) {
  return add(
    'rail',
    (a.x + b.x) / 2,
    (a.z + b.z) / 2,
    (Math.atan2(b.x - a.x, a.z - b.z) * 180) / Math.PI,
    { length: Math.hypot(a.x - b.x, a.z - b.z), ...props },
    (a.y + b.y) / 2,
  )
}
function save(
  place: Place,
  name: string,
  par: number,
  changes: Partial<Conditions> = {},
  revision = 1,
) {
  const hole = {
    id: place,
    revision,
    name,
    par,
    conditions: { ...defaults(place), ...changes },
    parts,
  }
  writeFileSync('public/holes/' + place + '.ngputt.json', writeCourse(envelope([hole])) + '\n')
  tour.push(hole)
  parts = []
}
function krabi() {
  add('tee', 0, 0)
  add('straight', 0, 2, 0, { width: 2.44, length: 4.28, surface: 'wood', walls: 7 })
  add('straight', 0, -2.28, 0, { width: 4.2, length: 2.22, walls: 3 })
  for (const s of [-1, 1])
    rail(point(s * 1.22, 0, -2.28), point(s * 2.1, 0, -2.28), { trim: 'wood', height: 0.18 })
  add('ramp', 0, -4.5, 0, { width: 1.75, length: 1.6, rise: 0.51, walls: 1 })
  rail(point(-2.1, 0, -4.5), point(-0.875, 0, -4.5))
  const turn = add('curve', 1.45, -4.5, 0, { width: 1.3, length: (2 * Math.PI) / 3, turn: 60 })
  const pier = after(turn, 'bridge', { width: 1.65, length: 3, surface: 'felt' })
  const arc = after(pier, 'curve', { width: 1.85, length: (3.3 * Math.PI * 5) / 6, turn: -150 })
  const { center } = trackSection(arc, 1)
  after(arc, 'straight', { width: 1.85, length: center.x - 2.8 })
  const back = center.z - 0.925
  add('landing', 0, -9.13, 0, { width: 5.6, length: -back - 9.13, walls: 1 })
  rail(point(2.8, 0, -9.13), point(2.8, 0, center.z + 0.925), { trim: 'wood', height: 0.18 })
  add('green', 0, back, 0, { width: 5.6, turn: 180 })
  add('cup', 0, -13.76)
  for (const [x, z, height] of [
    [-1.42, -2.26, 0.52],
    [1.42, -2.26, 0.52],
    [-2.98, -9.35, 0.75],
    [2.98, -9.35, 0.75],
    [4.97, -6.48, 0.7],
    [7.84, -10.75, 0.82],
    [-2.94, -14.76, 0.82],
  ]) {
    add('decor', x, z, 0, { decor: 'lantern', height })
  }
  add('decor', -3.85, -11.9, 27, { decor: 'palm', height: 5.8 }, -0.52)
  add('decor', 3.65, -16, -75, { decor: 'palm', height: 4.5 }, -0.49)
  add('decor', -5.17, -3.51, 110, { decor: 'palm', height: 6.7 }, -0.74)
  add('decor', 3.84, -3.21, -54, { decor: 'palm', height: 4.42 }, -0.84)
  save('krabi', 'Last Light', 4, { wind: 1.7, bearing: 77, gust: 0.32, turf: '#329963' })
}
function bunker(nodes: number[][]) {
  const softened = soften(soften(nodes.map(([x, z]) => ({ x, z }))))
  return unitOutline(softened).map((p) => ({ x: +p.x.toFixed(5), z: +p.z.toFixed(5) }))
}
function tylosand() {
  add('tee', 0, 0)
  const start = add('straight', 0, 1.22, 0, { width: 3.1, length: 3.87, walls: 7 })
  const crest = after(start, 'hill', { width: 3.1, length: 4.7, height: 0.28 })
  after(crest, 'straight', { width: 3.1, length: 2.9, walls: 3 })
  add('green', 0, -10.65, 0, { width: 4.04, turn: 254 })
  add('cup', 0, -10.89)
  add('sand', -1.18, -8.22, 0, {
    length: 1.52,
    width: 0.73,
    outline: bunker([
      [0, 0],
      [0.43, 0.04],
      [0.84, 0.23],
      [0.66, 0.47],
      [1, 0.68],
      [0.79, 1],
      [0.18, 0.92],
      [0, 0.82],
    ]),
  })
  add('sand', 1.17, -2.14, 0, {
    length: 0.94,
    width: 0.72,
    outline: bunker([
      [1, 0],
      [0.46, 0.01],
      [0.035, 0.13],
      [0, 0.425],
      [0.287, 0.66],
      [0.337, 0.98],
      [0.82, 1],
      [1, 0.93],
    ]),
  })
  for (const s of [-1, 1]) {
    add('decor', s * 2.83, -4.7, 0, { decor: 'reeds', height: 1.08 }, -0.28)
    add('decor', s * 3.06, -5.7, 0, { decor: 'reeds', height: 1.32 }, -0.28)
    add('decor', s * 2.61, -11.3, 0, { decor: 'flowers', height: 0.94 }, -0.18)
  }
  save(
    'tylosand',
    'West Coast Welcome',
    2,
    {
      wind: 1.18,
      bearing: 106,
      gust: 0.17,
      turf: '#42a962',
      border: 'stone',
      daylight: 0.74,
    },
    2,
  )
}
function stockholm() {
  add('tee', 0, 0)
  add('straight', 0, 1.52, 0, { width: 3.1, length: 4.77, walls: 7 })
  add('straight', 0, -3.25, 0, { width: 3.1, length: 3.1, walls: 0 })
  rail(point(-1.55, 0, -3.25), point(1.55, 0, -6.35), { trim: 'brass', height: 0.27 })
  add('straight', 1.55, -4.8, 90, { width: 3.1, length: 4.78, walls: 3 })
  add('green', 6.33, -4.8, 90, { width: 3.1, turn: 180 })
  add('cup', 6.54, -4.95)
  add('decor', 3.24, -1.62, 0, { decor: 'redHouse', height: 2.26 }, -0.18)
  add('decor', -2.46, -5.7, 0, { decor: 'buoy', height: 1.04 }, -0.8)
  add('decor', 7.54, -2.36, 0, { decor: 'buoy', height: 1.04 }, -0.8)
  save('stockholm', 'The Bank Shot', 2, {
    wind: 2.05,
    bearing: 55,
    gust: 0.29,
    border: 'wood',
    turf: '#329669',
    daylight: 0.85,
  })
}
function vik() {
  add('tee', 0, 0)
  add('straight', 0, 1.42, 0, { width: 4.4, length: 4.62, walls: 7 })
  const safe = { width: 1.55, shelter: 1 }
  const out = add('curve', 1.425, -3.2, 0, { ...safe, length: (2 * Math.PI) / 3, turn: 60 })
  const sweep = after(out, 'curve', { ...safe, length: (3.2 * 2 * Math.PI) / 3, turn: -120 })
  const last = after(sweep, 'curve', { ...safe, length: (2 * Math.PI) / 3, turn: 60 })
  const z = trackSection(last, 1).center.z
  add('bridge', 0, -3.2, 0, { width: 1.03, length: -z - 3.2, walls: 0, surface: 'stone' })
  rail(point(-2.2, 0, -3.2), point(-0.515, 0, -3.2), { trim: 'stone' })
  rail(point(-2.2, 0, z), point(-0.515, 0, z), { trim: 'stone' })
  add('straight', 0, z, 0, { width: 4.4, length: 1.84 })
  add('green', 0, z - 1.84, 0, { width: 4.4, turn: 180 })
  add('cup', -0.13, z - 2.1)
  save('vik', 'Black Sand', 3, {
    wind: 9.6,
    bearing: 94,
    gust: 0.47,
    turf: '#2a967a',
    border: 'stone',
    daylight: 0.65,
  })
}
function kinderdijk() {
  add('tee', 0, 0)
  add('straight', -0.8, 1.7, 0, { width: 4.8, length: 5.7, walls: 7 })
  const side = { width: 1.52, shelter: 0.75, surface: 'wood' as const }
  const out = add('curve', -2.44, -4, 0, { ...side, length: (2 * Math.PI) / 4, turn: -45 })
  const sweep = after(out, 'curve', { ...side, length: (2.55 * Math.PI) / 2, turn: 90 })
  const last = after(sweep, 'curve', { ...side, length: (2 * Math.PI) / 4, turn: -45 })
  const z = trackSection(last, 1).center.z
  add('straight', 0, -4, 0, { width: 3.2, length: -z - 4 })
  add('gate', 0, -6.72, 0, { width: 2.83, height: 1.54, speed: 57, phase: 15, trim: 'stone' })
  add('straight', -0.8, z, 0, { width: 4.8, length: 2.85, walls: 11 })
  add('cup', 0, z - 1.69)
  for (const s of [-1, 1]) add('decor', s * 1.82, -6.69, 0, { decor: 'flowers', height: 0.48 }, -0.14)
  save('kinderdijk', 'Mill Timing', 3, {
    wind: 4.26,
    bearing: 256,
    gust: 0.2,
    turf: '#4ba756',
    border: 'wood',
    daylight: 0.98,
  })
}
function madeira() {
  const y = 5.05
  add('tee', 0, 0, 0, {}, y)
  const start = add('straight', 0, 1.42, 0, { width: 3.2, length: 4.52, walls: 7 }, y)
  const bank = after(start, 'bank', {
    width: 3.2,
    length: 4.7 * 136 * DEG,
    turn: 136,
    rise: -0.5,
    bank: 0.36,
    edgeWidth: 0.64,
  })
  const finish = after(bank, 'straight', { width: 3.2, length: 3.56 })
  const { center, yaw } = trackSection(finish, 1)
  after(finish, 'green', { width: 3.2, turn: 180 })
  const pin = offset(center, yaw, 0.12)
  add('cup', pin.x, pin.z, 0, {}, pin.y)
  for (const s of [0, 0.28, 0.69, 1]) {
    const { left, yaw } = trackSection(bank, s)
    const p = offset(left, yaw, 0, -0.43)
    add('decor', p.x, p.z, yaw, { decor: 'flowers', height: 0.84 }, p.y - 0.043)
  }
  save(
    'madeira',
    'Atlantic Curve',
    3,
    {
      wind: 3.46,
      bearing: 112,
      gust: 0.41,
      turf: '#3d996f',
      border: 'stone',
      daylight: 0.96,
    },
    2,
  )
}
function wadi() {
  add('tee', 0, 0)
  add('straight', 2.4, 1.5, 0, { width: 7.8, length: 8.05, walls: 7, shelter: 0.54 })
  rail(point(-1.5, 0, -6.55), point(3.2, 0, -6.55), { trim: 'stone' })
  rail(point(-1.5, 0, -3.45), point(1.55, 0, -6.5), { trim: 'brass', height: 0.28 })
  // Stop short of the cliff wall. This keeps 1.35 m open for the route around the sand.
  rail(point(3.2, 0, -3.4), point(4.95, 0, -5.15), { trim: 'brass', height: 0.28 })
  rail(point(1.25, 0, -3.36), point(2.84, 0, -3.36), { trim: 'stone', height: 0.27 })
  add('sand', 2.55, -1.51, 0, {
    length: 2.42,
    width: 2.28,
    outline: bunker([
      [0, 0.16],
      [0.27, 0],
      [0.74, 0.07],
      [1, 0.307],
      [0.69, 0.591],
      [0.97, 0.78],
      [0.82, 1],
      [0.37, 0.91],
      [0.24, 0.66],
      [0, 0.521],
    ]),
  })
  add('straight', 4.75, -6.55, 0, { width: 3.1, length: 5.05, shelter: 0.32 })
  add('green', 4.75, -11.6, 0, { width: 3.1, turn: 180 })
  add('cup', 4.43, -11.89)
  add('decor', -2.17, -6.03, 0, { decor: 'rock', height: 1.06 })
  add('decor', 6.82, -4.03, 0, { decor: 'rock', height: 0.69 })
  save(
    'wadi',
    'Echo Canyon',
    3,
    {
      wind: 3.5,
      bearing: 62,
      gust: 0.38,
      turf: '#589862',
      border: 'stone',
      daylight: 0.64,
    },
    3,
  )
}
function kyoto() {
  add('tee', 0, 0, -18)
  add('straight', 0, 1.62, 0, { width: 5.14, length: 4.62, walls: 7 })
  rail(point(-0.59, 0, -3), point(0.59, 0, -3), { trim: 'wood' })
  let z = 0
  for (const side of [-1, 1]) {
    const rise = side === -1 ? 1.32 : 0
    const base = { width: 1.98, shelter: side === 1 ? 0.96 : 0.44 }
    const climb = add('straight', side * 1.58, -3, 0, { ...base, length: 3.1, rise })
    const bend = after(climb, 'curve', { ...base, length: 1.55 * 36 * DEG, turn: -side * 36 })
    const cross = after(bend, side < 0 ? 'bridge' : 'straight', {
      ...base,
      length: (2 * Math.abs(trackSection(bend, 1).center.x)) / Math.sin(36 * DEG),
    })
    const exit = after(cross, 'curve', { ...base, length: 1.55 * 36 * DEG, turn: side * 36 })
    const run = after(exit, 'straight', { ...base, length: 3.1, rise: -rise })
    z = trackSection(run, 1).center.z
  }
  rail(point(-0.59, 0, z), point(0.59, 0, z), { trim: 'wood' })
  add('straight', 0, z, 0, { width: 5.14, length: 3.32, walls: 11 })
  add('cup', 1.58, z - 1.97)
  for (const s of [-1, 1])
    for (const pos of [-2.7, -8.6, z - 1.48])
      add('decor', s * 2.85, pos, 0, { decor: 'lantern', height: 1.17 }, -0.23)
  save(
    'kyoto',
    'Bamboo Split',
    3,
    {
      wind: 1.29,
      bearing: 102,
      gust: 0.28,
      turf: '#579e55',
      border: 'wood',
      daylight: 0.73,
      petalDrag: true,
    },
    2,
  )
}
function singapore() {
  add('tee', 0, 0, -13, {}, 4.2)
  add('straight', 0, 1.55, 0, { width: 4, length: 5.95, walls: 7 }, 4.2)
  add('straight', 1.2, -4.4, 0, { width: 1.6, length: 6, rise: -1.9, trim: 'brass' }, 4.2)
  add(
    'landing',
    -1.73,
    -7.12,
    -14,
    { width: 1.21, length: 3.28 / Math.cos(14 * DEG) + 0.16, walls: 3, trim: 'brass' },
    2.3,
  )
  add('straight', -1.6, -10.4, 0, { width: 7.4, length: 5.35, walls: 11 }, 2.3)
  rail(point(2.1, 2.3, -10.4), point(2, 2.3, -10.4), { trim: 'brass' })
  rail(point(-5.3, 2.3, -10.4), point(-3.17, 2.3, -10.4), { trim: 'brass' })
  rail(point(-1.94, 2.3, -10.4), point(0.4, 2.3, -10.4), { trim: 'brass' })
  add('cup', -3.72, -14.85, 0, {}, 2.3)
  save('singapore', 'Skyline Drop', 4, {
    wind: 4.6,
    bearing: 82,
    gust: 0.37,
    turf: '#23897e',
    border: 'rubber',
    daylight: 0.15,
  })
}
tylosand()
stockholm()
vik()
kinderdijk()
madeira()
wadi()
kyoto()
singapore()
krabi()
mkdirSync('public/examples', { recursive: true })
const challenges = expedition()
for (const hole of challenges)
  writeFileSync('public/holes/' + hole.id + '.ngputt.json', writeCourse(envelope([hole])) + '\n')
writeFileSync(
  'public/examples/expedition.ngputt.json',
  writeCourse(envelope(challenges, 'Expedition')) + '\n',
)
writeFileSync(
  'public/examples/grand-tour.ngputt.json',
  writeCourse(envelope([...tour, ...challenges], 'Grand Tour')) + '\n',
)
for (const id of scenes)
  writeFileSync('public/examples/' + id + '.ngputt.json', writeCourse(envelope([example(id)])) + '\n')
writeFileSync(
  'public/examples/world-tour.ngputt.json',
  writeCourse(envelope(tour, 'Mini Golf World Tour')) + '\n',
)
writeFileSync(
  'docs/ngputt.schema.json',
  JSON.stringify(
    { $schema: 'https://json-schema.org/draft/2020-12/schema', title: 'NEXTGEN PUTT 1', ...schema },
    null,
    2,
  ) + '\n',
)
