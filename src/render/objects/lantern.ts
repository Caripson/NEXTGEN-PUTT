import type { Art } from '../art'
import { DEG, offset } from '../../course/model'
import type { Model } from './kit'
import type { Lantern } from './lamps'

/** One shared set of teak and bronze instances. The top curves up along
 * all four hips. Every seam joins the next face using the same profile. */
export function lantern(model: Model, paper: Art): Lantern {
  const { p, at, detail, wood, metal, h, a, solid, box } = model
  const patina = '#694229',
    gilt = '#cd9351',
    bronze = '#8a502b',
    timber = '#763f25'
  const roof = p.color ?? '#754034'
  // Cap the post above the coping. Its foot remains under the mounting
  // surface when a lamp stands directly on a deck.
  solid(wood, 'round', 0, 0.15, 0, 0.243, 0.64, 0.243, timber)
  for (const [y, w, d] of [
    [0.42, 0.321, 0.056],
    [0.462, 0.39, 0.042],
    [0.522, 0.456, 0.082],
    [0.937, 0.469, 0.056],
  ]) {
    box(wood, 0, y, 0, w, d, w, y === 0.522 ? '#43251f' : timber)
  }
  for (const [y, w] of [
    [0.475, 0.447],
    [0.55, 0.47],
    [0.916, 0.438],
    [0.955, 0.498],
  ]) {
    box(metal, 0, y, 0, w, 0.013, w, y === 0.475 ? patina : gilt)
  }
  const center = at(0, 0.733, 0)
  paper.put('box', center, 0.341 * h, 0.359 * h, 0.341 * h, '#fff3c8', a)
  const rings = detail ? 4 : 2
  for (let i = 0; i < 4; i++) {
    const side = p.yaw + 90 * i
    const face = (x: number, y: number, d = 0.176) => offset(at(0, y, 0), side, d * h, x * h)
    const bar = (x: number, y: number, w: number, r: number, d: number, colour: string) =>
      metal.put('box', face(x, y, d), h * w, h * r, h * 0.012, colour, side * DEG)
    wood.put('box', face(0.182, 0.729, 0.182), 0.032 * h, 0.385 * h, 0.032 * h, timber, side * DEG)
    for (const y of [0.602, 0.865]) bar(0, y, 0.354, 0.009, 0.175, bronze)
    if (detail) {
      for (const s of [-1, 1]) {
        bar(s * 0.131, 0.736, 0.009, 0.351, 0.178, patina)
        const x = s * 0.127
        for (const y of [0.612, 0.855]) {
          const lift = y < 0.7 ? 1 : -1
          metal.beam(
            face(x, y + lift * 0.048, 0.177),
            face(x - s * 0.048, y, 0.177),
            0.007 * h,
            gilt,
            'box',
          )
        }
        bar(0.181, s * 0.134 + 0.735, 0.016, 0.016, 0.202, gilt)
      }
    }
    const cap = (u: number, v: number) => {
      const r = 0.262 - 0.223 * u
      const lift = 0.022 * v * v * (1 - u)
      return face(r * v, 0.948 + 0.034 * u + 0.151 * u * u + lift, r)
    }
    for (let j = 0; j < rings; j++) {
      const lo = j / rings,
        hi = (j + 1) / rings
      const panels = detail ? 4 : 2
      for (let k = 0; k < panels; k++) {
        const v = (2 * k) / panels - 1,
          w = (2 * (k + 1)) / panels - 1
        wood.quad(cap(lo, v), cap(hi, v), cap(hi, w), cap(lo, w), roof)
        if (!j) metal.beam(cap(0, v), cap(0, w), h * 0.013, bronze, 'box')
      }
      metal.beam(cap(lo, -1), cap(hi, -1), h * 0.014, gilt, 'box')
      if (detail) metal.beam(cap(lo, 0), cap(hi, 0), h * 0.0065, patina, 'box')
    }
    if (detail) {
      const edge = cap(0, 1)
      const tip = face(0.292, 1.015, 0.292)
      metal.beam(edge, tip, 0.016 * h, gilt, 'box')
      metal.put('box', tip, 0.024 * h, 0.024 * h, 0.024 * h, bronze, side * DEG)
    }
  }
  box(metal, 0, 1.128, 0, 0.107, 0.026, 0.107, patina)
  solid(metal, 'orb', 0, 1.169, 0, 0.073, 0.085, 0.073, gilt)
  if (detail) {
    for (const y of [0.044, 0.351]) solid(wood, 'round', 0, y, 0, 0.25, 0.031, 0.25, patina)
    solid(metal, 'orb', 0, 1.218, 0, 0.032, 0.056, 0.032, gilt)
  }
  return { center, size: h * 2.83 }
}

