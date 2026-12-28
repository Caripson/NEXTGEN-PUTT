import { offset, type Point } from '../../course/model'
import { type Art, tint } from '../art'

/** A flared steel crown woven around a planted column. The spiral sweeps
 * split into illuminated branches above the observation balcony. */
export function lightTree(
  structure: Art,
  lamps: Art,
  p: Point,
  h: number,
  yaw: number,
  fine: boolean,
  colour = '#ee5bb7',
  mirror = false,
) {
  const n = fine ? 15 : 8
  const at = (a: number, y: number, r = 0) => offset(p, yaw + (mirror ? -a : a), h * r, 0, y * h)
  const vine = '#154b43',
    sky = '#bfd7fd'
  structure.put('taper', at(0, 0.301), h * 0.204, h * 0.67, h * 0.204, vine)
  structure.put('rod', at(0, 0.625), h * 0.176, h * 0.148, h * 0.176, '#445069')
  lamps.put('rod', at(0, 0.686), h * 0.186, h * 0.027, h * 0.186, sky)
  structure.put('rod', at(0, 0.64), h * 0.251, h * 0.034, h * 0.251, '#3b3e50')
  lamps.put('rod', at(0, 0.655), h * 0.26, h * 0.008, h * 0.26, colour)
  for (let i = 0; i < n; i++) {
    const a = (360 * i) / n,
      tilt = Math.sin(a * 7.9) * 0.039
    const stripe = i % 2 ? tint(colour, 0.729) : tint(colour, 1.4)
    const foot = at(a - 42, 0.003, 0.167)
    const trunk = at(a, 0.491, 0.089)
    const branch = at(a + 14, 0.768 + tilt * 0.76, 0.143)
    const joint = at(a + 6, 0.891 + tilt, 0.248)
    const end = at(a + 19, 0.962 + tilt, 0.388)
    const other = at(a - 6, 0.908 - tilt, 0.316)
    structure.beam(foot, trunk, h * 0.019, '#566379', 'box')
    structure.beam(trunk, branch, h * 0.018, '#704473', 'box')
    lamps.beam(branch, joint, h * 0.009, stripe, 'box')
    lamps.beam(joint, end, h * 0.0058, stripe, 'box')
    lamps.beam(joint, other, h * 0.006, stripe, 'box')
    lamps.beam(branch, at(a + 14 - 360 / n, 0.749, 0.143), h * 0.006, colour, 'box')
    if (fine) {
      lamps.beam(trunk, branch, h * 0.005, sky, 'box')
      lamps.beam(branch, at(a + 6 + 360 / n, 0.891 - tilt, 0.248), h * 0.006, colour, 'box')
      lamps.beam(other, at(a + 19 - 360 / n, 0.964 - tilt, 0.388), h * 0.004, '#ffb2dc', 'box')
      for (let j = 0; j < 4; j++)
        structure.put(
          'leaf',
          at(a + 27 * j, 0.104 + 0.12 * j + tilt, 0.093),
          h * 0.061,
          h * 0.173,
          h * 0.05,
          tint('#249572', 0.46 + 0.37 * j),
          a,
          tilt,
          tilt * 7,
        )
      structure.put('orb', end, h * 0.011, h * 0.013, h * 0.011, sky)
    }
  }
}
