import * as T from 'three'
import { seeded, type Part } from '../../course/model'
import type { SceneTime } from '../types'

// One repeating 3D field for every hearth. Each texel stores two independent
// noise channels. The texture is allocated only on holes with actual fires.
function volume() {
  const random = seeded(61015),
    size = 32
  const pixels = new Uint8Array(size ** 3 * 2)
  for (let i = 0; i < pixels.length; i++) pixels[i] = random() * 256
  const map = new T.Data3DTexture(pixels, size, size, size)
  map.format = T.RGFormat
  map.minFilter = map.magFilter = T.LinearFilter
  map.wrapS = map.wrapT = map.wrapR = T.RepeatWrapping
  map.needsUpdate = true
  return map
}

const vary = `
 varying vec3 vSurface,vOrigin;
 varying float vSeed,vDistance;
`
const vertex =
  vary +
  `
#include <clipping_planes_pars_vertex>
void main(){
 mat4 space=modelMatrix*instanceMatrix;
 mat4 inv=inverse(space);
 vec4 world=space*vec4(position,1.);
 vOrigin=(inv*vec4(cameraPosition,1.)).xyz;
 if(isOrthographic){
   vec3 eye=vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
   vOrigin=position+normalize(mat3(inv)*eye)*5.;
 }
 vSurface=position;
 vSeed=float(gl_InstanceID)*.7193;
 vDistance=length(world.xyz-cameraPosition)/max(.001,length(space[0].xyz));
 vec4 mvPosition=viewMatrix*world;
 gl_Position=projectionMatrix*mvPosition;
 #include <clipping_planes_vertex>
}
`
const fragment =
  vary +
  `
#include <clipping_planes_pars_fragment>
uniform highp sampler3D field;
uniform float time,opacity;
uniform vec2 wind;
void main(){
 #include <clipping_planes_fragment>
 // The back face is the exit. Reconstruct the entry point even for an eye
 // inside the box. March front to back so a tongue hides the smoke behind it.
 vec3 ray=vSurface-vOrigin;
 float len=length(ray);
 vec3 dir=ray/max(.00001,len);
 vec3 inv=1./(dir+1.e-7);
 vec3 enter=min((-.5-vOrigin)*inv,(.5-vOrigin)*inv);
 float front=max(0.,max(enter.x,max(enter.y,enter.z)));
 float stride=(len-front)/float(SLICES);
 float jitter=fract(dot(gl_FragCoord.xy,vec2(.6382,.4219)));
 vec3 p=vOrigin+dir*(front+stride*(.35+.3*jitter));
 float t=time+vSeed*9.725;
 vec4 result=vec4(0.);
 float skirt=.032*sin(4.37*t);
 for(int i=0;i<SLICES;i++){
   vec3 b=p;
   b.y+=.5;
   b.xz-=wind*(.026*b.y+.038*b.y*b.y);
   b.xz-=vec2(skirt,cos(t*6.38-b.y*5.)*.037)*b.y;
   float fuel=length(b.xz);
   vec3 st=b*vec3(.272,.142,.272)+vec3(vSeed,-t*.157,t*.024);
   vec2 low=texture(field,st).rg-.5;
   vec2 fine=texture(field,st*2.7+vec3(low.x*.05,t*.136,low.y*.05)).rg-.5;
   b.xz+=(low*.219+fine*.091)*(.23+b.y*1.67);
   float height=b.y+low.x*.28+fine.y*.19;
   vec2 c=b.xz;
   float tips=min(min(length(c-vec2(.124,.04)),length(c-vec2(-.146,.035))),
                  min(length(c-vec2(.046,-.131)),length(c-vec2(-.022,.117))));
   float body=max(.149-.203*height-length(c),.093-.161*height-tips)+.051*low.y+.044*fine.x;
   float column=smoothstep(.011,.121,b.y)*(1.-smoothstep(.698,.976,b.y));
   float glow=smoothstep(-.059,.087,body);
   float flame=smoothstep(-.022,.024,body);
   vec3 heat=mix(vec3(2.4,.136,.004),vec3(3.43,1.36,.097),smoothstep(.012,.065,body));
   heat+=vec3(.94,1.53,1.07)*smoothstep(.059,.129,body);
   heat*=.77+.59*glow;
   float smoke=pow(max(0.,1.-fuel*2.66),2.)*(.44+low.y+.36*fine.x)*.59;
   float mass=max(0.,smoke)+glow*.71+flame*16.;
   float amount=1.-exp(-mass*stride*column);
   vec3 emit=mix(vec3(.128,.102,.091),heat,smoothstep(.1,2.1,mass));
   result+=vec4(emit,1.)*(amount*(1.-result.a));
   p+=dir*stride;
 }
 if(result.a<.004)discard;
 gl_FragColor=vec4(result.rgb/result.a, result.a*opacity*(1.-smoothstep(68.,141.,vDistance)));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`

