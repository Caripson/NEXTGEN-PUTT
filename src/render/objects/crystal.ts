import { Quaternion, Vector3 } from 'three'
import { blend, offset, type Point } from '../../course/model'
import { tint, v3, UP, type Art, type Paint } from '../art'
import type { Model } from './kit'

/** One continuous, hexagonal quartz prism. Cross sections are perpendicular
 * to growth. Tip and trunk literally share the six shoulder vertices, even
 * at steep inclinations. Narrow bevels catch light in the near field. */
export function quartz(
  art: Art,
  base: Point,
  tip: Point,
  width: number,
  colour: Paint,
  rnd: () => number,
  detailed: boolean,
) {
  const spine = v3(tip).sub(v3(base))
  const length = spine.length()
  if (length < 0.0001 || width <= 0) return
  const rotate = new Quaternion().setFromUnitVectors(UP, spine.normalize())
  const around = (rnd() * Math.PI) / 3
  const shoulder = 1 - Math.min(0.371, (width * 1.52) / length)
  const sides = 6
  const corners = Array.from({ length: sides }, (_, i) => {
    const a = around + (i * Math.PI) / 3
    const radius = width * (0.894 + 0.152 * rnd())
    const delta = new Vector3(radius * Math.sin(a), 0, radius * Math.cos(a)).applyQuaternion(rotate)
    return {
      start: v3(base).addScaledVector(delta, 0.841 + 0.147 * rnd()),
      end: v3(blend(base, tip, shoulder + (rnd() - 0.5) * Math.min(0.084, (1 - shoulder) * 1.32))).add(
        delta,
      ),
    }
  })
  const foot = tint(colour, 0.125),
    glint = tint(colour, 1.51).lerp(tint('#e6fcff'), 0.465)
  for (let i = 0; i < sides; i++) {
    const a = corners[i],
      b = corners[(i + 1) % sides]
    const hue = tint(colour, 0.451 + 0.611 * rnd())
    const c = tint(hue, 1.487)
    const cut = detailed ? 0.041 : 0
    const bottom = blend(a.start, b.start, cut),
      top = blend(a.end, b.end, cut)
    const bright = tint(hue, 2.1).lerp(glint, 0.311)
    art.tri(bottom, b.start, top, foot, tint(hue, 0.193), c)
    art.tri(b.start, b.end, top, tint(hue, 0.193), hue, c)
    art.tri(top, b.end, tip, bright, c, glint)
    art.tri(base, b.start, bottom, foot)
    if (detailed) {
      art.tri(base, bottom, a.start, foot)
      art.quad(a.start, bottom, top, a.end, hue, bright)
      art.tri(a.end, top, tip, bright, glint, glint)
    }
  }
}

export function geode(m: Model) {
  const { p, h, rnd, detail, crystal, stone } = m
  // Root clusters in a weathered matrix. Mirroring changes both the fan
  // and the small growths nested in the gaps between large crystals.
  for (let i = 0; i < (detail ? 30 : 14); i++) {
    const a = p.yaw + (p.mirror ? -1 : 1) * i * 137.506
    const u = i < 14 ? i / 14 : 0.51 + 0.33 * rnd()
    const base = offset(p, a, h * u * 0.26, 0, -0.021 * h)
    const reach = h * (0.044 + 0.287 * u) * (0.58 + 0.41 * rnd())
    const l = h * (i < 14 ? 1.021 - u * 0.699 : 0.124 + 0.29 * rnd())
    const tip = offset(base, a, reach, 0, l)
    const hue = p.color ?? (i === 0 || i % 4 === 0 ? '#ab75f0' : i % 3 ? '#49bcf3' : '#4be4d7')
    const colour = tint(hue, 0.71 + 0.53 * rnd())
    quartz(
      crystal,
      base,
      tip,
      h * (i < 14 ? 0.115 - u * 0.056 : 0.024 + 0.025 * rnd()),
      colour,
      rnd,
      detail,
    )
    if (i < 9) {
      const rock = offset(p, a, 0.274 * h)
      stone.put(
        'stone',
        rock,
        h * 0.319,
        h * (0.139 + 0.178 * rnd()),
        h * 0.269,
        tint('#584868', 0.41 + 0.6 * rnd()),
        a,
      )
    }
  }
}
