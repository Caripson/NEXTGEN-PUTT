/** The journal keeps a fixed loss plane for every course. Projecting the
 * last fall onto local scenery must never change a stroke or its clock. */
import { clamp, point } from '../course/model'
import { R, WATER, floorAt, patchAt, planeY, type Course } from '../course/geometry'
import { dryGround } from '../course/shore'
import { speedOf, type Simulation, type PhysicsEvent } from '../simulation/physics'
import { HZ } from '../simulation/world'
import type { Positions } from './flight'

export const rippleTime = 1.28
export type WaterEntry = ReturnType<typeof immerse>

/** Saved before dry impacts were distinguished, some timelines have an
 * ordinary splash at the water datum even where a beach covers the sea. */
export function replayImpact(c: Course, e: PhysicsEvent): PhysicsEvent {
  if (e.kind !== 'splash' || patchAt(c, e.x, e.y - R, e.z)?.kind === 'water') return e
  const shore = dryGround(c, e.x, e.z)
  return shore
    ? {
        ...e,
        kind: 'out',
        material: shore.soil === 'sand' ? 'sand' : shore.soil === 'rock' ? 'stone' : 'rough',
      }
    : e
}
export type Impact = { frame: number; event: PhysicsEvent }
/** As soon as a descending ball passes the last playable deck, record its
 * first intersection with dry terrain. The rules, AI and raw flight still
 * advance to the same loss tick, even after the author adds a new island. */
export function landfall(c: Course, s: Simulation): Impact | undefined {
  const b = s.ball
  if (
    s.inCup ||
    b.ground ||
    b.vy > 0 ||
    (b.y - R >= c.bounds.minY - 0.037 && s.outcome !== 'water') ||
    s.outcome === 'sunk'
  )
    return
  const shore = dryGround(c, b.x, b.z)
  if (!shore || b.y - R > shore.y || patchAt(c, b.x, b.y - R, b.z)?.kind === 'water') return
  const event: PhysicsEvent = {
    kind: 'out',
    tick: s.tick,
    x: b.x,
    y: shore.y + R,
    z: b.z,
    energy: s.outcome === 'moving' ? speedOf(b) : (s.events.at(-1)?.energy ?? 0),
    material: shore.soil === 'sand' ? 'sand' : shore.soil === 'rock' ? 'stone' : 'rough',
  }
  return { frame: s.age, event }
}
export function localEvents(s: Simulation, impact?: Impact) {
  if (!impact || s.outcome !== 'water') return s.events
  return [
    ...s.events.filter((e) => e.kind !== 'splash' && e.kind !== 'out' && e.tick <= impact.event.tick),
    impact.event,
  ]
}
export function lossKey(v: {
  impact?: Impact
  events?: PhysicsEvent[]
  loss?: 'landLoss' | 'sandLoss' | 'water'
}): 'landLoss' | 'sandLoss' | 'water' {
  const hit = v.impact?.event ?? v.events?.at(-1)
  return v.loss ?? (hit?.kind === 'out' ? (hit.material === 'sand' ? 'sandLoss' : 'landLoss') : 'water')
}

export function immerse(c: Course, track: Positions, elapsed: number, animate = true) {
  const { stride, data } = track
  const length = track.impact?.frame ?? track.length
  elapsed += (track.length - length) / HZ
  const i = length * stride
  const contact = track.impact?.event
  const x = contact?.x ?? data[i],
    y = contact?.y ?? data[i + 1],
    z = contact?.z ?? data[i + 2]
  const patch = !contact ? patchAt(c, x, y - R, z) : undefined
  const sea = patch?.kind !== 'water'
  const floor = !sea && patch.drape ? floorAt(c, x, z, y + 0.02) : undefined
  const edge = sea && (Math.abs(x) > 160 || Math.abs(z) > 160)
  const land = sea && !edge ? dryGround(c, x, z) : undefined
  const level = sea ? (land?.y ?? WATER) : floor ? planeY(floor, x, z) : patch.y
  const dry = !!land
  const origin = point(x, level, z)
  // The terminal substep may have been very short. Read the preceding
  // complete step so a fast entry never appears to have zero energy.
  const a = Math.max(0, length - 2) * stride,
    b = Math.max(0, length - 1) * stride
  const v = (j: number) =>
    clamp((length > 1 ? data[b + j] - data[a + j] : data[i + j] - data[a + j]) * HZ, -16, 16)
  const vx = v(0),
    vy = v(1),
    vz = v(2)
  const speed = Math.hypot(vx, vz)
  const force = clamp(0.19 + Math.hypot(speed * 0.53, Math.min(0, vy)) / 7.5, 0.19, 1)
  const t = animate && !edge ? clamp(elapsed, 0, rippleTime) : rippleTime
  // Horizontal drag rapidly arrests the ball. A submerged golf ball has
  // negative buoyancy. Its centre keeps descending even on a grazing hit.
  const drag = (1 - Math.exp(-19 * t)) / 19
  const down = Math.min(1.38, Math.max(0, -vy) * 0.4)
  const depth = (down * (1 - Math.exp(-12 * t))) / 12 + 0.22 * t + 1.23 * t * t
  // A dry impact arrests the flight in a few centimetres. The sand yields
  // slightly. A stone beach gives one small, damped bounce instead.
  const rock = land?.soil === 'rock'
  const bite = (1 - Math.exp(-45 * t)) * (rock ? 0.013 : 0.005)
  const settle = rock
    ? Math.max(0, 0.87 * t - 4.905 * t * t)
    : -(1 - Math.exp(-24 * t)) * (land?.soil === 'sand' ? 0.024 : 0.012) * force
  const centre = dry
    ? point(x + vx * bite, level + R + settle, z + vz * bite)
    : point(x + vx * drag, y - depth, z + vz * drag)
  return {
    origin,
    centre,
    t,
    force,
    sea,
    dry,
    soil: land?.soil,
    place: c.hole.conditions.place,
    vx,
    vz,
    visible: dry ? t < rippleTime : !edge && centre.y + R > level - 0.032 && t < 0.29,
    dx: floor?.dx ?? 0,
    dz: floor?.dz ?? 0,
    active: t < rippleTime,
  }
}
