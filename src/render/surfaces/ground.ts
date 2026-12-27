import { isPassage } from '../../course/obstacles'
import * as T from 'three'
import { CUP, patchCorners, type Course } from '../../course/geometry'
import { DEG, type Point, type Surface } from '../../course/model'
import { tint, v3 } from '../art'
import type { Detail } from '../types'
import type { contact } from './contact'
import type { Materials } from './library'

const palette: Record<Surface, string> = {
  felt: '#448955',
  wood: '#bb875f',
  stone: '#b5b4aa',
  sand: '#eecc86',
  rough: '#749243',
}
const channel = { felt: 0, wood: 1, stone: 2, sand: 3, rough: 4, water: 5 }
const varying = 'varying vec3 ngPos; varying vec3 ngTerrain;\n'
const declarations = `
uniform sampler2D ngTeak,ngGrass,ngWave,ngCliff,ngContact;
uniform vec3 ngCup,ngSun;
uniform vec4 ngPlan;
uniform float ngDay,ngLantern,ngClock,ngWet;
float noise1(float n){return fract(sin(n*51.19)*2784.62);}
float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
float intensity(vec3 rgb){return dot(rgb,vec3(.27,.58,.15));}
vec3 microNormal(vec3 surf,vec3 n,float h){
  vec3 px=dFdx(surf), py=dFdy(surf);
  vec3 x=cross(py,n), y=cross(n,px);
  float det=dot(px,x);
  return normalize(max(1.e-9,abs(det))*n-sign(det)*(dFdx(h)*x+dFdy(h)*y));
}
`
const pigment = `
  vec2 p=ngPos.xz;
  float r=distance(p,ngCup.xz);
  bool mouth=abs(ngPos.y-ngCup.y)<0.047;
  if(r<${CUP} && mouth)discard;
  float mat=ngTerrain.x;
  vec3 mask=texture2D(ngContact,(p+ngPlan.xy)*ngPlan.zw).rgb;
  float d=distance(ngPos,cameraPosition);
  float heightMM=0., gloss=.89, shimmer=0.;
  float fade=1.-smoothstep(3.,16.,d);
  vec3 base=diffuseColor.rgb;
  if(mat<.5 || (mat>3.5 && mat<4.5)){
    float rough=step(3.5,mat);
    vec3 grass=texture2D(ngGrass,p*mix(1.13,.53,rough)).rgb;
    float patchTone=texture2D(ngWave,p*.025).b-.5;
    float blade=(grass.g-.49)*2.1;
    float stripe=smoothstep(-.17,.17,sin(2.46*p.y+.52*p.x+.17*patchTone));
    float value=.94+patchTone*.34+stripe*.10;
    value*=max(.15,1.+blade*1.52+(grass.r-.28)*.58);
    base*=vec3(1.015,.945,.81)*value;
    base*=1.-smoothstep(.334,.791,base.g)*.308;
    base*=vec3(1.+(grass.r-.28)*.76,1.,1.);
    heightMM=blade*(1.9+rough*3.1);
    gloss=.87-.09*grass.g;
    shimmer=.014*value;
  } else if(mat<1.5){
    vec2 uv=vec2(dot(p,ngTerrain.yz),dot(p,vec2(-ngTerrain.z,ngTerrain.y)));
    // Keep the board index stable while the camera pans. Sample with the
    // unwrapped gradients at seams to avoid a band of blurred end grain.
    float board=uv.y*5.12+.295;
    float no=floor(board);
    float v=fract(board);
    float seed=noise1(no+754.);
    vec2 scale=vec2(.72,1.21);
    vec2 tex=uv*scale+vec2(seed*1.17,seed*4.85);
    vec3 wood=textureGrad(ngTeak,tex,dFdx(uv)*scale,dFdy(uv)*scale).rgb;
    float value=intensity(wood);
    float seam=min(v,1.-v);
    float aa=clamp(fwidth(board)*.58,.0001,.24);
    float gap=1.-smoothstep(.007-aa,.012+aa,seam);
    float roll=1.-smoothstep(.008,.038+aa,seam);
    float wear=texture2D(ngWave,uv*vec2(.027,.091)).x;
    vec3 pigment=pow(max(wood,vec3(.001)),vec3(1.72))*vec3(1.12,1.11,1.16);
    pigment=mix(pigment,vec3(value*value)*vec3(1.13,.95,.93),.26+wear*.28);
    base*=pigment*vec3(2.06,4.23,7.23)*(.78+seed*.39);
    base*=1.-gap*.82-roll*.13;
    base+=max(.0,roll-gap)*vec3(.041,.032,.02);
    heightMM=1.86*value-roll*1.85+cos(6.283*v)*.12;
    gloss=clamp(.48+(value-.42)*.24+roll*.26+.09*wear,.33,.79);
    shimmer=.067*(1.-gap)*(.48+wear);
  } else if (mat<2.5) {
    vec3 cliff=texture2D(ngCliff,p*.53).rgb;
    float value=intensity(cliff);
    base*=max(.13,.96+(value-.55)*1.51);
    base*=mix(vec3(1.),cliff/max(.05,value),.22);
    heightMM=2.7*value;
    gloss=.68;
    shimmer=.026;
  } else if (mat>4.5) {
    vec4 ripple=texture2D(ngWave,p*.68+ngClock*vec2(.056,-.045));
    float v=ripple.g+ripple.a-1.;
    base=mix(vec3(.008,.12,.17),vec3(.016,.44,.47),.51+v);
    gloss=.15;
    heightMM=v*8.;
    shimmer=.4;
  } else {
    vec4 grit=texture2D(ngWave,p*.69);
    float value=grit.x+grit.a-1.;
    float fine=(grain(floor(p*350.))-.5)*fade;
    base*=.98+value*.54+fine*.38;
    heightMM=value*4.+fine*.84;
    gloss=.89;
  }
  if(ngWet>.0){
    float absorbent=mat<.5||mat>2.5?.47:1.;
    float wet=ngWet*absorbent;
    float glint=texture2D(ngWave,p*.341).y;
    base*=1.-.236*wet;
    shimmer+=wet*(.266+glint*.184);
    gloss=mix(gloss,.212+.13*glint,wet);
    heightMM*=1.-.374*wet;
  }
  if(mouth)base*=.63+.37*smoothstep(.15,.256,r);
  diffuseColor.rgb=max(vec3(.0005),base*max(.34,1.-mask.r*.91));
`