const sparksVertex = `
 #include <clipping_planes_pars_vertex>
 attribute vec2 life;
 varying float hot;
 uniform float time;
 uniform vec2 wind;
 void main(){
   float seed=life.y;
   float age=fract(seed+time*(.53+.28*sin(seed*362.)));
   vec3 v=position;
   v.xz+=life.x*(vec2(sin(seed*74.+age*8.),cos(age*5.+seed*292.))*(.063+age*.144)+wind*(.038+age*.196)*age);
   v.y+=life.x*(.357+age*(.78+.55*seed));
   vec4 mvPosition=modelViewMatrix*vec4(v,1.);
   hot=(1.-age)*smoothstep(.09,.24,age);
   gl_Position=projectionMatrix*mvPosition;
   #include <clipping_planes_vertex>
   gl_PointSize=clamp(34.*hot*life.x/max(.1,-mvPosition.z),1.,5.);
 }`

function sparks(fires: Part[], uniforms: { time: { value: number }; wind: { value: T.Vector2 } }) {
  const geo = new T.BufferGeometry(),
    pts: number[] = [],
    tokens: number[] = []
  const random = seeded(170)
  for (const p of fires) {
    for (let j = 0; j < 13; j++) {
      pts.push(p.x, p.y, p.z)
      tokens.push(p.height ?? 1, random())
    }
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  geo.setAttribute('life', new T.Float32BufferAttribute(tokens, 2))
  const geometry = new T.Points(
    geo,
    new T.ShaderMaterial({
      clipping: true,
      uniforms,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: sparksVertex,
      fragmentShader: `
    #include <clipping_planes_pars_fragment>
    varying float hot;
    void main(){
       #include <clipping_planes_fragment>
       float d=distance(gl_PointCoord,vec2(.5));
       gl_FragColor=vec4(1.,.51,.055,hot*(1.-smoothstep(.15,.51,d)));
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
    }
   `,
    }),
  )
  geometry.frustumCulled = false
  return geometry
}

export function hearths(parent: T.Group, fires: Part[], detail: boolean) {
  if (!fires.length) return
  const field = volume()
  const common = { time: { value: 0 }, wind: { value: new T.Vector2() } }
  const material = new T.ShaderMaterial({
    clipping: true,
    uniforms: { ...common, field: { value: field }, opacity: { value: 1 } },
    defines: { SLICES: detail && fires.length <= 28 ? 18 : 9 },
    transparent: true,
    depthWrite: false,
    side: T.BackSide,
    vertexShader: vertex,
    fragmentShader: fragment,
  })
  material.addEventListener('dispose', () => field.dispose())
  const mesh = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), material, fires.length)
  const m = new T.Matrix4()
  fires.forEach((p, i) => {
    const h = p.height ?? 1
    mesh.setMatrixAt(i, m.makeScale(1.47 * h, 1.36 * h, 1.47 * h).setPosition(p.x, p.y + h * 0.79, p.z))
  })
  parent.add(mesh)
  const ash = detail ? sparks(fires, common) : undefined
  if (ash) parent.add(ash)
  return (t: SceneTime) => {
    common.time.value = t.reduced ? 0 : t.seconds
    common.wind.value.set(t.wind.x, t.wind.z).clampLength(0, 4)
    material.uniforms.opacity.value = material.opacity
    if (ash) ash.visible = !t.reduced
  }
}
