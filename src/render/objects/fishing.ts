import { Group } from 'three'
import { point, type Point } from '../../course/model'
import { Art, place } from '../art'
import { Breakers } from '../coast'
import { lifebuoy } from './lifebuoy'

/** Inshore fishing launch, about 5 m at the waterline. Stations run from
 * the transom to the stem. All fittings follow the hull, including the
 * fenders, while the small patch of disturbed water stays horizontal. */
export function fishingBoat(detail: boolean) {
  const vessel = new Group()
  const boat = new Group()
  // The wheelhouse and lacquered hull share the same local waterline,
  // camera transform and draw call. Fittings use the standard batch.
  const shell = new Art('pilothouse')
  const fittings = new Art({ rod: 'alloy', box: 'paint', orb: 'paint' })
  const lamps = new Art()
  const wash = new Breakers()
  const cream = '#f3e7cc',
    trim = '#99372b',
    rubber = '#222732',
    stainless = '#b8c2c2'
  const plank = '#946345',
    rope = '#c4aa7e'
  const rail = (a: Point, b: Point, d = 0.021, c = stainless) => fittings.beam(a, b, d, c)
  // Each pair gives the height and half-beam on the midships frame.
  // The aft quarters are rounder and the stem leans forward at the top.
  const stations = [
    [-0.48, 0.115],
    [-0.302, 0.577],
    [-0.088, 0.8],
    [0.049, 0.859],
    [0.095, 0.875],
    [0.373, 0.915],
    [0.434, 0.918],
    [0.477, 0.929],
    [0.538, 0.94],
    [0.568, 0.938],
  ]
  const colours = [
    '#632b2a',
    '#913726',
    '#aa3829',
    '#edd2a5',
    '#1e4c69',
    '#286583',
    '#f7eacf',
    rubber,
    plank,
  ]
  const frame = (u: number, k: number, side: number) => {
    const [y, beam] = stations[k]
    const sheer = 0.274 * u ** 4 + 0.083 * (1 - u) ** 5
    const lift = sheer * Math.max(0.13, (y + 0.48) / 1.048)
    const prow = u ** 3 * (0.36 + 0.64 * u)
    const elbow = (0.77 + 0.34 * Math.sin(Math.PI * u * 0.91)) * (1 - prow)
    return point(4.91 * u - 2.37 + 0.37 * (y - 0.15) * u ** 5, y + lift, side * (beam * elbow + 0.008))
  }
  const last = stations.length - 1
  const n = detail ? 27 : 16
  for (let i = 0; i < n; i++) {
    const u = i / n,
      v = (i + 1) / n
    for (const s of [-1, 1]) {
      for (let j = 0; j < last; j++) {
        const a = frame(u, j, s),
          b = frame(v, j, s),
          c = frame(v, j + 1, s),
          d = frame(u, j + 1, s)
        shell.quad(a, b, c, d, colours[j])
      }
      const a = frame(u, last, s),
        b = frame(v, last, s)
      // Gunwale, inner bulwark and the draining deck are separate faces.
      const inset = (p: Point) => point(p.x, p.y, p.z * 0.911)
      // Interpolate on the same station as the hull. A vertical inside
      // wall would protrude through the raked stem below the gunwale.
      const floor = (t: number) => {
        const low = frame(t, 4, s),
          high = frame(t, 5, s)
        return point(0.31 * low.x + 0.69 * high.x, 0.31 * low.y + 0.69 * high.y, 0.88 * low.z)
      }
      shell.quad(a, b, inset(b), inset(a), '#c99e69')
      const bottom = floor(u),
        end = floor(v)
      shell.quad(inset(a), inset(b), end, bottom, '#b3b3a5', '#887661')
      shell.quad(bottom, end, point(end.x, end.y), point(bottom.x, bottom.y), plank)
      if (detail && i % 4 === 0) rail(place(inset(a), 0, -0.013), bottom, 0.035, '#c89d6d')
    }
    shell.quad(frame(u, 0, -1), frame(v, 0, -1), frame(v, 0, 1), frame(u, 0, 1), '#452531')
  }
  for (const u of [0, 1]) {
    for (let j = 0; j < last; j++)
      shell.quad(frame(u, j, 1), frame(u, j, -1), frame(u, j + 1, -1), frame(u, j + 1, 1), colours[j])
    rail(frame(u, last, -1), frame(u, last, 1), 0.055, '#b98955')
  }
  rail(frame(1, 8, 1), frame(1, 2, 1), 0.038, rubber)
  for (const s of [-1, 1]) {
    // Bow pulpit, clear of the cabin. The supports reach the actual rail.
    let previous
    const spans = detail ? 6 : 3
    for (let i = 0; i <= spans; i++) {
      const u = 0.675 + (0.324 * i) / spans
      const base = frame(u, last, s)
      const high = place(base, 0, 0.323, s * 0.012)
      if (previous) rail(previous, high, 0.026)
      if (i % 2 === 0 || i === spans) rail(base, high, 0.022)
      previous = high
    }
    for (const u of [0.113, 0.352, 0.695]) {
      const rim = frame(u, last, s)
      const upper = place(rim, 0, -0.109, 0.097 * s)
      const end = place(upper, -0.055, -0.252, 0.012 * s)
      rail(rim, upper, 0.019, rope)
      rail(upper, end, 0.129, u === 0.352 ? '#d85c32' : '#d7e2e0')
      rail(upper, place(upper, 0.006, 0.035), 0.069, rubber)
      rail(end, place(end, 0, -0.019), 0.098, '#304b60')
      if (detail) fittings.put('orb', end, 0.127, 0.106, 0.127, u === 0.352 ? '#ce4929' : '#c6cfd1')
    }
    const stern = frame(0.064, last, s)
    rail(stern, place(stern, 0, 0.113), 0.041)
    rail(place(stern, -0.07, 0.113), place(stern, 0.07, 0.113), 0.026)
    if (detail) {
      // Scuppers bored through the rubbing strake. Short recesses follow
      // each station rather than cutting across the curve of the bow.
      for (const u of [0.151, 0.202, 0.52, 0.571, 0.768]) {
        const drain = (v: number) => place(frame(v, 5, s), 0, -0.009, 0.003 * s)
        rail(drain(u), drain(u + 0.024), 0.031, '#111e29')
      }
      const base = frame(0.839, last, s)
      rail(base, place(base, 0, 0.072), 0.042)
      rail(place(base, -0.079, 0.072), place(base, 0.079, 0.072), 0.027)
    }
    // A small water contact mark, without a speedboat wake at anchor.
    wash.patch(-0.55, s * 0.837, 2 * s, 2.41, 0.335, 0.021)
    wash.patch(1.524, 0.462 * s, -32 * s, 1.617, 0.28, 0.021)
  }

  // Slightly raked wheelhouse with a wide front screen and inset glazing.
  fittings.put('box', point(0.335, 0.64), 1.389, 0.683, 1.191, cream)
  fittings.put('box', point(0.335, 0.924), 1.424, 0.054, 1.232, trim)
  const wall = (bottom: Point, top: Point, other: Point, far: Point, panes: number) => {
    const at = (t: number, p: Point, q: Point) =>
      point(p.x + (q.x - p.x) * t, p.y, p.z + (q.z - p.z) * t)
    shell.quad(bottom, other, far, top, '#ffb363', '#173448')
    rail(bottom, other, 0.047, rubber)
    rail(top, far, 0.051, rubber)
    for (let i = 0; i < panes; i++)
      rail(at(i / panes, bottom, other), at(i / panes, top, far), i ? 0.04 : 0.076, i ? rubber : cream)
  }
  const low = [
    point(-0.355, 0.983, -0.596),
    point(1.036, 0.983, -0.596),
    point(1.036, 0.983, 0.596),
    point(-0.355, 0.983, 0.596),
  ]
  const high = [
    point(-0.318, 1.511, -0.563),
    point(1.119, 1.511, -0.563),
    point(1.119, 1.511, 0.563),
    point(-0.318, 1.511, 0.563),
  ]
  for (let j = 0; j < 4; j++)
    wall(low[j], high[j], low[(j + 1) % 4], high[(j + 1) % 4], j === 3 ? 2 : 3)
  fittings.put('box', point(0.386, 1.551), 1.629, 0.078, 1.36, trim)
  fittings.put('box', point(0.386, 1.612), 1.58, 0.052, 1.312, cream)
  fittings.put('box', point(0.23, 1.661), 0.672, 0.059, 0.71, '#91a7af')
  for (const s of [-1, 1]) {
    lifebuoy(fittings, (x, y) => point(0.152 + x, 0.805 + y, 0.661 * s), 0.153, detail)
    const footing = point(0.94, 0.986, 0.62 * s)
    rail(footing, point(1.034, 1.482, 0.603 * s), 0.023)
    const light = point(0.601, 1.699, 0.599 * s)
    fittings.put('rod', light, 0.108, 0.13, 0.108, rubber)
    lamps.put(
      'orb',
      place(light, 0, 0.014, 0.028 * s),
      0.104,
      0.086,
      0.091,
      s > 0 ? '#84e5ae' : '#ff421c',
    )
    if (detail) {
      rail(point(1.055, 1.019, s * 0.292), point(1.122, 1.429, s * 0.183), 0.017, rubber)
      rail(point(1.114, 1.39, s * 0.38), point(1.122, 1.429, s * 0.053), 0.014, rubber)
      // Light stays, secured to eyes at the aft rail.
      rail(point(0.064, 2.443), point(-1.715, 0.676, s * 0.706), 0.012, '#657073')
    }
    if (detail) {
      // A paired handrail on the roof and the rain gutter under the eave.
      rail(point(-0.264, 1.718, s * 0.417), point(0.909, 1.718, s * 0.417), 0.022)
      for (const x of [-0.26, 0.32, 0.906])
        rail(point(x, 1.62, s * 0.417), point(x, 1.72, s * 0.417), 0.026)
      rail(point(-0.416, 1.557, s * 0.68), point(1.183, 1.557, s * 0.68), 0.022, rubber)
      rail(point(0.592, 0.687, s * 0.613), point(0.701, 0.687, s * 0.613), 0.029, rubber)
      // Slatted engine intake and the recessed edge of the cabin door.
      for (let j = 0; j < 4; j++) {
        const y = 0.716 + j * 0.034
        rail(point(-0.299, y, s * 0.596), point(-0.16, y, s * 0.596), 0.019, '#324251')
      }
      for (const x of [0.467, 0.896])
        rail(point(x, 0.377, s * 0.596), point(x, 0.913, s * 0.596), 0.012, '#8a806f')
    }
    rail(point(-1.87, 0.31, s * 0.54), point(-1.87, 1.136, s * 0.714), 0.052)
  }
  // Sorting bins, winch, handrail and an exhaust with a dark cap.
  fittings.put('box', point(-1.46, 0.424), 0.574, 0.26, 0.958, '#326574')
  fittings.put('box', point(-1.46, 0.562), 0.617, 0.061, 1.013, '#87a8a4')
  rail(point(-1.87, 1.136, -0.722), point(-1.87, 1.136, 0.722), 0.055)
  rail(point(-0.708, 0.403, -0.22), point(-0.708, 0.403, 0.22), 0.241, rope)
  for (const s of [-1, 1])
    rail(point(-0.708, 0.403, 0.207 * s), point(-0.708, 0.403, 0.247 * s), 0.307, rubber)
  rail(point(-0.148, 1.611, -0.389), point(-0.148, 2.026, -0.389), 0.103, '#4d515b')
  rail(point(-0.148, 2.026, -0.389), point(-0.281, 2.086, -0.389), 0.106, rubber)
  rail(point(0.033, 1.626), point(0.033, 2.829), 0.052, cream)
  rail(point(0.033, 2.312, -0.476), point(0.033, 2.312, 0.476), 0.041)
  for (const s of [-1, 1]) rail(point(0.033, 2.311, 0.439 * s), point(0.033, 2.094), 0.018)
  fittings.put('box', point(0.033, 2.589), 0.147, 0.071, 0.586, '#d7dfd8')
  lamps.put('orb', point(0.033, 2.835), 0.079, 0.092, 0.079, '#ffeabd')
  rail(point(0.044, 2.304, 0.37), point(0.073, 2.923, 0.441), 0.015, rubber)
  const ripple = wash.build()
  ripple.material.opacity = 0.29
  vessel.userData.drifting = true
  boat.add(shell.build(false), fittings.build(false), lamps.build(false, false))
  vessel.add(boat, ripple)
  return { vessel, boat }
}
