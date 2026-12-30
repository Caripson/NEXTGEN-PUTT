import { blend, offset, type Point } from '../../course/model'
import { place, tint, type Paint } from '../art'
import type { Batches } from './kit'

/** Outside the mass of blossom a woody shoot carries small umbels.
 * The short individual flower stalks start on the same curved shoot.
 * Radius is in world units so a bigger tree does not grow bigger petals. */
export function floweringSpur(
  kit: Pick<Batches, 'boughs' | 'sakura'>,
  root: Point,
  tip: Point,
  radius: number,
  rnd: () => number,
  pigment?: Paint,
) {
  const size = Math.hypot(tip.z - root.z, tip.x - root.x, tip.y - root.y)
  const arm = kit.boughs.grow(
    [
      [root, radius * 0.41],
      [place(blend(root, tip, 0.53), (rnd() - 0.5) * size * 0.26, -size * 0.09), radius * 0.186],
      [tip, radius * 0.064],
    ],
    '#673432',
    4,
    2,
  )
  const groups = Math.min(5, Math.max(3, Math.round(size / (radius * 2.44))))
  const base = rnd() * 360
  for (let i = 0; i < groups; i++) {
    const knot = arm(1 - (i + 0.23 * rnd()) * (0.86 / groups))
    const n = 2 + Math.floor(rnd() * 3)
    for (let j = 0; j < n; j++) {
      const yaw = base + i * 139 + (360 * (j + rnd() * 0.37)) / n
      const pitch = (rnd() - 0.62) * 2.15
      const length = radius * (0.71 + rnd() * 1.04)
      const calyx = offset(knot, yaw, length * Math.cos(pitch), 0, length * Math.sin(pitch))
      const bud = rnd() < 0.169
      const colour = pigment ?? (bud ? 0xf46589 : [0xffc7cf, 0xffeff1, 0xff90a3, 0xffc3d6][(i + j) % 4])
      kit.boughs.grow(
        [
          [knot, radius * 0.077],
          [calyx, radius * 0.064],
        ],
        '#94484a',
        3,
        1,
      )
      kit.sakura.blossom(
        calyx,
        yaw,
        pitch,
        radius * (bud ? 0.39 : 0.78 + rnd() * 0.39),
        bud ? 1.27 : 0.19 + rnd() * 0.44,
        tint(colour, 0.72 + 0.71 * rnd()),
      )
    }
  }
}

/** UVs shifted two tiles right belong to individual flower cups. Keep the
 * paired petal lobes and notch in both the depth and colour passes.
 * The atlas provides veins and stamen detail even on the large petals. */
export const cherrySurface = (depth: boolean) => `
  if (vMapUv.x > 1.5) {
    vec2 p = (vMapUv - vec2(2.5, .5))*2.;
    float r = length(p);
    float angle = atan(p.y, p.x+.00001);
    float fold = abs(fract(.5+angle*.795775)-.5)*2.;
    float aa = clamp(fwidth(r)*.65,.018,.27);
    float edge = .972 - .367*pow(fold,4.) - .105*(1.-smoothstep(.0,.205,fold));
    diffuseColor.a *= 1.-smoothstep(edge-aa, edge+aa, r);
    ${
      depth
        ? ''
        : `
      // A single open flower at (388, 50) on the 768 px branch sheet.
      vec3 silk = texture2D(map,vec2(.505,.935)+p*.025).rgb;
      float throat = smoothstep(.024,.493,r);
      vec3 petal = mix(vec3(.47,.043,.052), .69*silk+vec3(.57,.53,.49), throat);
      petal *= 1.-.315*fold*fold+.16*smoothstep(.706,.994,r);
      float pollen = length(vec2((fract(angle*1.751+.5)-.5)*.177,r-.231-.04*sin(5.*angle)));
      petal = mix(vec3(.286,.087,.015),petal,smoothstep(.018,.074,pollen));
      diffuseColor.rgb *= petal;
    `
    }
  } else {
    #include <map_fragment>
    ${
      depth
        ? ''
        : `
      float white = smoothstep(.188,.688,dot(sampledDiffuseColor.rgb,vec3(.2,.72,.08)));
      diffuseColor.rgb *= mix(vec3(.86,.526,.586),vec3(1.79,1.71,1.56),white);
    `
    }
  }
`