/** Woven paper with an opal core and a darker seam at the timber frame.
 * Fade the silk threads by their screen footprint. */
export const lampshade = `
  float u=min(abs(vLamp.x),abs(vLamp.z));
  vec2 silk=vec2(u,vLamp.y);
  float d2=dot(silk*vec2(1.,.839),silk*vec2(1.,.839));
  float flare=exp(-d2*4.235);
  float seam=smoothstep(.372,.501,max(silk.x,abs(silk.y)));
  vec2 filterWidth=fwidth(silk);
  float warp=(1.-smoothstep(.006,.018,filterWidth.x))*sin(u*177.);
  float weft=(1.-smoothstep(.004,.012,filterWidth.y))*sin(vLamp.y*261.+.21*warp);
  float paper=1.+warp*.029+weft*.018-.53*seam;
  vec3 rim=vec3(.863,.358,.112);
  vec3 warmth=mix(rim,vec3(1.,.763,.331),flare);
  vec3 shade=vec3(.614,.488,.357)*(.346+.317*flare);
  outgoingLight=(shade+lit*warmth*(.176+1.195*flare))*paper;
  // Three gilt petals printed in the fibre, lit through the paper.
  // Local coordinates keep the ornament upright on every face.
  float fw=max(.0023, max(filterWidth.x,filterWidth.y)*.54);
  float ht=vLamp.y+.116;
  float mid=clamp(ht/.283,0.,1.);
  float side=clamp((ht+.015)/.189,0.,1.);
  float shape=4.*mid*(1.-mid);
  float lotus=abs(u-.079*shape);
  float petal=abs(abs(u-.181*side)-.056*4.*side*(1.-side));
  float line=min(max(lotus,abs(ht-.141)-.141),max(petal,abs(ht-.079)-.094));
  line=min(line,max(abs(ht+.034),u-.12));
  float design=(1.-smoothstep(.007-fw,.009+fw,line))*(1.-smoothstep(.023,.056,fw));
  outgoingLight=mix(outgoingLight,vec3(.223,.09,.024)+.146*lit*warmth,design*.91);
  #include <opaque_fragment>
`

/** A storm lantern for the fishing harbour and cave piers. */
export function harbourLamp(model: Model, paper: Art): Lantern {
  const { p, at, detail, wood, metal, h, solid, beam } = model
  const iron = p.color ?? '#35465a'
  solid(wood, 'round', 0, 0.176, 0, 0.178, 0.719, 0.178, '#653f2b')
  const center = at(0, 0.733, 0)
  solid(paper, 'round', 0, 0.733, 0, 0.217, 0.293, 0.217, '#ffe9b8')
  for (const [y, w] of [
    [0.452, 0.212],
    [0.547, 0.301],
    [0.585, 0.327],
    [0.881, 0.321],
    [0.965, 0.154],
  ]) {
    solid(metal, 'round', 0, y, 0, w, 0.04, w, iron)
  }
  solid(metal, 'cone', 0, 0.942, 0, 0.326, 0.116, 0.326, iron)
  for (let i = 0; i < 4; i++) {
    const a = 0.781 + (i * Math.PI) / 2,
      x = 0.121 * Math.sin(a),
      z = 0.121 * Math.cos(a)
    beam(metal, at(x, 0.567, z), at(x, 0.891, z), 0.018, iron)
  }
  if (detail) for (const y of [0.651, 0.791]) solid(metal, 'round', 0, y, 0, 0.237, 0.01, 0.237, iron)
  return { center, size: h * 1.98 }
}
