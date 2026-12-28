import { seeded, type Point } from '../../course/model'
import { place, tint, type Art, type Paint } from '../art'

/** Individual cooling joints, with a second ring chipping the top face.
 * A transverse split has its own dark recess and bright, freshly exposed
 * lower edge. The summit and base of a column are stable at either LOD. */
export function column(
  art: Art,
  foot: Point,
  diameter: number,
  height: number,
  angle: number,
  seed: number,
  detailed: boolean,
  pigment: Paint = '#555d65',
) {
  const rand = seeded(seed)
  const half = diameter * 0.5
  const slant = Math.min(height * 0.133, diameter * 0.13)
  const tilt = (rand() - 0.5) * slant * 1.27
  const across = (rand() - 0.5) * slant * 1.036
  const lean = (rand() - 0.5) * diameter * 0.108
  const flare = (rand() - 0.5) * diameter * 0.084
  const tone = tint(pigment, 0.59 + 0.666 * rand())
  const lid = tint(tone, 0.63 + 0.54 * rand()).lerp(tint('#a6b0a5'), 0.074 + 0.15 * rand())
  const chipped = rand()
  const corners = Array.from({ length: 6 }, (_, i) => {
    const a = angle + (i * Math.PI) / 3 + (rand() - 0.5) * 0.084
    const radius = half * (0.927 + 0.064 * rand())
    const x = Math.sin(a),
      z = -Math.cos(a)
    const y = height + tilt * x + across * z - slant * (0.04 + rand() * 0.63)
    const chip = Math.min(
      y * 0.23,
      diameter * (0.023 + 0.049 * rand() + (i === Math.floor(chipped * 6) ? 0.188 * rand() : 0)),
    )
    const at = (length: number, r: number) =>
      place(foot, (lean * length) / height + x * r, length, (flare * length) / height + z * r)
    const peak = at(y, radius - chip * (0.42 + 0.311 * rand()))
    const bottom = at(0, radius * 1.04)
    const shoulder = at(y - chip, radius * 0.987)
    const joint = (u: number, notch: number) => at(u * y, radius * 1.012 + notch)
    return { peak, bottom, shoulder, joint }
  })
  const atTop = place(foot, lean, height - slant * 0.14, flare)
  const recess = detailed && height > diameter * 0.97
  const seam = 0.17 + rand() * 0.41
  const gap = (0.037 * diameter) / height
  const layers = [{ row: corners.map((v) => v.bottom), tone: tint(tone, 0.43) }]
  if (recess) {
    for (const [delta, scale, shade] of [
      [-1.11, 0, 0.81],
      [0, -0.033, 0.165],
      [1.08, -0.007, 0.706],
    ]) {
      layers.push({
        row: corners.map((v) => v.joint(seam + delta * gap, diameter * scale)),
        tone: tint(tone, shade),
      })
    }
  }
  layers.push(
    { row: corners.map((v) => v.shoulder), tone },
    { row: corners.map((v) => v.peak), tone: lid },
  )
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6
    const face = 0.788 + 0.33 * rand()
    for (let k = 1; k < layers.length; k++) {
      const a = layers[k - 1],
        b = layers[k]
      art.quad(a.row[j], a.row[i], b.row[i], b.row[j], tint(a.tone, face), tint(b.tone, face))
    }
    art.tri(atTop, corners[j].peak, corners[i].peak, tint(lid, 1.08), tint(lid, face), lid)
    // Raised columns also work as free-standing props above a playable tunnel.
    art.tri(foot, corners[i].bottom, corners[j].bottom, tint(tone, 0.35))
  }
}
