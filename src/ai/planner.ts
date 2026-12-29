import { R, floorAt, planeY, type Wall } from '../course/geometry'
import {
  DEG,
  clamp,
  direction,
  distance,
  normalAngle,
  point,
  seeded,
  type Point,
} from '../course/model'
import { levels, type Level } from '../rules/match'
import {
  G,
  MAX_SPEED,
  materials,
  nextLie,
  restitution,
  simulate,
  type Ball,
  type Shot,
} from '../simulation/physics'
import { windAt } from '../simulation/world'
import { Navigation, clear } from './navigation'

export const profiles = [
  { budget: 5, aim: 10, power: 0.245, lookahead: 0 },
  { budget: 18, aim: 5.4, power: 0.152, lookahead: 0 },
  { budget: 33, aim: 3.2, power: 0.108, lookahead: 0 },
  { budget: 68, aim: 1.55, power: 0.064, lookahead: 1 },
  { budget: 119, aim: 0.67, power: 0.031, lookahead: 2 },
  { budget: 186, aim: 0.19, power: 0.009, lookahead: 3 },
] as const
export interface Request {
  ball: Ball
  seed: number
  level: Level
  earliest: number
  person: number
  nextSeed?: number
}
interface Candidate extends Shot {
  value: number
  end: Point
  win: boolean
  safe: boolean
}
export interface Plan {
  shot: Shot
  tries: number
  value: number
}
export function shotPower(distance: number, roll = 1.04, rise = 0, terminal = 1.23) {
  return clamp(
    Math.sqrt(Math.max(0.56, 2 * roll * distance + 2 * G * (5 / 7) * rise + terminal ** 2)) / MAX_SPEED,
    0.071,
    1,
  )
}
function reflect(p: Point, w: Wall, from: Point) {
  const inv = Math.sqrt(w.invLength2)
  const nx = -w.vz * inv,
    nz = w.vx * inv
  const side = Math.sign((from.x - w.a.x) * nx + (from.z - w.a.z) * nz)
  const d = (p.x - w.a.x) * nx + (p.z - w.a.z) * nz - side * (R + w.radius)
  return point(p.x - 2 * d * nx, p.y, p.z - 2 * d * nz)
}
/** Reject image points whose reflection is beyond a finite rail. */
function hits(a: Point, b: Point, w: Wall) {
  const x = b.x - a.x,
    z = b.z - a.z
  const det = w.vx * z - w.vz * x
  if (Math.abs(det) < 0.001) return false
  const u = ((a.x - w.a.x) * z - (a.z - w.a.z) * x) / det
  const v = ((a.x - w.a.x) * w.vz - (a.z - w.a.z) * w.vx) / det
  return u > 0.015 && u < 0.985 && v > 0.04 && v < 0.98
}
function rollEstimate(nav: Navigation, a: Point, b: Point) {
  let total = 0,
    n = 0
  for (let i = 0; i < 8; i++) {
    const t = i / 8,
      x = a.x + (b.x - a.x) * t,
      z = a.z + (b.z - a.z) * t
    const f = floorAt(nav.course, x, z, a.y + (b.y - a.y) * t + 0.6)
    if (f) {
      total += materials[f.surface].roll
      n++
    }
  }
  return n ? total / n : 1.04
}
export function fallback(nav: Navigation, request: Request): Shot {
  const { ball, earliest } = request
  const goal = nav.targets(ball)[0] ?? nav.course.cup
  return {
    yaw: direction(ball, goal),
    power: Math.min(0.64, shotPower(distance(ball, goal))),
    tick: earliest,
  }
}
/** Search uses the public course compiler, a legal release tick and the real shot integrator. */
export function plan(nav: Navigation, req: Request, maxMs = Infinity): Plan {
  const started = performance.now()
  const { seed, ball, earliest } = req
  const c = nav.course,
    rank = levels.indexOf(req.level)
  const style = profiles[rank],
    cap = style.budget
  const rnd = seeded(seed ^ Math.imul(req.person + 1, 0x52ca1) ^ (rank * 9391))
  const from = point(ball.x, ball.y - R, ball.z)
  const pin = c.cup,
    air = distance(from, pin),
    remaining = nav.estimate(from)
  const targets = nav.targets(from)
  const shotList: Shot[] = []
  const viable: Candidate[] = []
  const tested = new Set<string>()
  const moving = !!c.movers.length
  const open = clear(c, from, pin)
  const wind = windAt(c.hole.conditions, seed, earliest)
  let tries = 0,
    best: Candidate | undefined
  const timeFor = (n: number) => earliest + (moving ? Math.round(((n * 37) % 109) * 1.43) : 0)
  function queue(yaw: number, power: number, tick = earliest) {
    shotList.push({ yaw: normalAngle(yaw), power: clamp(power, 0.055, 1), tick })
  }
  function aimed(target: Point, finish: boolean, extraPower = 0) {
    const len = distance(from, target)
    const roll = rank >= 1 ? rollEstimate(nav, from, target) : 1.04
    const yaw = direction(from, target)
    const slope = rank >= 1 ? target.y - from.y : 0
    const power = shotPower(len, roll, slope, finish ? 1.34 : 0.48)
    const lateral = wind.x * Math.cos(yaw * DEG) + wind.z * Math.sin(yaw * DEG)
    const t = len / Math.max(0.7, (power * MAX_SPEED + (finish ? 1.31 : 0.33)) * 0.5)
    const adjust = rank >= 3 ? (-lateral * 0.0063 * t * t) / Math.max(0.5, len) / DEG : 0
    queue(yaw + adjust, power + extraPower)
    return { yaw: yaw + adjust, power }
  }
  const ramp = nav.jumps.find(
    (q) => distance(q.start, from) < 10 && clear(c, from, q.start) && distance(q.end, pin) < air,
  )
  if (rank < 2 && ramp) {
    // Prefer a broad continuous route over an airborne shortcut.
    const options = c.strips
      .map((s) => s.sections[Math.floor(s.sections.length * 0.7)])
      .filter((s) => distance(s.center, from) > 2.2 && clear(c, from, s.center))
    const turn = options.find((q) => Math.abs(normalAngle(q.yaw - direction(from, pin))) > 18)
    if (turn) {
      const approach = aimed(turn.center, false, 0.12)
      if (rank === 1) {
        // Roll through a bend with enough momentum to reach the next straight.
        const carry = shotPower(Math.max(remaining, air), 1.08) * 1.3
        queue(approach.yaw, carry)
        queue(approach.yaw, carry * 0.84)
      }
    }
  }
  const main = aimed(pin, true)
  if (!open && targets.length) aimed(targets[0], false, 0.032)
  if (moving && rank >= 1)
    for (let k = 1; k <= Math.min(3, rank); k++) queue(main.yaw, main.power, timeFor(k))
  if (rank >= 2 && ramp) {
    const run = distance(from, ramp.end),
      gap = distance(ramp.end, ramp.land)
    const slope = ((ramp.end.y - ramp.start.y) * 2) / Math.max(0.25, distance(ramp.end, ramp.start))
    const exit = Math.sqrt(
      Math.max(
        0,
        (G * gap * gap * (1 + slope * slope)) /
          (2 * Math.max(0.2, ramp.end.y - ramp.land.y + gap * slope)),
      ),
    )
    const min = shotPower(run, rollEstimate(nav, from, ramp.end), ramp.end.y - from.y, exit)
    const yaw = direction(from, ramp.end)
    const drift = wind.x * Math.cos(yaw * DEG) + wind.z * Math.sin(yaw * DEG)
    const correction = rank >= 3 ? clamp(-0.72 * drift, -4.5, 4.5) : 0
    for (const delta of [0.029, 0.074, 0.142, 0.222]) {
      queue(main.yaw + correction, min + delta)
      queue(yaw + correction, min + delta)
    }
  }
  if (rank >= 1 && !open && targets.length) {
    const len = Math.max(air, Math.min(remaining, air * 2))
    queue(direction(from, targets[0]), shotPower(len) * 1.15)
    queue(direction(from, targets[0]), shotPower(len) * 1.38)
  }
  for (const v of targets.slice(0, rank + 1)) aimed(v, false, rank < 2 ? 0.04 : 0)
  if (rank > 0) {
    const walls = c.walls
      .filter((w) => w.invLength2 < 3.1 && Math.abs(w.a.y - from.y) < 1.9)
      .sort((a, b) => a.invLength2 - b.invLength2)
      .slice(0, 20)
    let banked = 0
    for (const w of walls) {
      const virtual = reflect(pin, w, from)
      if (!hits(from, virtual, w)) continue
      const len = distance(from, virtual)
      if (len > remaining * 1.6 + 3) continue
      queue(
        direction(from, virtual),
        shotPower(len) * (0.5 + 0.5 / restitution[w.trim]),
        timeFor(banked),
      )
      banked++
      if (banked >= rank * 2) break
    }
    if (rank >= 4) {
      let doubles = 0
      for (const a of walls.slice(0, 9))
        for (const b of walls.slice(0, 9)) {
          if (a === b || doubles >= 7) continue
          const mirror = reflect(reflect(pin, b, from), a, from)
          if (hits(from, mirror, a) && distance(mirror, from) < remaining * 1.8) {
            queue(direction(from, mirror), shotPower(distance(mirror, from)) * 1.18)
            doubles++
          }
        }
    }
  }
  for (const v of targets) aimed(v, false, 0.08)
  const margin = rank >= 3 ? 0.004 : 0.01
  const checks = rank >= 2 ? 2 : 0
  const allowed = () => tries < cap - checks && (tries === 0 || performance.now() - started < maxMs)
  function evaluate(shot: Shot, record = true): Candidate | undefined {
    if (!allowed()) return
    const key = [Math.round(shot.yaw * 500), Math.round(shot.power * 5000), shot.tick].join(':')
    if (tested.has(key)) return
    tested.add(key)
    tries++
    const sim = simulate(c, ball, shot, seed)
    const win = sim.outcome === 'sunk',
      safe = win || sim.outcome === 'stopped'
    const lie = nextLie(sim)
    const end = point(lie.x, lie.y - R, lie.z)
    const banks = sim.events.filter((e) => e.kind === 'bank').length
    const risk = sim.events.some((e) => e.kind === 'land') ? (rank < 2 ? 2.45 : 0.075) : 0
    const left = distance(end, pin)
    const routed = safe ? nav.estimate(end) : left
    const next =
      rank >= 2
        ? routed
        : open
          ? left
          : routed * (rank === 1 ? 0.89 : 0.72) + left * (rank === 1 ? 0.11 : 0.28)
    let value = safe ? next + margin * banks + risk : 1000 + left
    if (win) value = -20 + 0.003 * banks + sim.age * 0.00003
    else if (safe) {
      const sight = clear(c, end, pin)
      if (rank >= 2 && !sight) value += Math.min(0.84, remaining * 0.14)
      if (rank < 2 && risk > 0) value += 1
      if (lie.surface === 'sand') value += rank >= 2 ? 0.89 : 0.14
      if (distance(end, from) < 0.3) value += 1
      if (style.lookahead && sight) {
        const floor = floorAt(c, end.x, end.z, end.y + 0.09)
        const grade = floor ? Math.abs(planeY(floor, end.x + 0.15, end.z + 0.15) - end.y) : 0
        value += 0.8 * grade - 0.16
      }
    }
    const candidate = { ...shot, value, end, win, safe }
    if (record) {
      if (!best || value < best.value) best = candidate
      if (safe) viable.push(candidate)
    }
    return candidate
  }
  function robust(candidate: Candidate) {
    if (rank < 5 || !candidate.win) return candidate.win
    // A bend can amplify tiny direction changes. Test independent aim and speed
    // deviations, and remember partial success even if no shot survives all four.
    let hits = 0
    for (const [a, b] of [
      [-0.62, 0],
      [0.62, 0],
      [0, -0.6],
      [0, 0.6],
    ]) {
      const variation = evaluate(
        {
          yaw: candidate.yaw + a * style.aim,
          power: clamp(candidate.power * (1 + b * style.power), 0.04, 1),
          tick: candidate.tick,
        },
        false,
      )
      if (variation?.win) hits++
    }
    candidate.value -= hits * 0.45
    if (!best || candidate.value < best.value) best = candidate
    return hits === 4
  }
  function search() {
    for (const s of shotList) {
      if (!allowed() || tries >= cap * 0.56) break
      const a = evaluate(s)
      if (a?.win && robust(a)) return
    }
    for (let i = 0; i < cap * 3 && allowed() && tries < cap - style.lookahead * 2; i++) {
      const centre = best
      const step = tries / cap
      let shot: Shot
      if (i % 4 === 0) {
        const base = shotList[(i / 4) % shotList.length] ?? main
        shot = {
          yaw: base.yaw + (rnd() - 0.5) * (rank < 2 ? 23 : 9),
          power: clamp(base.power * (0.8 + 0.54 * rnd()), 0.06, 1),
          tick: timeFor(i + 3),
        }
      } else if (!centre || !centre.safe || i % 7 === 1) {
        const anchor = targets[i % Math.max(1, targets.length)] ?? pin
        const spread = i % 2 === 0 ? 122 : 42
        shot = {
          yaw: normalAngle(direction(from, anchor) + (rnd() - 0.5) * spread),
          power: 0.27 + rnd() * 0.73,
          tick: timeFor(i + 2),
        }
      } else {
        const anchor =
          i % 9 === 2 && viable.length > 2 ? viable[Math.floor(rnd() * viable.length)] : centre
        const refine = rank === 5 && anchor.win && i % 5 !== 0
        const width = refine
          ? 0.23
          : anchor.value < 1.4 || anchor.win
            ? 1
            : Math.max(1.7, 13 * (1 - step))
        const j = i % 3 === 0 ? 0 : (rnd() - 0.5) * 2 * width
        const a = i % 3 === 1 ? 0 : (rnd() - 0.5) * (refine ? 0.02 : Math.max(0.018, (1 - step) * 0.24))
        shot = {
          yaw: normalAngle(anchor.yaw + j),
          power: clamp(anchor.power + a, 0.052, 1),
          tick: moving && i % 5 === 1 ? timeFor(i) : anchor.tick,
        }
      }
      const result = evaluate(shot)
      if (result?.win && robust(result)) return
    }
  }
  search()
  // Spend a final part of the budget on a second real putt from promising lies.
  if (style.lookahead && !best?.win && allowed()) {
    const top = viable.sort((a, b) => a.value - b.value).slice(0, style.lookahead * 2)
    for (const a of top) {
      if (!allowed()) break
      const next = point(a.end.x, a.end.y + R, a.end.z)
      const aim = clear(c, a.end, pin) ? pin : (nav.targets(a.end)[0] ?? pin)
      const pose = { ...ball, ...next }
      const command = {
        yaw: direction(a.end, aim),
        power: shotPower(distance(a.end, aim), rollEstimate(nav, a.end, aim), aim.y - a.end.y),
        tick: earliest,
      }
      const future = simulate(c, pose, command, req.nextSeed ?? seed)
      tries++
      a.value +=
        future.outcome === 'sunk'
          ? -0.84
          : future.outcome === 'stopped'
            ? Math.min(3, nav.estimate(nextLie(future))) * 0.27
            : 1.75
    }
    best = top.sort((a, b) => a.value - b.value)[0] ?? best
  }
  const winner = best?.safe ? best : fallback(nav, req)
  const bias = rnd() + rnd() - 1
  const aimError = bias * style.aim * clamp(air * 0.85, 0.35, 1)
  const powerError = (rnd() + rnd() - 1) * style.power
  const execution = (amount: number) => ({
    yaw: normalAngle(winner.yaw + aimError * amount),
    power: clamp(winner.power * (1 + powerError * amount), 0.045, 1),
    tick: winner.tick,
  })
  let shot = execution(1)
  // Rehearse a loose stroke with the same solver. Near an unguarded edge, trade
  // speed of execution for precision. Leave a small, reproducible residual error.
  for (let i = 0; i < checks && tries < cap && performance.now() - started < maxMs; i++) {
    tries++
    const { outcome } = simulate(c, ball, shot, seed)
    if (outcome === 'stopped' || outcome === 'sunk') break
    shot = execution((rank >= 3 ? 0.29 : 0.48) ** (i + 1))
  }
  return { shot, tries, value: best?.value ?? 1000 }
}
