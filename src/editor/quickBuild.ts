import {
  defaults,
  isTrack,
  part,
  point,
  seeded,
  type Hole,
  type Part,
  type Place,
  type Point,
} from '../course/model'
import { compile } from '../course/geometry'
import { planPath, pathDefaults } from './route'
import { Landscape } from './landscape'
import { Sculpt } from './sculpt'
import { defaultsFor } from './palette'

export const layouts = ['line', 'elbow', 'swing', 'return', 'fly', 'loop'] as const
export const challenges = [
  'none',
  'bumper',
  'sand',
  'gate',
  'pendulum',
  'orbit',
  'shutters',
  'cave',
  'pyramidGate',
  'castleGate',
] as const
export const lengths = ['short', 'regular', 'long'] as const
export const buildSurfaces = ['felt', 'wood', 'stone'] as const
export type Layout = (typeof layouts)[number]
export type Challenge = (typeof challenges)[number]
export interface Recipe {
  layout: Layout
  length: (typeof lengths)[number]
  width: 1.8 | 2.4 | 3
  mirror: boolean
  bank: boolean
  surface: (typeof buildSurfaces)[number]
  challenge: Challenge
  place: Place
  light: 'local' | 'day' | 'gold' | 'night'
  wind: number
  scenery: boolean
  island: boolean
  seed: number
  par?: number
}

export const recipe = (): Recipe => ({
  layout: 'elbow',
  length: 'regular',
  width: 2.4,
  mirror: false,
  bank: true,
  surface: 'felt',
  challenge: 'bumper',
  place: 'krabi',
  light: 'local',
  wind: 1.6,
  scenery: true,
  island: true,
  seed: 42,
})

// Reserve the first flat 4 m for a challenge. The step down on the loop
// is on the far side, leaving the full crossing level on both decks.
function anchors(r: Recipe) {
  const rand = seeded(r.seed ^ 0x7ab5983)
  const scale = { short: 0.9, regular: 1, long: 1.15 }[r.length]
  const run = (base: number) => (1 + (rand() - 0.5) * 0.08) * scale * base
  const side = r.mirror ? -1 : 1
  const a = run(8.6),
    w = run(6.6) * side
  const start = point()
  switch (r.layout) {
    case 'line':
      return [start, point(0, 0, -run(10.2))]
    case 'fly':
      return [start, point(0, 0, -run(12.6))]
    case 'elbow':
      return [start, point(0, 0, -a), point(w, 0, -a - rand() * 3)]
    case 'swing':
      return [start, point(0, 0, -a), point(w, 0, -a - 4.2), point(w, 0, -a - run(10.4))]
    case 'return':
      return [start, point(0, 0, -a), point(w, 0, -a), point(w, 0, -a + run(7.5))]
    case 'loop': {
      const drop = 1.22,
        x = run(7.74) * side,
        z = -run(11.45)
      return [
        point(0, drop, 0),
        point(0, drop, z),
        point(x, 0, z),
        point(x, 0, -5),
        point(-run(4.5) * side, 0, -5),
      ]
    }
  }
}

function obstacles(r: Recipe, tee: Point): Part[] {
  const { challenge, width } = r
  if (challenge === 'none') return []
  const side = r.mirror ? -1 : 1
  const obj = (id: string, z: number, x = 0): Part => ({
    ...defaultsFor(challenge),
    id: 'event-' + id,
    x: x * side,
    y: tee.y,
    z: -z,
  })
  if (challenge === 'bumper')
    return [1, -1].map((s, i) => ({
      ...obj(String(i), 2.02 + i * 1.35, s * width * 0.215),
      width: width * 0.222,
    }))
  if (challenge === 'sand')
    return [1, -1].map((s, i) => ({
      ...obj(String(i), 1.97 + i * 1.45, s * width * 0.26),
      width: width * 0.46,
      length: 1.24,
      drape: true,
      outline: Array.from({ length: 24 }, (_, j) => {
        const a = (j * Math.PI) / 12
        return { x: Math.cos(a) * (0.435 + 0.06 * Math.sin(3 * a)), z: Math.sin(a) * 0.493 }
      }),
    }))
  const p = obj('1', 2.62)
  if (challenge === 'pendulum') p.width = width - 0.31
  if (challenge === 'gate') p.width = width * 0.89
  if (challenge === 'orbit') p.width = width - 0.62
  if (challenge === 'shutters') {
    p.width = width * 0.55
    p.length = width * 0.27
  }
  if (challenge === 'cave') p.width = width * 0.65
  return [p]
}

/** Quick build only composes standard parts. Keep the IDs stable while
 * browsing variants and give each finished design its own hole ID. */
export function generate(r: Recipe, name: string, id: string) {
  const pins = anchors(r)
  const plan = planPath(pins, {
    ...pathDefaults(true),
    width: r.width,
    surface: r.surface,
    round: true,
    bank: r.bank,
    radius: 2.56,
  })
  if (plan.problem) throw new RangeError(plan.problem)
  const parts = plan.pieces
  if (r.layout === 'fly') {
    const flat = parts[1]
    const end = flat.length! - flat.z
    const gap = { short: 1.22, regular: 1.75, long: 2.17 }[r.length]
    const lip = 6.37
    // Narrow flight gap even on a short setup, 370 mm of rise. Only
    // the run-up uses the selected surface so the landing remains readable.
    parts.splice(
      1,
      1,
      { ...flat, length: 4.77 + flat.z },
      { ...part('ramp', 'jump', 0, -4.77), width: r.width, surface: r.surface, rise: 0.37 },
      {
        ...part('landing', 'target', 0, -lip - gap),
        width: r.width,
        surface: 'felt',
        length: end - lip - gap,
      },
    )
    for (const p of parts) if (p.kind === 'green') p.surface = 'felt'
    plan.length += Math.hypot(1.6, 0.37) - 1.6
  }
  if (r.layout === 'loop') parts[1].kind = 'bridge'
  parts.push(...obstacles(r, pins[0]))
  const conditions = defaults(r.place)
  conditions.wind = r.wind
  if (r.light !== 'local') {
    conditions.daylight = { day: 0.88, gold: 0.36, night: 0.084 }[r.light]
    conditions.cycle = false
  }
  if (r.place === 'giza' || r.place === 'singapore' || r.place === 'kyoto') conditions.border = 'brass'
  if (r.place === 'highlands' || r.place === 'vik' || r.place === 'madeira') conditions.border = 'stone'
  const par = r.par ?? { line: 2, elbow: 3, swing: 3, return: 4, fly: 3, loop: 5 }[r.layout]
  const hole: Hole = { id, revision: 1, name, par, conditions, parts }
  if (r.island) {
    const pad = new Sculpt(compile(hole))
    pad.change({ kind: 'island' })
    if (!pad.coast(r.seed)) pad.wrap()
    const island = pad.plan.part
    if (!island) throw new RangeError(pad.plan.problem)
    parts.push({ ...island, id: 'shore' })
  }
  if (r.scenery) {
    const brush = new Landscape(compile(hole))
    brush.style = {
      ...brush.style,
      seed: r.seed,
      size: 0.86,
      density: 0.44,
      radius: 1.85,
      margin: 0.48,
    }
    if (r.place === 'stockholm' && r.island)
      brush.style.palette = ['birch', 'pine', 'reeds', 'boat', 'buoy', 'rock']
    brush.fill()
    hole.parts = brush.parts
  }
  return { hole, length: plan.length, track: parts.filter(isTrack).length }
}