/** Mesh, opening, material and local orientation all come from the collision faces. */
export function ground(c: Course, detail: Detail, maps: Materials, plan: ReturnType<typeof contact>) {
  const pos: number[] = [],
    colors: number[] = [],
    types: number[] = []
  const push = (p: Point, color: T.Color, mat: Surface | 'water', yaw: number, lift = 0) => {
    pos.push(p.x, p.y + lift, p.z)
    colors.push(color.r, color.g, color.b)
    types.push(channel[mat], Math.cos(yaw * DEG), Math.sin(yaw * DEG))
  }
  for (const f of c.faces) {
    if (f.roof && isPassage(f.owner.kind)) continue
    const mat = f.roof ? 'stone' : f.surface
    const color = tint(
      f.roof
        ? palette.stone
        : (f.owner.color ?? (mat === 'felt' ? c.hole.conditions.turf : palette[mat])),
    )
    for (const p of [f.a, f.b, f.c]) push(p, color, mat, f.owner.yaw)
  }
  for (const patch of c.hole.parts)
    if (patch.kind === 'water' || patch.kind === 'sand') {
      const corners = patchCorners(patch)
      for (const i of [0, 1, 2, 2, 3, 0])
        push(
          corners[i],
          tint(patch.kind === 'water' ? '#208aa0' : '#ecc374'),
          patch.kind,
          patch.yaw,
          0.003,
        )
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setAttribute('terrain', new T.Float32BufferAttribute(types, 3))
  geo.computeVertexNormals()
  const mat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide })
  const cup = c.hole.parts.find((p) => p.kind === 'cup')
  mat.customProgramCacheKey = () => 'ng-ground-' + detail
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, maps.uniforms, plan, {
      ngCup: { value: cup ? v3(cup) : new T.Vector3(300, 0, 0) },
    })
    shader.vertexShader =
      'attribute vec3 terrain;' +
      varying +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n ngPos=position;ngTerrain=terrain;\n',
      )
    shader.fragmentShader =
      varying +
      declarations +
      shader.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + pigment)
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\n roughnessFactor=gloss;',
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        #include <normal_fragment_maps>
        ${detail === 'low' ? '' : 'normal=microNormal(-vViewPosition,normal,.001*heightMM*fade);'}
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        vec3 viewDir=normalize(vViewPosition);
        vec3 N=inverseTransformDirection(normal,viewMatrix);
        vec3 ray=reflect(-inverseTransformDirection(viewDir,viewMatrix),N);
        float glancing=pow(1.-clamp(dot(viewDir,normal),0.,1.),4.);
        float halo=pow(max(0.,dot(ngSun,ray)),14.);
        float sheen=shimmer*(.08+glancing)*(1.-mask.r*.71);
        vec3 sky=mix(vec3(.22,.32,.49),vec3(.79,.84,.93),ngDay);
        outgoingLight+=sheen*(sky+vec3(1.,.51,.18)*halo*4.3);
        outgoingLight+=(diffuseColor.rgb+.052)*ngLantern*vec3(2.25,1.04,.27)*mask.g;
        #include <opaque_fragment>
      `,
        )
  }
  const mesh = new T.Mesh(geo, mat)
  mesh.receiveShadow = true
  return mesh
}
