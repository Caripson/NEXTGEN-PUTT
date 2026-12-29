import { Navigation, clear } from '../ai/navigation'
import { R, floorAt, trackSection, type Course } from '../course/geometry'
import { clamp, direction, distance, normalAngle, point, type Part, type Point } from '../course/model'

const maps = new WeakMap<Course, Navigation>()
function path(c: Course, from: Point) {
  let map = maps.get(c)
  if (!map) {
    map = new Navigation(c)
    maps.set(c, map)
  }
  const route = map.route(from)
  // The planner falls back to a single cup target when no link survives.
  // Never send the camera through a wall or onto a parallel return lane.
  if (route.length < 2 || distance(route[0], from) > 1.05 || Math.abs(route[0].y - from.y) > 0.46)
    return []
  return route
}

interface Run {
  part: Part
  sign: number
}
function exit(c: Course, run: Run): Run | undefined {
  const { part, sign } = run
  const node = trackSection(part, sign > 0 ? 1 : 0)
  const face = node.yaw + (sign < 0 ? 180 : 0)
  // Use the physical sockets, even when the author snapped an end
  // backwards or stored the track pieces out of order.
  for (const a of c.sockets) {
    if (
      a.id === part.id ||
      Math.abs(a.y - node.center.y) > 0.07 ||
      distance(a, node.center) > 0.095 ||
      Math.abs(normalAngle(a.yaw + 180 - face)) > 30
    )
      continue
    const next = c.strips.find((s) => s.owner.id === a.id)?.owner
    if (!next || next.kind === 'fork' || next.kind === 'cross') continue
    return { part: next, sign: distance(next, a) < 0.095 ? 1 : -1 }
  }
}
const directions = new WeakMap<Course, Map<string, number>>()
function travel(c: Course, part: Part) {
  let map = directions.get(c)
  if (!map) {
    map = new Map()
    const tee = floorAt(c, c.tee.x, c.tee.z, c.tee.y + 0.1)?.owner
    const start = tee && c.strips.find((s) => s.owner.id === tee.id)?.owner
    if (start && start.kind !== 'cross' && start.kind !== 'fork') {
      let run: Run | undefined = {
        part: start,
        sign: Math.abs(normalAngle(c.tee.yaw - start.yaw)) > 100 ? -1 : 1,
      }
      while (run && !map.has(run.part.id)) {
        map.set(run.part.id, run.sign)
        run = exit(c, run)
      }
    }
    directions.set(c, map)
  }
  return map.get(part.id) ?? 1
}

/** Project onto the real centreline on this deck. Arcs are compiled into
 * small sections, so this also handles reversed bends and turns past 180°. */
function lane(c: Course, from: Point, id: string) {
  const strip = c.strips.find((s) => s.owner.id === id)
  if (!strip || strip.owner.kind === 'fork' || strip.owner.kind === 'cross') return
  const { sections, owner } = strip
  let nearest = Infinity,
    t = 0
  for (let i = 1; i < sections.length; i++) {
    const a = sections[i - 1].center,
      b = sections[i].center
    const x = b.x - a.x,
      z = b.z - a.z
    const k = clamp(((from.x - a.x) * x + (from.z - a.z) * z) / (x * x + z * z || 1), 0, 1)
    const d = (from.x - a.x - k * x) ** 2 + (from.z - a.z - k * z) ** 2
    if (d < nearest) {
      t = (i - 1 + k) / (sections.length - 1)
      nearest = d
    }
  }
  const here = trackSection(owner, t)
  const sign = travel(c, owner)
  const reverse = sign < 0
  const yaw = normalAngle(here.yaw + (reverse ? 180 : 0))
  const length = owner.length!
  const left = (reverse ? t : 1 - t) * length
  // Continue across short stitched pieces before testing the sightline.
  // Limit both metres and arc length, so a tight curve cannot point back
  // across itself just because the opposite side happens to be visible.
  let run: Run = { part: owner, sign },
    span = left,
    budget = 4.2,
    arc = 38
  let goal = here.center,
    look = 0
  for (let i = 0; i < 8; i++) {
    const p = run.part,
      k = run.sign,
      rate = Math.abs(p.turn ?? 0) / p.length!
    const n = Math.min(span, budget, arc / Math.max(0.0001, rate))
    goal = trackSection(p, (k > 0 ? 1 : 0) - (k * (span - n)) / p.length!).center
    look += n
    budget -= n
    arc -= n * rate
    if (budget < 0.05 || arc < 1 || n < span) break
    const next = exit(c, run)
    if (!next) break
    run = next
    span = run.part.length!
  }
  return {
    yaw,
    left,
    look,
    goal,
    // On a very small radius a full 38° bend is shorter than 1.55 m.
    ahead: look >= 1.55 || arc < 1,
    at: (step: number) => trackSection(owner, t + (sign * step) / length).center,
  }
}

/** Turn setup only. Use the playing surface under this golfer, not the
 * last camera angle or the flag across a hairpin. No shot search, bank,
 * power or moving obstacle timing is computed here. */
export function stance(c: Course, ball: Point) {
  const from = point(ball.x, ball.y - R, ball.z)
  if (distance(from, c.tee) < 0.015 && Math.abs(from.y - c.tee.y) < 0.06) return c.tee.yaw
  const under = floorAt(c, from.x, from.z, from.y + 0.08)?.owner
  const pin = floorAt(c, c.cup.x, c.cup.z, c.cup.y + 0.08)?.owner
  const road = under && lane(c, from, under.id)
  const d = distance(from, c.cup)
  const target = direction(from, c.cup)
  const facing = road?.yaw ?? under?.yaw ?? c.tee.yaw
  const turn = Math.abs(normalAngle(target - facing))
  // A gap at a launch lip is intentional. A ground-only route would
  // turn the player back towards a path they just chose to bypass.
  if (road && under?.kind === 'ramp') return facing
  const visible = (d > 0.17 || Math.abs(from.y - c.cup.y) < 0.15) && clear(c, from, c.cup)
  if (
    visible &&
    (under?.kind === 'green' ||
      (under && pin?.id === under.id) ||
      d < 2.6 ||
      (turn < 25 && (!road || road.left < 5.6 || d < 8)))
  )
    return target

  // Look several metres down the current lane. At its exit, use a visible
  // point around the next corner. Never cut across a rail to get there.
  if (road?.ahead && clear(c, from, road.goal)) {
    return direction(from, road.goal)
  }
  let next: Point | undefined
  for (const p of path(c, from)) {
    const span = distance(from, p)
    if (span < 0.7) continue
    if (span > 4.65) break
    if (road && Math.abs(normalAngle(direction(from, p) - facing)) > (road.ahead ? 77 : 102)) continue
    if (clear(c, from, p)) next = p
    else if (next) break
  }
  if (next) return direction(from, next)
  if (road) {
    for (let step = Math.min(road.look, road.left); step >= 0.68; step -= 0.35) {
      const p = road.at(step)
      if (clear(c, from, p)) return direction(from, p)
    }
  }
  return facing
}
