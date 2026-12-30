import { offset, type Point } from '../../course/model'
import { place, tint, type Art, type Paint } from '../art'

/** Geraniums grow in umbels. Each floret is a shallow cup with five
 * overlapping lobes, facing out from the cluster rather than at the camera.
 * All the triangles go into the existing double-sided leaf batch. */
export function pelargonium(
  art: Art,
  root: Point,
  center: Point,
  size: number,
  colour: Paint,
  angle: number,
) {
  const stalk = place(root, 0, 0, size * 0.0037)
  art.quad(root, stalk, place(center, 0, 0, size * 0.0026), center, '#425f27', '#8c9f49')
  for (let n = 0; n < 12; n++) {
    const tilt = 0.22 + (1.94 * n) / 12
    const yaw = angle + n * 137.5
    const stalkLength = size * (0.019 + 0.003 * Math.cos(angle + n))
    const head = offset(center, yaw, stalkLength * Math.sin(tilt), 0, stalkLength * Math.cos(tilt))
    const span = size * (0.0159 + 0.0032 * Math.sin(n * 8.15 + angle))
    art.tri(center, head, offset(head, yaw, 0, size * 0.002), '#465420', colour, colour)
    const local = (u: number, v: number, h: number) =>
      offset(
        head,
        yaw,
        span * (v * Math.cos(tilt) + h * Math.sin(tilt)),
        span * u,
        span * (h * Math.cos(tilt) - v * Math.sin(tilt)),
      )
    const dye = tint(colour, 1.26 + 0.37 * Math.sin(n * 7.1 + angle))
    const throat = tint(dye, 0.29)
    const rim = dye.clone().lerp(tint('#ffe1bc'), 0.12)
    const eye = local(0, 0, 0.13)
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257 + angle + n * 3.1
      const blade = (r: number, s: number, h: number) =>
        local(r * Math.sin(a) + s * Math.cos(a), r * Math.cos(a) - s * Math.sin(a), h)
      const tip = blade(1 + 0.108 * Math.sin(n + i * 12), 0, 0.38)
      const fold = blade(0.53, 0, 0.125)
      const left = blade(0.67, -0.49, 0.33)
      const right = blade(0.68, 0.492, 0.39)
      art.tri(head, left, fold, throat, rim, dye)
      art.tri(fold, left, tip, dye, rim, rim)
      art.tri(head, fold, right, throat, dye, rim)
      art.tri(fold, tip, right, dye, rim, dye)
      art.tri(eye, blade(0.21, -0.07, 0.06), blade(0.21, 0.07, 0.07), '#ffdf89', throat, throat)
    }
  }
}

/** Scalloped fan leaves curve out over the sill. */
export function geraniumLeaf(
  art: Art,
  base: Point,
  yaw: number,
  pitch: number,
  run: number,
  width: number,
  colour: Paint,
) {
  const blade = (a: number) => {
    const t = (a * Math.PI) / 10
    const r = (0.68 + 0.086 * Math.cos(7 * t)) * (0.96 + 0.05 * Math.sin(t * 5))
    const v = r * Math.cos(t)
    return offset(
      base,
      yaw,
      run * v,
      width * r * Math.sin(t),
      run * (v * pitch - 0.23 * r * r + 0.09 * Math.sin(5 * t)),
    )
  }
  for (let i = 0; i < 20; i++)
    art.tri(
      base,
      blade(i),
      blade(i + 1),
      tint(colour, 0.39),
      tint(colour, i % 3 === 0 ? 1.39 : 1),
      colour,
    )
}
