import * as T from 'three'
import type { Course } from '../../course/geometry'

/** Stabilise the key shadow projection while following the ball. Move both
 * ends of the light in its own image plane by fractions of a texel. The deck
 * can be on a roof 20 m above the water, or on a bridge above another lane. */
export function anchorShadow(key: T.DirectionalLight, focus: T.Vector3) {
  const n = key.position.clone().sub(key.target.position).normalize()
  const u = new T.Vector3(n.z, 0, -n.x).normalize()
  const v = new T.Vector3().crossVectors(n, u)
  const { camera, mapSize } = key.shadow
  const w = (camera.right - camera.left) / mapSize.x
  const h = (camera.top - camera.bottom) / mapSize.y
  const correction = (axis: T.Vector3, step: number) => {
    const value = focus.dot(axis)
    return Math.round(value / step) * step - value
  }
  const shift = focus
    .clone()
    .sub(key.target.position)
    .addScaledVector(u, correction(u, w))
    .addScaledVector(v, correction(v, h))
  key.target.position.add(shift)
  key.position.add(shift)
}

/** The entire playable prism, including the flag and any landings, stays
 * inside the sharp region. Scenery beyond it may fall out of focus. */
export function focusLimit(c: Course, cam: T.PerspectiveCamera) {
  const b = c.bounds
  const m = cam.matrixWorldInverse.elements
  return Math.max(
    6,
    -m[14] -
      m[2] * (m[2] < 0 ? b.maxX : b.minX) -
      m[6] * (m[6] < 0 ? b.maxY + 2.6 : b.minY - 0.45) -
      m[10] * (m[10] < 0 ? b.maxZ : b.minZ) +
      0.85,
  )
}

/** Integrate direct single scattering through the shadow volume. The
 * quarter-size pass samples in metres and the same directional shadow map as
 * the scene. The sample pattern is stable with no frame-history jitter. */
export const aerialShader = `
#include <packing>
uniform mat4 viewToLight;
uniform vec3 solar;
uniform vec4 air;
uniform sampler2D shadowAtlas;
float visibility(vec3 p){
  float edge=min(.5-abs(.5-p.x),.5-abs(.5-p.y));
  float bound=smoothstep(.002,.106,edge);
  float limit=unpackRGBAToDepth(texture2D(shadowAtlas,clamp(p.xy,.001,.999)));
  return mix(.61,step(p.z-.0004,limit),bound);
}
vec3 haze(vec3 surface){
  if(air.w<.001)return vec3(0.);
  float lengthMetres=length(surface);
  vec3 ray=surface/max(.001,lengthMetres);
  float facing=max(0.,dot(normalize(solar),ray));
  float energy=.17+.84*pow(facing,4.)+1.58*pow(facing,34.);
  float span=min(18.,lengthMetres)*.979;
  vec3 base=viewToLight[3].xyz;
  vec3 stepRay=mat3(viewToLight)*ray*span/float(AIR_STEPS);
  float offset=.5+(dither(gl_FragCoord.xy)-.5)*.81;
  float beam=0.;
  for(int j=0;j<AIR_STEPS;j++){
    float s=float(j)+offset;
    beam+=visibility(base+stepRay*s)*(1.-s*(.47/float(AIR_STEPS)));
  }
  float depth=(1.-exp(-.073*span))*smoothstep(1.7,6.,lengthMetres);
  return air.rgb*air.w*energy*depth*beam/float(AIR_STEPS);
}
`

export const focusShader = `
uniform float sharp;
vec3 scenery(vec3 source, float d){
  #ifdef FINE
    if(d>sharp&&sharp<120.){
      // A soft aperture on distant highlights. Reject foreground samples
      // at a discontinuity, so a flagpole never bleeds into the sky.
      float blur=smoothstep(sharp,sharp+36.,d);
      float radius=(.0006+.00315*blur);
      // Leave point sources as pinpricks at night, even in a low shot.
      radius*=mix(.348,1.,smoothstep(.15,.55,daylight));
      vec2 axis=vec2(.8846,.4664);
      vec2 lens=radius*vec2(pixel.x/pixel.y,1.);
      vec3 sum=source*1.35;
      float amount=1.35;
      for(int i=0;i<9;i++){
        vec2 tap=vUV+axis*lens*(.362+.072*float(i));
        vec3 col=sampleColour(tap);
        float strength=(.85+.68*luma(col))*smoothstep(sharp-.05,sharp+1.7,metres(tap));
        sum+=col*strength;
        amount+=strength;
        axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
      }
      return mix(source,sum/amount,.913*smoothstep(sharp,sharp+15.,d));
    }
  #endif
  return source;
}
`
