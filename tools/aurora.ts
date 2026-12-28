/**
 * Norrskensbukten. Example of authoring a Studio hole from TypeScript.
 * Run npx tsx tools/aurora.ts to reproduce the standalone file, or pass
 * several places to compare the same putt across different landscapes.
 * The application only needs the exported JSON.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { strict as assert } from 'node:assert'
import {
  defaults,
  envelope,
  places,
  type Hole,
  type Part,
  type Kind,
  type Decoration,
  type Place,
} from '../src/course/model'
import { readCourse, writeCourse } from '../src/course/format'
import { validate } from '../src/course/validate'
import { trackSection } from '../src/course/geometry'
import { placeName } from '../src/course/catalog'
import { sv } from '../src/lang/sv'

const round = (n: number) => Math.round(n * 1e5) / 1e5
function fjord(place: Place, labelPlace: boolean): Hole {
  const parts: Part[] = []
  const hole: Hole = {
    name: labelPlace ? 'Norrskensbukten · ' + placeName(place, sv.studioLocations) : 'Norrskensbukten',
    id: labelPlace ? 'norrskensbukten-' + place : 'norrskensbukten',
    par: 3,
    revision: 1,
    parts,
    conditions: {
      ...defaults(place),
      border: 'brass',
      turf: '#239487',
      daylight: 0.092,
      cycle: false,
      lights: 1.32,
      sky: { mode: 'polar', azimuth: 4, phase: 0.458 },
      weather: 'clear',
      wind: 3.4,
      bearing: 76,
      gust: 0.4,
    },
  }
  let layer = 'Bryggorna'
  function put(kind: Kind, x: number, z: number, props: Partial<Part> = {}) {
    const p = {
      id: 'p' + (1 + parts.length),
      kind,
      x: round(x),
      y: 0,
      z: round(z),
      yaw: 0,
      layer,
      ...props,
    }
    parts.push(p)
    return p
  }
  // Points are in world metres. Store a local outline so the Studio
  // handles can resize it. An open edge runs to the next vertex.
  function deck(points: [number, number, boolean?][], props: Partial<Part> = {}) {
    const ax = points.map((a) => a[0]),
      az = points.map((a) => a[1])
    const x = (Math.min(...ax) + Math.max(...ax)) / 2,
      z = (Math.min(...az) + Math.max(...az)) / 2
    const width = round(Math.max(...ax) - Math.min(...ax)),
      length = round(Math.max(...az) - Math.min(...az))
    return put('contour', x, z, {
      width,
      length,
      outline: points.map(([a, b, open]) => ({
        x: round((a - x) / width),
        z: round((b - z) / length),
        ...(open ? {} : { rail: true }),
      })),
      ...props,
    })
  }
  put('tee', 0, 0)
  deck(
    [
      [-2.2, 1.58],
      [0.62, 1.58],
      [1.44, 0.72],
      [1.44, -1.55],
      [0.84, -3.1, true],
      [-0.84, -3.1],
      [-1.3, -3.1, true],
      [-3.1, -3.1],
      [-3.1, 0.4],
    ],
    { surface: 'felt' },
  )
  deck([
    [-3.1, -12.7, true],
    [-1.3, -12.7],
    [-0.84, -12.7, true],
    [0.84, -12.7],
    [1.95, -13.7],
    [2.18, -14.53],
    [2.12, -15.31],
    [1.71, -16.14],
    [0.92, -16.72],
    [0, -16.93],
    [-0.95, -16.75],
    [-2.95, -15.63],
    [-3.44, -14.35],
  ])
  put('cup', 0.14, -14.84)

  layer = 'Kristallgången'
  // Two pairs of opposite 60 degree arcs, radius 2 m. Join using the real end sockets.
  let pose = { x: -2.2, z: -3.1, yaw: 0 }
  function bend(turn: number) {
    const p = put('bank', pose.x, pose.z, {
      yaw: pose.yaw,
      turn,
      bank: 0.125,
      width: 1.8,
      length: round((Math.PI * 2) / 3),
      walls: 3,
      trim: 'stone',
      shelter: 0.95,
    })
    const end = trackSection(p, 1)
    pose = { x: end.center.x, z: end.center.z, yaw: end.yaw }
  }
  bend(-60)
  bend(60)
  // Each arc advances 2 sin(60°) m along the pier. The straight fills the gap.
  const span = round(9.6 - 4 * Math.sqrt(3))
  put('straight', pose.x, pose.z, { width: 1.8, length: span, walls: 3, trim: 'stone', shelter: 1 })
  put('cave', pose.x, -7.9, { width: 1.62, height: 1.4, length: 2.55, trim: 'stone' })
  pose.z -= span
  bend(60)
  bend(-60)
  layer = 'Tidvattnet'
  put('bridge', 0, -3.1, { width: 1.68, length: 9.6, walls: 1, trim: 'brass', surface: 'wood' })
  put('orbit', 0, -7.9, {
    width: 1.04,
    length: 0.72,
    height: 0.34,
    speed: 82,
    phase: 13,
    trim: 'brass',
    route: {
      loop: false,
      pins: [
        { x: -0.515, z: -0.36, hold: 15 },
        { x: 0.05, z: 0.17 },
        { x: 0.507, z: 0.32, hold: 19 },
      ],
    },
  })

  // Scene dressing uses a separate part type, with no ball contacts.
  function prop(decor: Decoration, x: number, z: number, height: number, props: Partial<Part> = {}) {
    put('decor', x, z, { height, decor, ...props })
  }
  layer = 'Ljus'
  for (const [x, z] of [
    [-3.28, -2.87],
    [-1.07, -3.1],
    [1.075, -3.1],
    [-1.06, -12.7],
    [1.085, -12.67],
    [-3.42, -12.7],
    [-1.5, -16.68],
    [1.6, -16.72],
  ]) {
    prop('lantern', x, z, 0.59, { mount: 'pier', width: 0.42 })
  }
  prop('spotlight', 1.75, -1.35, 0.67, {
    yaw: -69,
    mount: 'pier',
    width: 0.42,
    color: '#ffb66a',
    lamp: { distance: 1.86, rise: 0, radius: 1.85, intensity: 0.83 },
  })
  prop('spotlight', 1.2, -7.35, 1.22, {
    yaw: -70,
    mount: 'pier',
    width: 0.45,
    color: '#65ebff',
    lamp: { distance: 1.28, rise: 0, radius: 1.78, intensity: 1.4 },
  })
  prop('spotlight', 2.45, -14.7, 1.78, {
    yaw: -92,
    mount: 'rock',
    width: 1.35,
    color: '#ffd66b',
    lamp: { distance: 2.16, rise: 0, radius: 1.85, intensity: 1.24 },
  })
  layer = 'Skäret'
  for (const [x, z, h] of [
    [-5.86, -6.15, 1.28],
    [-2.81, -6.36, 0.74],
    [-2.64, -9.27, 0.89],
    [-5.87, -9.63, 1.17],
  ]) {
    prop('geode', x, z, h, { mount: 'rock', width: h * 1.35, color: x < -4 ? '#a878ff' : '#54dfff' })
  }
  prop('basalt', -6.49, -8.07, 3.8, { y: -0.12, mount: 'rock', width: 3.4 })
  prop('basalt', -6.52, -10.65, 2.1, { y: -0.1, mount: 'rock', width: 2.68 })
  prop('basalt', -6.9, -6.07, 2.62, { y: -0.12, mount: 'rock', width: 2.57 })
  prop('waterfall', -6.6, -7.95, 2.83, { yaw: 94, mount: 'none', y: -0.82 })
  layer = 'Fyrplatsen'
  prop('tower', 4.94, -15.58, 4.7, { mount: 'rock', width: 5.22, color: '#b32f2f' })
  prop('redHouse', 6.98, -12.62, 1.8, { mount: 'pier', width: 2.83, yaw: 24, color: '#c33f2a' })
  prop('pine', 3.42, -16.95, 2.6, { mount: 'rock', width: 1.54 })
  prop('pine', 3.98, -17.88, 3.18, { mount: 'rock', width: 2.65 })
  prop('pine', 7.29, -16.06, 2.14, { mount: 'rock', width: 1.57 })
  prop('boat', 4.24, -7.8, 1.24, { yaw: -32, color: '#e2b964' })
  prop('buoy', 2.65, -4.75, 0.65)
  prop('buoy', 2.35, -10.3, 0.64)
  layer = 'Klipphällar'
  const outline = [
    [-0.29, 0.48],
    [0.2, 0.46],
    [0.44, 0.27],
    [0.49, 0.08],
    [0.38, -0.16],
    [0.27, -0.46],
    [-0.076, -0.401],
    [-0.36, -0.464],
    [-0.49, -0.13],
    [-0.47, 0.15],
  ].map(([x, z]) => ({ x, z }))
  put('island', -0.83, -0.69, {
    y: -0.063,
    mount: 'rock',
    width: 8.84,
    length: 8.8,
    edgeWidth: 1.09,
    outline,
    mounds: [{ x: -0.366, z: -0.203, height: 0.74, radius: 1.14 }],
  })
  put('island', -0.26, -15.93, {
    y: -0.05,
    mount: 'rock',
    width: 11.2,
    length: 8.77,
    edgeWidth: 1.15,
    outline,
    yaw: -20,
    mounds: [{ x: -0.24, z: -0.25, height: 1, radius: 1.1 }],
  })
  prop('rock', -3.9, -2.14, 0.66, { mount: 'rock', width: 1.04 })
  prop('rock', -3.94, -3.01, 0.57, { mount: 'rock', width: 0.83 })
  prop('reeds', 1.67, -2.26, 0.42, { mount: 'none' })
  prop('reeds', 1.98, -1.85, 0.57, { mount: 'none' })
  prop('reeds', 1.93, -1.06, 0.53, { mount: 'none' })
  prop('wildflowers', 1.8, -0.52, 0.49, { mount: 'none', color: '#b8aaff' })
  prop('wildflowers', 1.91, -2.23, 0.54, { mount: 'none', color: '#e4a4ff' })
  prop('wildflowers', -2.95, -15.96, 0.79, { mount: 'none', color: '#d9b8ff' })
  prop('wildflowers', -2.65, -16.37, 0.68, { mount: 'none', color: '#aaaaff' })
  prop('pine', -3.11, -17.02, 3.8, { mount: 'rock', width: 2.3 })
  prop('pine', -2.04, -17.36, 2.4, { mount: 'rock', width: 1.92 })
  prop('pine', -4.1, -16.24, 2.2, { mount: 'rock', width: 1.57 })
  return hole
}

export function auroraExport(settings: readonly string[] = []): string {
  const keys = settings.length ? settings : ['highlands']
  if (new Set(keys).size !== keys.length) throw Error('Use each place once.')
  const holes = keys.map((key) => {
    const place = places.find((p) => p === key)
    if (!place) throw Error('Choose a place from ' + places.join(', '))
    return fjord(place, keys.length > 1 || place !== 'highlands')
  })
  const file = writeCourse(envelope(holes, 'Norrskensbukten'))
  // Reopen the result through the same importer as a player's file.
  for (const h of readCourse(file).holes) assert.deepEqual(validate(h), [])
  return file
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = auroraExport(process.argv.slice(2))
  const dest = '.artifacts/aurora.ngputt.json'
  mkdirSync('.artifacts', { recursive: true })
  writeFileSync(dest, file)
  console.log(dest)
}
