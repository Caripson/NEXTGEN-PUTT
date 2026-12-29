/** NEXTGEN PUTT · Putting physics · Created by Johan Caripson · MIT */
import { dryGround } from '../course/shore'
import { inSweep } from '../course/sweep'
import { underfoot } from '../course/contour'
import {
  CUP,
  CUP_DEPTH,
  DECK,
  R,
  WATER,
  cellAt,
  contains,
  floorAt,
  movingMargin,
  movingNear,
  movingWalls,
  phaseAt,
  patchAt,
  planeY,
  type Course,
  type Wall,
} from '../course/geometry'
import { pendulumSurface } from '../course/kinematics'
import { DEG, clamp, point, type Part, type Point, type Surface, type Trim } from '../course/model'
import { isRotating, slideVelocity } from '../course/obstacles'
import { DT, HZ, windAt } from './world'

/** One command for the keyboard, touch, CPU and deterministic recovery. */
export interface Shot {
  yaw: number
  power: number
  tick: number
}
export type Outcome = 'moving' | 'stopped' | 'sunk' | 'water' | 'fault'
export type EventKind = 'hit' | 'bank' | 'land' | 'lip' | 'cup' | 'out' | 'splash' | 'stop' | 'fault'
export interface PhysicsEvent extends Point {
  kind: EventKind
  tick: number
  energy: number
  material?: Surface | Trim
}
export type Rotation = [number, number, number, number]
export interface Ball extends Point {
  vx: number
  vy: number
  vz: number
  omegaX: number
  omegaY: number
  omegaZ: number
  q: Rotation
  ground: boolean
  surface: Surface
  shelter: number
}
export interface Simulation {
  ball: Ball
  seed: number
  tick: number
  age: number
  outcome: Outcome
  events: PhysicsEvent[]
  lastLip: number
  lastBank: number
  airborne: number
  quiet: number
  creep: number
  inCup: boolean
  lowMotion: number
  checkpoint: Point
  /** Last grounded sample clear of every moving body during this stroke. */
  clearLie?: Ball
  /** Free relief is applied between strokes. Keep the true endpoint for playback. */
  relief?: Ball
}
export const nextLie = (s: Simulation) => s.relief ?? s.ball
/** Rolling deceleration in m/s² and normal restitution on landing. */
export const materials: Record<Surface, { roll: number; bounce: number }> = {
  felt: { roll: 1.04, bounce: 0.21 },
  wood: { roll: 0.78, bounce: 0.32 },
  stone: { roll: 0.62, bounce: 0.39 },
  sand: { roll: 4.7, bounce: 0.04 },
  rough: { roll: 2.55, bounce: 0.105 },
}
export const restitution: Record<Trim, number> = { wood: 0.74, brass: 0.88, stone: 0.78, rubber: 0.93 }
export const MAX_SPEED = 8.8
export const G = 9.81
export const MAX_TICKS = HZ * 18
export const speedOf = (b: Ball) => Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz)
export const position = (p: Point) => point(p.x, p.y, p.z)
export function atRest(p: Point, q: Rotation = [0, 0, 0, 1]): Ball {
  return {
    ...position(p),
    vx: 0,
    vy: 0,
    vz: 0,
    omegaX: 0,
    omegaY: 0,
    omegaZ: 0,
    q: [...q],
    ground: true,
    surface: 'felt',
    shelter: 0,
  }
}
export function startBall(c: Course) {
  const floor = floorAt(c, c.tee.x, c.tee.z, c.tee.y + 0.12)
  const b = atRest(point(c.tee.x, (floor ? planeY(floor, c.tee.x, c.tee.z) : c.tee.y) + R, c.tee.z))
  if (floor) {
    b.surface = underfoot(patchAt(c, b.x, b.y - R, b.z), floor.surface)
    b.shelter = floor.owner.shelter ?? 0
  }
  return b
}
export function launch(c: Course, from: Ball, shot: Shot, seed: number): Simulation {
  const b = atRest(from, from.q)
  const s: Simulation = {
    ball: b,
    seed,
    tick: Math.max(0, Math.round(shot.tick)),
    age: 0,
    outcome: 'moving',
    events: [],
    lastLip: -100,
    lastBank: -100,
    airborne: 0,
    quiet: 0,
    creep: 0,
    inCup: false,
    lowMotion: 0,
    checkpoint: position(b),
  }
  if (c.movers.length) {
    s.clearLie = atRest(from, from.q)
    s.clearLie.surface = from.surface
    s.clearLie.shelter = from.shelter
  }
  const floor = floorAt(c, b.x, b.z, b.y)
  const v = clamp(shot.power, 0, 1) * MAX_SPEED
  b.vx = v * Math.sin(shot.yaw * DEG)
  b.vz = -v * Math.cos(shot.yaw * DEG)
  if (floor) {
    b.surface = underfoot(patchAt(c, b.x, b.y - R, b.z), floor.surface)
    b.shelter = floor.owner.shelter ?? 0
    slope(b, floor.dx, floor.dz)
  } else b.ground = false
  emit(s, 'hit', v, b.surface)
  return s
}
function emit(s: Simulation, kind: EventKind, energy: number, material?: Surface | Trim) {
  s.events.push({ kind, ...position(s.ball), tick: s.tick, energy, material })
}
// Keep the journal's existing penalty code. The event records which surface
// actually took the ball, for both live cues and saved replays.
function finish(s: Simulation, outcome: Exclude<Outcome, 'moving'>, ground?: Surface) {
  s.outcome = outcome
  const b = s.ball
  emit(
    s,
    outcome === 'sunk'
      ? 'cup'
      : outcome === 'water'
        ? ground
          ? 'out'
          : 'splash'
        : outcome === 'stopped'
          ? 'stop'
          : 'fault',
    speedOf(b),
    ground ?? b.surface,
  )
  b.vx = b.vy = b.vz = b.omegaX = b.omegaY = b.omegaZ = 0
}
function rotate(b: Ball, dt: number, dx: number, dz: number) {
  if (b.ground) {
    // No-slip angular velocity is the surface normal crossed with velocity / R.
    const scale = 1 / (R * Math.sqrt(1 + dx * dx + dz * dz))
    b.omegaX = (b.vz + dz * b.vy) * scale
    b.omegaY = (dx * b.vz - dz * b.vx) * scale
    b.omegaZ = -(b.vx + dx * b.vy) * scale
  }
  const wx = b.omegaX,
    wy = b.omegaY,
    wz = b.omegaZ
  const w = Math.sqrt(wx * wx + wy * wy + wz * wz)
  if (w < 1e-8) return
  const k = Math.sin((w * dt) / 2) / w,
    a = wx * k,
    c = wy * k,
    d = wz * k,
    f = Math.cos((w * dt) / 2)
  const [x, y, z, u] = b.q
  b.q[0] = f * x + a * u + c * z - d * y
  b.q[1] = f * y + d * x - a * z + c * u
  b.q[2] = f * z + d * u + a * y - c * x
  b.q[3] = f * u - a * x - c * y - d * z
}
/** Preserve tangent speed at small changes of grade instead of adding energy at every seam. */
function slope(b: Ball, dx: number, dz: number) {
  const vy = dx * b.vx + dz * b.vz
  if (vy === b.vy) return
  const speed = speedOf(b)
  b.vy = vy
  const k = speed / Math.max(1e-10, speedOf(b))
  b.vx *= k
  b.vy *= k
  b.vz *= k
}
function rail(s: Simulation, w: Wall, omega = 0, axisX = 0, axisZ = 0, slideX = 0, slideZ = 0) {
  const b = s.ball
  const u = clamp(((b.x - w.a.x) * w.vx + (b.z - w.a.z) * w.vz) * w.invLength2, 0, 1)
  const y = w.a.y + (w.b.y - w.a.y) * u
  if (b.y - R > y + w.height || b.y + R < y - 0.001) return
  const x = w.a.x + u * w.vx,
    z = w.a.z + u * w.vz,
    dx = b.x - x,
    dz = b.z - z
  const d2 = dx * dx + dz * dz,
    limit = R + w.radius
  if (d2 >= limit * limit) return
  const d = Math.sqrt(d2)
  const normalizer = Math.sqrt(w.invLength2)
  const nx = d > 1e-9 ? dx / d : w.vz * normalizer || 1,
    nz = d > 1e-9 ? dz / d : -w.vx * normalizer
  b.x += nx * (limit - d + 1e-6)
  b.z += nz * (limit - d + 1e-6)
  const wx = slideX - omega * (z - axisZ),
    wz = slideZ + omega * (x - axisX)
  const vn = (b.vx - wx) * nx + (b.vz - wz) * nz
  if (vn >= -1e-7) return
  const drag = Math.min(0.06, 0.014 * Math.abs(vn))
  const impulse = (1 + restitution[w.trim] - drag) * vn
  b.vx -= (b.vx - wx) * drag + impulse * nx
  b.vz -= (b.vz - wz) * drag + impulse * nz
  if (-vn > 0.08 && s.tick - s.lastBank >= 3) {
    s.lastBank = s.tick
    emit(s, 'bank', -vn, w.trim)
  }
}
function swingContact(p: Part, s: Simulation, seconds: number) {
  const b = s.ball
  const body = pendulumSurface(p, phaseAt(p, seconds), b)
  if (body.distance >= R) return
  const { centre, velocity: v, radius } = body
  const dx = b.x - centre.x,
    dy = b.y - centre.y,
    dz = b.z - centre.z
  const touching = b.ground && dy < 0
  // A grounded ball cannot be forced through the deck. Solve the contact
  // on its horizontal section instead. In the air the full normal applies.
  const overlap = touching ? Math.sqrt(Math.max(0, (radius + R) ** 2 - dy * dy)) : radius + R
  const d = Math.hypot(dx, touching ? 0 : dy, dz)
  const nx = d > 1e-8 ? dx / d : Math.sin(p.yaw * DEG)
  const ny = touching || d < 1e-8 ? 0 : dy / d
  const nz = d > 1e-8 ? dz / d : -Math.cos(p.yaw * DEG)
  const correction = overlap - d + 1e-6
  b.x += nx * correction
  b.y += ny * correction
  b.z += nz * correction
  const speed = (v.x - b.vx) * nx + (v.y - b.vy) * ny + (v.z - b.vz) * nz
  if (speed < 1e-7) return
  const trim = p.trim ?? 'brass'
  const impulse = speed * (1 + restitution[trim])
  b.vx += impulse * nx
  b.vy += impulse * ny
  b.vz += impulse * nz
  if (b.vy > 0.06) b.ground = false
  if (speed > 0.08 && s.tick - s.lastBank >= 3) {
    s.lastBank = s.tick
    emit(s, 'bank', speed, trim)
  }
}
function collideWalls(c: Course, s: Simulation, seconds: number) {
  const b = s.ball,
    cell = cellAt(c, b.x, b.z)
  if (cell) for (const w of cell.walls) rail(s, w)
  if (!c.movers.length) return
  let bodies = movingNear(c, b)
  for (let i = 0; i < bodies.length; i++) {
    const body = bodies[i],
      p = body.part
    const range = body.radius + movingMargin
    if (Math.abs(p.x - b.x) > range || Math.abs(p.z - b.z) > range) continue
    const x = b.x,
      z = b.z
    if (p.kind === 'pendulum') swingContact(p, s, seconds)
    else
      for (const w of movingWalls(p, seconds, b.y)) {
        if (w.velocity) rail(s, w, 0, 0, 0, w.velocity.x, w.velocity.z)
        else if (isRotating(p.kind)) rail(s, w, p.speed! * DEG, p.x, p.z)
        else {
          const speed =
            p.kind === 'slider'
              ? slideVelocity(p, phaseAt(p, seconds))
              : p.speed! * DEG * (p.y + p.height! - b.y)
          rail(s, w, 0, 0, 0, speed * Math.cos(p.yaw * DEG), speed * Math.sin(p.yaw * DEG))
        }
      }
    // A deep contact can move the centre into a different grid cell.
    // Continue in the original order, including any newly reachable bars.
    if (bodies !== c.reaches && (b.x !== x || b.z !== z)) {
      bodies = c.reaches
      i = body.index
    }
  }
}
/** Contact with a circular rim in the radial/vertical plane, then the inside wall.
 * No force towards the centre. Fast shots can cross the opening before dropping. */
