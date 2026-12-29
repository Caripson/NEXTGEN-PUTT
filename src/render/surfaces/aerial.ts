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
uniform mat4 viewToLight, viewToWorld;
uniform vec3 solar;
uniform vec4 air, drift;
uniform sampler2D shadowAtlas;
float visibility(vec3 p){
  float edge=min(.5-abs(.5-p.x),.5-abs(.5-p.y));
  float bound=smoothstep(.002,.106,edge);
  float limit=unpackRGBAToDepth(texture2D(shadowAtlas,clamp(p.xy,.001,.999)));
  return mix(.52,smoothstep(-.00055,.00013,limit-p.z),bound);
}
// The shadow camera follows the ball. Density lives in world space so
// light stays between the same trees when the player aims or orbits.
float mediumAt(vec3 p) {
  vec3 q=p-vec3(drift.x,drift.z,drift.y);
  float layer=mix(1.,.31,smoothstep(.5,5.7,q.y));
  float swell=sin(dot(q,vec3(.69,.373,.29)))+.53*cos(dot(q,vec3(.26,.64,-.91)));
  return layer*(.856+drift.w*swell);
}
// A directional source past the shadow map. Sample openings in front
// of the projected disc. This also catches thin palm tips against the sky.
float distant(vec2 path,float jitter){
  float aperture=0.;
  float total=0.;
  for(int j=0;j<SUN_STEPS;j++){
    float s=(float(j)+jitter)/float(SUN_STEPS);
    vec2 uv=vUV+path*s;
    if(any(lessThan(uv,vec2(.0)))||any(greaterThan(uv,vec2(1.))))break;
    float opening=smoothstep(95.,155.,metres(uv));
    float weight=1.-.49*s;
    aperture+=weight*opening;
    total+=weight;
  }
  return aperture/max(total,1.);
}
vec3 haze(vec3 surface){
  if(air.w<.001)return vec3(0.);
  float lengthMetres=length(surface);
  if(lengthMetres<1.6)return vec3(0.);
  vec3 ray=surface/lengthMetres;
  float facing=max(0.,dot(normalize(solar),ray));
  // Forward-weighted scattering. Clamp at the solar disc so reflected
  // highlights on the cup rim and the white ball keep their contrast.
  float g=.58;
  float phase=(1.-g*g)*pow(max(.165,1.+g*g-2.*g*facing),-1.5);
  float energy=.095+.404*phase;
  float span=min(22.,lengthMetres)*.989;
  vec3 base=viewToLight[3].xyz;
  vec3 stepRay=mat3(viewToLight)*ray*span/float(AIR_STEPS);
  vec3 origin=viewToWorld[3].xyz;
  vec3 travel=mat3(viewToWorld)*ray*span/float(AIR_STEPS);
  float offset=.5+(dither(gl_FragCoord.xy)-.5)*.81;
  float beam=0.;
  float scatter=0.;
  // Integrate light and extinction in equal distances along the ray.
  float stride=span/float(AIR_STEPS);
  float transmission=1.;
  for(int j=0;j<AIR_STEPS;j++){
    float s=float(j)+offset;
    float extinction=.059*stride*mediumAt(origin+travel*s);
    float absorbed=1.-exp(-extinction);
    float weight=transmission*absorbed;
    beam+=weight*visibility(base+stepRay*s);
    transmission-=weight;
  }
  vec2 path=sunlight.xy-vUV;
  float radius=length(path*vec2(pixel.y/pixel.x,1.));
  if(sunlight.z>.0&&radius<.81&&lengthMetres>3.){
    float mask=distant(path,offset);
    scatter=sunlight.z*exp(-radius*3.48)*mask*smoothstep(3.,10.,lengthMetres);
    scatter*=smoothstep(.0,.065,radius)*(1.-smoothstep(.6,.81,radius));
  }
  float depth=smoothstep(1.6,5.9,lengthMetres);
  return air.rgb*air.w*depth*(energy*beam+.61*scatter);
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