function cupContact(c: Course, s: Simulation, dt: number) {
  const b = s.ball
  const dx = b.x - c.cup.x,
    dz = b.z - c.cup.z
  const d2 = dx * dx + dz * dz
  const y = b.y - c.cup.y
  // Only a ball crossing the mouth from above can reach the pocket. A lower
  // lane may be just one ball diameter below the underside of this deck.
  if (d2 >= CUP * CUP || y > R + 0.018 || (y < 0 && !s.inCup)) {
    s.inCup = false
    return false
  }
  s.inCup = true
  const d = Math.max(1e-10, Math.sqrt(d2)),
    nx = dx / d,
    nz = dz / d
  b.ground = false
  if (y < -0.094) {
    b.y = Math.max(b.y, c.cup.y - CUP_DEPTH + R)
    finish(s, 'sunk')
    return true
  }
  const gap = CUP - d
  if (y >= 0 && gap * gap + y * y < R * R) {
    const length = Math.max(1e-9, Math.hypot(gap, y))
    const a = -gap / length,
      h = y / length
    const vn = (b.vx * nx + b.vz * nz) * a + b.vy * h
    b.x += nx * a * (R - length)
    b.z += nz * a * (R - length)
    b.y += h * (R - length)
    if (vn < 0) {
      const impulse = vn * (1 + (vn < -0.5 ? 0.31 : 0))
      b.vx -= impulse * a * nx
      b.vz -= impulse * a * nz
      b.vy -= impulse * h
      const friction = 1 - 2.4 * dt
      b.vx *= friction
      b.vz *= friction
      if (s.tick - s.lastLip > 9 && gap > 0.001) {
        emit(s, 'lip', -vn, 'stone')
        s.lastLip = s.tick
      }
    }
  } else if (y < 0 && gap < R) {
    const vn = b.vx * nx + b.vz * nz
    b.x -= nx * (R - gap)
    b.z -= nz * (R - gap)
    if (vn > 0) {
      b.vx -= 1.38 * vn * nx
      b.vz -= 1.38 * vn * nz
    }
  }
  return true
}
function integrate(c: Course, s: Simulation, dt: number, wx: number, wz: number, seconds: number) {
  const b = s.ball
  const previousY = b.y,
    wasGround = b.ground
  let dx = 0,
    dz = 0
  if (wasGround) {
    const f = floorAt(c, b.x, b.z, b.y + 0.01)
    if (f) {
      dx = f.dx
      dz = f.dz
      const patch = patchAt(c, b.x, b.y - R, b.z)
      if (patch?.kind === 'water') {
        finish(s, 'water')
        return
      }
      b.surface = underfoot(patch, f.surface)
      b.shelter = f.owner.shelter ?? 0
      const wind = 0.013 * (1 - b.shelter)
      const g = (G * (5 / 7)) / (1 + f.dx * f.dx + f.dz * f.dz)
      const ax = -g * f.dx + wind * wx,
        az = -g * f.dz + wind * wz
      const v0 = speedOf(b),
        resistance = materials[b.surface].roll
      if (v0 < 0.008 && ax * ax + az * az < (resistance * 1.18) ** 2) {
        b.vx = b.vy = b.vz = 0
      } else {
        b.vx += ax * dt
        b.vz += az * dt
        b.vy = b.vx * f.dx + b.vz * f.dz
        const v = speedOf(b)
        // On an incline a rolling ball can creep indefinitely when gravity
        // almost balances the surface. Blend into the existing breakaway
        // friction at low speed. On level ground preserve the measured roll.
        let roll = resistance
        if (v < 0.58 && (dx || dz)) {
          const load = Math.min(1, (g * g * (dx * dx + dz * dz)) / (resistance * resistance))
          const fade = 1 - v / 0.58
          roll *= 1 + 0.18 * load * fade * fade
        }
        const k = Math.max(0, 1 - (roll * dt) / Math.max(v, 1e-9))
        b.vx *= k
        b.vy *= k
        b.vz *= k
      }
    }
  } else {
    b.vx += (wx - b.vx) * 0.119 * dt
    b.vz += (wz - b.vz) * 0.119 * dt
    b.vy -= G * dt
    s.airborne += dt
  }
  rotate(b, dt, dx, dz)
  b.x += b.vx * dt
  b.y += b.vy * dt
  b.z += b.vz * dt
  collideWalls(c, s, seconds)
  if (!Number.isFinite(b.x + b.z + b.y) || speedOf(b) > 35) {
    finish(s, 'fault')
    return
  }
  if (Math.abs(b.x) > 160 || Math.abs(b.z) > 160) {
    finish(s, 'water', 'rough')
    return
  }
  if (!wasGround && b.vy <= 0) {
    const patch = patchAt(c, b.x, b.y - R, b.z)
    if (
      patch?.kind === 'water' &&
      !patch.drape &&
      b.y - R <= patch.y &&
      previousY - R >= patch.y - 0.001
    ) {
      finish(s, 'water')
      return
    }
  }
  // The sealed cup can extend below the surrounding water on a low green.
  if (cupContact(c, s, dt)) return
  // Gravity has taken the ball below every playable triangle. An exposed
  // beach or island here is a dry loss, never a new solid playing surface.
  if (!wasGround && b.vy <= 0 && b.y - R < c.bounds.minY - 0.037) {
    const shore = dryGround(c, b.x, b.z)
    if (shore && b.y - R <= shore.y) {
      b.y = shore.y + R
      finish(s, 'water', shore.soil === 'sand' ? 'sand' : shore.soil === 'rock' ? 'stone' : 'rough')
      return
    }
  }
  if (b.y < WATER + R) {
    finish(s, 'water')
    return
  }
  const cell = cellAt(c, b.x, b.z)
  if (!wasGround && cell) {
    for (const f of cell.faces) {
      if (!contains(f, b.x, b.z)) continue
      const underside = planeY(f, b.x, b.z) - DECK
      if (f.roof && f.owner.kind === 'cave') {
        // A ball rising into a sloping vault has a sideways impulse even if
        // its vertical speed is small. Project along the ceiling normal.
        const slope2 = 1 + f.dx * f.dx + f.dz * f.dz
        const reach = R * Math.sqrt(slope2)
        const speed = b.vy - f.dx * b.vx - f.dz * b.vz
        const depth = b.y + reach - underside
        if (speed > 0 && depth > 0 && depth <= speed * dt + reach) {
          const k = depth / slope2,
            impulse = (1.38 * speed) / slope2
          b.y -= k
          b.x += f.dx * k
          b.z += f.dz * k
          b.vy -= impulse
          b.vx += f.dx * impulse
          b.vz += f.dz * impulse
          emit(s, 'bank', speed / Math.sqrt(slope2), 'stone')
          break
        }
      } else if (b.vy > 0 && previousY + R <= underside + 1e-5 && b.y + R > underside) {
        b.y = underside - R
        b.vy *= -0.38
        emit(s, 'bank', -b.vy, 'wood')
      }
    }
  }
  const f = floorAt(c, b.x, b.z, Math.max(previousY, b.y) - R + 0.035)
  if (!f) {
    b.ground = false
    return
  }
  const h = planeY(f, b.x, b.z) + R
  if (b.y > h + (wasGround ? 0.014 : 0.00001)) {
    b.ground = false
    return
  }
  const patch = patchAt(c, b.x, h - R, b.z)
  if (patch?.kind === 'water') {
    finish(s, 'water')
    return
  }
  b.y = h
  b.ground = true
  b.shelter = f.owner.shelter ?? 0
  b.surface = underfoot(patch, f.surface)
  if (!wasGround) {
    const vn = (b.vy - b.vx * f.dx - b.vz * f.dz) / (1 + f.dx * f.dx + f.dz * f.dz)
    if (vn < 0) {
      const bounce = materials[b.surface].bounce
      if (s.airborne > 0.054 && -vn > 0.22) emit(s, 'land', -vn, b.surface)
      const k = 1 - Math.min(0.23, -vn * 0.028)
      const rebound = -vn * bounce
      b.ground = rebound < 0.36
      const impulse = vn * (b.ground ? 1 : 1 + bounce)
      b.vx = (b.vx + impulse * f.dx) * k
      b.vz = (b.vz + impulse * f.dz) * k
      b.vy -= impulse
    } else if (vn > 0.08) b.ground = false
  }
  if (b.ground) {
    s.airborne = 0
    slope(b, f.dx, f.dz)
  }
}
export function step(c: Course, s: Simulation) {
  if (s.outcome !== 'moving') return
  const b = s.ball
  const wind = windAt(c.hole.conditions, s.seed, s.tick)
  const subdivisions = clamp(
    Math.ceil(((speedOf(b) + (c.movers.length ? Math.max(3, c.maxMovingSpeed) : 0)) * DT) / (R * 0.48)),
    1,
    48,
  )
  const dt = DT / subdivisions
  for (let i = 0; i < subdivisions && s.outcome === 'moving'; i++) {
    integrate(c, s, dt, wind.x, wind.z, s.tick * DT + (i + 1) * dt)
  }
  s.age++
  s.tick++
  if (s.outcome !== 'moving') return
  const rolling = b.ground ? speedOf(b) : Infinity
  const clear = s.clearLie
  // Follow the actual route, on the layer the ball really used. A sample
  // before the sweep cannot jump across a wall or a gap to a closer deck.
  if (
    clear &&
    b.ground &&
    !s.inCup &&
    !inSweep(c, b, R) &&
    ((b.x - c.cup.x) ** 2 + (b.z - c.cup.z) ** 2 > (CUP + R) ** 2 || Math.abs(b.y - c.cup.y) > 0.25)
  ) {
    clear.x = b.x
    clear.y = b.y
    clear.z = b.z
    clear.surface = b.surface
    clear.shelter = b.shelter
    for (let i = 0; i < 4; i++) clear.q[i] = b.q[i]
  }
  s.quiet = rolling < 0.008 ? s.quiet + 1 : 0
  // At a compound slope beside a rail, alternating normals can sustain a
  // tiny roll. Require 3/4 of a second below 5 cm/s (less than one ball
  // radius of travel) and leave every contact near the cup fully dynamic.
  s.creep =
    rolling < 0.05 && !s.inCup && (b.x - c.cup.x) ** 2 + (b.z - c.cup.z) ** 2 > 0.4 ** 2
      ? s.creep + 1
      : 0
  if (s.quiet >= 5 || s.creep >= 0.75 * HZ) {
    if (clear && inSweep(c, b, 0.003)) s.relief = clear
    finish(s, 'stopped')
    return
  }
  if (s.age % HZ === 0) {
    const last = s.checkpoint
    s.lowMotion = Math.hypot(b.x - last.x, b.y - last.y, b.z - last.z) < 0.02 ? s.lowMotion + 1 : 0
    s.checkpoint = position(b)
  }
  if (s.age >= MAX_TICKS || s.lowMotion >= 3) finish(s, 'fault')
}
export function simulate(
  c: Course,
  from: Ball,
  shot: Shot,
  seed = 1,
  onStep?: (s: Simulation) => void,
) {
  const s = launch(c, from, shot, seed)
  while (s.outcome === 'moving') {
    step(c, s)
    onStep?.(s)
  }
  return s
}
export class StepClock {
  private remaining = 0
  /** Return false at a presentation boundary to discard the rest of this frame.
   * In particular, never spend a fast-forwarded CPU frame on the next player. */
  advance(seconds: number, fn: () => void | false) {
    this.remaining += Math.max(0, seconds) * HZ
    const count = Math.floor(this.remaining + 1e-9)
    this.remaining -= count
    for (let i = 0; i < count; i++) {
      if (fn() === false) {
        this.reset()
        break
      }
    }
    return Math.max(0, this.remaining)
  }
  reset() {
    this.remaining = 0
  }
}
