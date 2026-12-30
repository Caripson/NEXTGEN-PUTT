import { exposedDeck } from './deck'
import * as T from 'three'
import { triangulate } from '../../course/triangulate'
import {
  CUP,
  R,
  floorAt,
  normalize,
  patchCorners,
  paintSupport,
  type Course,
} from '../../course/geometry'
import { DEG, MAX_KNOTS, isArc, offset, type Part, type Point, type Surface } from '../../course/model'
import { patchWindow } from './clipping'
import { lamps } from './practicals'
import { edges, precipitation, furrows } from './settling'
import { rainRings } from './rain'
import { polish } from './reflection'
import { stripColour, terraces } from '../clearance'
import { tint, v3 } from '../art'
import type { Detail } from '../types'
import type { contact } from './contact'
import type { Materials } from './library'

import { finishOf, isPatch } from '../../course/contour'
import { colour, groundColour } from './pigment'

const channel = { felt: 0, wood: 1, stone: 2, sand: 3, rough: 4, water: 5 }
// The atlas bias for large scenery can detach the shadow of a 55 mm ball.
// Test the sun ray against the sphere at the actual turf, inlay or cup rim.
// Ambient occlusion on the tangent plane falls as (radius / distance)^3.
export const ballContact = `
uniform vec4 ngBall;
uniform vec3 ngSun;
vec2 ngBallLight(vec3 p){
  vec3 delta=(ngBall.xyz-p)*${1 / R};
  float d2=dot(delta,delta);
  if(ngBall.w<=0. || d2>=400.) return vec2(1.);
  float ratio=1./max(1.,d2);
  float cover=ratio*sqrt(ratio)*(1.-smoothstep(4.,16.,d2));
  float along=max(0.,dot(delta,ngSun));
  float radial=sqrt(max(0.,d2-along*along));
  float blur=.12+.105*along;
  float shade=(1.-smoothstep(1.-blur,1.+blur,radial))*smoothstep(0.,.4,along);
  shade*=(1.-smoothstep(4.,18.,along))/max(1.,blur*blur);
  return 1.-ngBall.w*vec2(.983*cover,.96*shade);
}
`
const varying =
  'varying vec3 ngPos; varying vec3 ngTerrain; varying vec4 ngEdge; varying vec2 ngStrip;\n'
const declarations = `
${ballContact}
${precipitation}
${furrows}
${rainRings}
#ifdef NG_POLISH
uniform sampler2D ngDeckMap;
uniform mat4 ngDeckProjection;
uniform vec3 ngDeck;
#endif
uniform sampler2D ngTimber,ngGrass,ngWave,ngCliff,ngContact;
uniform float ngCedar;
uniform vec3 ngCup,ngTee,ngTeeBasis,ngLeftLED,ngRightLED;
uniform vec2 ngGust;
uniform vec4 ngPlan,ngPondEntry,ngSalute;
uniform vec3 ngColours[4];
uniform vec3 ngPondHeight;
uniform float ngDay,ngLantern,ngClock,ngWet,ngLights;
#ifdef NG_BOUNDARY
  uniform highp sampler2D ngBoundary;
#endif
// Exact distance to the outline, not the diagonals inside a concave patch.
float edgeDistance(vec2 p){
  #ifdef NG_BOUNDARY
    if(ngEdge.w<0.){
      float nearest=100.;
      bool draped=ngEdge.y>0.5;
      bool inside=!draped;
      int row=int(ngEdge.x+.5);
      int count=int(-ngEdge.w+.5);
      for(int k=0;k<${MAX_KNOTS};k++){
        if(k>=count) break;
        vec4 ab=texelFetch(ngBoundary,ivec2(k,row),0);
        vec2 d=ab.zw-ab.xy;
        vec2 v=p-ab.xy;
        if(draped&&((ab.y>p.y)!=(ab.w>p.y))&&p.x<ab.x+(v.y*d.x)/d.y)inside=!inside;
        vec2 r=v-d*clamp(dot(v,d)/max(1e-12,dot(d,d)),0.,1.);
        nearest=min(nearest,dot(r,r));
      }
      return inside?sqrt(nearest):-1.;
    }
  #endif
  if(ngEdge.w<.001)return 1.;
  return min(ngEdge.y-abs(ngEdge.x),ngEdge.w-abs(ngEdge.z));
}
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
  // Full-deck triangles of an inlay are clipped to the same loop that
  // the solver uses. No fringe of wood, stone or felt outside the stroke.
  if((mat<2.5 || (mat>3.5 && mat<4.5)) && abs(ngEdge.w)>.001 && edgeDistance(p)<0.) discard;
  vec3 mask=texture2D(ngContact,(p+ngPlan.xy)*ngPlan.zw).rgb;
  float d=distance(ngPos,cameraPosition);
  float heightMM=0., gloss=.89, shimmer=0.;
  float fade=1.-smoothstep(3.,16.,d);
  float footprint=length(fwidth(p));
  vec4 drops=vec4(0.);
  vec3 base=diffuseColor.rgb;
  if(mat<.5 || (mat>3.5 && mat<4.5)){
    float rough=step(3.5,mat);
    // A long shallow view can put many fibres into one pixel even near
    // the camera. Filter their relief as well as the mipmapped pigment.
    float thread=1.-smoothstep(.004,.024,footprint);
    fade*=thread;
    vec3 grass=texture2D(ngGrass,p*mix(1.13,.53,rough)).rgb;
    vec3 fields=texture2D(ngWave,p*.039).rgb-.5;
    float patchTone=fields.b;
    vec2 fineUv=mat2(.613,-.824,.824,.613)*p;
    vec2 weave=fineUv*mix(2.84,1.58,rough);
    vec3 nap=texture2D(ngGrass,weave).rgb;
    // Offset a second layer of fibres along the eye ray. The rough has
    // longer tufts. The filter fades them before they shimmer at a distance.
    #ifdef NG_PILE
      vec2 eye=(cameraPosition.xz-p)/max(.41,d);
      vec2 skew=mat2(.613,-.824,.824,.613)*eye;
      vec2 delta=skew*mix(.0092,.023,rough)*(.66+nap.g);
      vec3 root=textureGrad(ngGrass,weave-delta,dFdx(weave),dFdy(weave)).rgb;
      float rim=smoothstep(.33,.61,nap.g+nap.r*.14);
      float depth=(root.g-.49)*.41+.36*(nap.g-root.g);
      float range=(1.-smoothstep(1.7,6.6,d))*thread;
      nap=mix(nap,root,range*.58*(1.-rim));
      nap.g+=depth*range*.72;
    #endif
    float strand=clamp((nap.g-.49)*3.16+(nap.r-.24)*.683,-.55,.61);
    float tufts=(nap.g-nap.r*.36-.397)*2.8;
    float tip=clamp(tufts*.85+fields.r*.21+strand*.67,-.41,.63);
    float blade=(grass.g-.49)*2.1;
    // Alternating direction of the pile, with small changes of nap and
    // colour. The second sample is oblique to avoid a visible repeating grid.
    float stripe=smoothstep(-.23,.23,sin(3.21*p.y+1.93*p.x+.127*patchTone));
    float value=.857+patchTone*.47+stripe*.117+fields.r*.181;
    value*=max(.15,1.+blade*1.84+(grass.r-.28)*.62+tip*.69);
    base*=vec3(.943,.864,.82)*value;
    base*=1.-smoothstep(.294,.771,base.g)*.355;
    base*=mix(vec3(1.),vec3(.88,.947,1.04),smoothstep(.53,.96,ngDay));
    base*=vec3(1.018+(grass.r-.28)*.87+tip*.29,1.,.945+.172*strand);
    base=mix(base,base*vec3(1.13,.91,.72),rough*.82);
    float fibre=max(.06,.68+strand*.67);
    float brush=max(0.,dot((cameraPosition.xz-p)/max(.001,d),vec2(.52,.855))*(stripe*2.-1.));
    base*=1.-rough*.164+.038*fibre;
    base+=base*vec3(.191,.126,.089)*brush;
    heightMM=(blade+.57*tufts)*(2.56+rough*4.74);
    gloss=.86-.116*grass.g;
    shimmer=(.021+tip*.028+brush*.015)*value;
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
    vec3 wood=textureGrad(ngTimber,tex,dFdx(uv)*scale,dFdy(uv)*scale).rgb;
    wood*=mix(vec3(1.),vec3(1.13,1.67,2.13),ngCedar);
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
    float border=ngEdge.w<0.?-1.:ngEdge.y-abs(ngEdge.x);
    float weather=smoothstep(.15,.83,wear+.62*(value-.51));
    base=mix(base,base*vec3(1.14,1.18,1.34),.35*weather);
    // Recessed heads in the same plank coordinates as the end grain. The
    // row follows the edge of a resized, rotated board in Course Studio.
    vec2 pin=vec2(border-.156,(v-.51+.082*(seed-.5))*.1953);
    float len=length(pin);
    float fw=clamp(.55*fwidth(uv.x)+.39*fwidth(uv.y),.0002,.0061);
    float inset=1.-smoothstep(.0106-fw,.0124+fw,len);
    float screw=1.-smoothstep(.0071-fw,.0093+fw,len);
    float groove=abs(dot(pin,vec2(cos(seed*5.2),sin(seed*5.2))));
    float slot=(1.-smoothstep(.00057,.0012+fw,groove))*(1.-smoothstep(.005,.0072,len));
    float steel=.56+.25*pin.y/.009-.31*pin.x/.009;
    base*=1.-.81*inset;
    base=mix(base,vec3(.67,.491,.23)*max(.126,steel)*(1.-slot*.86),screw);
    heightMM+=-1.6*inset+.88*screw-slot*.51;
    gloss=mix(gloss,.34,screw);
    shimmer+=screw*.18;
  } else if (mat<2.5) {
    // Dressed pavers measured in metres with alternating stagger and a
    // rolled edge. Gradients are taken before wrapping into a new slab.
    vec2 uv=vec2(dot(p,ngTerrain.yz),dot(p,vec2(-ngTerrain.z,ngTerrain.y)));
    vec2 slab=vec2(.947,.484);
    vec2 grid=uv/slab + vec2(.5,.293);
    grid.x+=mod(floor(grid.y),2.)*.5;
    float shade=grain(floor(grid));
    vec2 seam=(.5-abs(fract(grid)-.5))*slab;
    vec2 dx=dFdx(uv),dy=dFdy(uv);
    vec2 aa=clamp(.46*(abs(dx)+abs(dy)),.00016,.067);
    float worn=texture2D(ngWave,uv*1.31).x;
    float chip=smoothstep(.52,.96,worn);
    vec2 join=1.-smoothstep(vec2(.0016)-aa,.0032+chip*.005+aa,seam);
    join*=min(vec2(1.),vec2(.0046)/aa);
    float groove=max(join.x,join.y);
    float bevel=1.-smoothstep(.0022,.0089+chip*.004,min(seam.x,seam.y));
    vec3 cliff=textureGrad(ngCliff,uv*.391+shade*vec2(.88,.61),dx*.391,dy*.391).rgb;
    float value=intensity(cliff);
    float graininess=intensity(texture2D(ngCliff,uv*2.081).rgb);
    base*=max(.13,.934+(value-.53)*.913+(shade-.5)*.216+(graininess-.492)*.646);
    base*=mix(vec3(1.),cliff/max(.05,value),.273);
    base*=1.-.78*groove+.077*bevel;
    heightMM=1.94*value+.64*graininess-1.74*bevel-2.6*groove;
    gloss=.584+.143*graininess+.107*bevel;
    shimmer=.048*(1.-groove);
  } else if (mat>4.5) {
    vec2 flow=ngClock*vec2(.052,-.043)+ngGust*.014;
    vec4 ripple=texture2D(ngWave,p*.68+flow);
    vec4 current=texture2D(ngWave,p*.36+ngClock*vec2(-.031,.022));
    float v=ripple.g+ripple.a-1.;
    float shore=edgeDistance(p);
    if(shore<0.) discard;
    float depth=smoothstep(.0,.31,shore);
    float edge=1.-smoothstep(.006,.086,shore+.036*(current.x-.5));
    float caustic=pow(abs(current.y*current.z+ripple.b*ripple.r),3.);
    vec3 deep=mix(vec3(.005,.047,.085),vec3(.01,.296,.341),.46+v);
    base=mix(vec3(.046,.239,.226),deep,depth);
    float cycle=ngClock*.814;
    float fold=abs(sin(p.x*23.+v*4.+cycle)+sin(p.y*18.-cycle+1.6*current.r)+sin(dot(p,vec2(17.,8.))-cycle*1.1));
    float lobe=exp(-6.43*fold)*(1.-smoothstep(.007,.062,length(fwidth(p))));
    base+=vec3(.118,.202,.167)*(caustic+lobe*.36);
    base+=vec3(.235,.407,.446)*edge*smoothstep(.252,.727,current.g+ripple.z-.5);
    base*=.523+.477*smoothstep(0.,.024,shore);
    gloss=.217;
    heightMM=(v+current.y-.5)*8.;
    shimmer=.186;
    if(ngRainRings>0. && footprint<.026) {
      drops=rainOnWater(p,ngClock,footprint)*receivesWeather(ngPos)*smoothstep(.002,.037,shore);
      heightMM+=drops.z*1.31;
      shimmer+=max(0.,drops.z)*.18;
    }
    vec2 delta=p-ngPondEntry.xy;
    float t=ngPondEntry.z;
    // Signed distance to the impacted patch, including draped ponds on
    // ramps. Paint never escapes onto the green or onto a stacked bridge.
    if(t>=0.&&abs(ngPos.y-ngPondHeight.x-dot(delta,ngPondHeight.yz))<.06){
      float lag=.048+(.71+.52*ngPondEntry.w)*t-length(delta)+.029*v;
      float env=smoothstep(-.046,.01,lag)*(1.-smoothstep(.032,.38+.17*t,lag))
        *(1.-smoothstep(.14,1.28,t))*(.62+ngPondEntry.w);
      float crest=sin(lag*48./(1.+.45*t));
      heightMM+=env*crest*15.;
      base+=env*pow(max(0.,crest),4.)*vec3(.39,.64,.65)*(.57+ripple.r);
    }
  } else {
    vec4 grit=texture2D(ngWave,p*.69);
    float mineral=intensity(texture2D(ngCliff,p*2.17).rgb)-.526;
    float value=grit.x+grit.a-1.;
    float closeUp=1.-smoothstep(.0012,.006,length(fwidth(p)));
    float fine=(grain(floor(p*320.))-.5)*closeUp;
    float outline=edgeDistance(p);
    if(outline<0.) discard;
    float shore=outline+(.011*mineral+.019*value+.012*fine);
    vec2 local=mat2(ngTerrain.y,-ngTerrain.z,ngTerrain.z,ngTerrain.y)*p;
    float rake=(local.y+.036*sin(local.x*3.14)+.008*value)*133.;
    float tine=.5+.5*cos(rake);
    float rakeMask=(1.-smoothstep(.79,4.,fwidth(rake)))*smoothstep(.035,.128,shore);
    float lip=1.-smoothstep(.009,.058,shore);
    float ridge=1.-smoothstep(.007,.036,abs(shore-.062));
    vec3 ochre=mix(vec3(.61,.44,.297),vec3(.96,.949,.986),smoothstep(.002,.059,shore));
    base*=ochre*max(.31,.967+value*.411+fine*.531+mineral*1.16+.173*ridge-.153*tine*rakeMask);
    heightMM=value*3.51+fine*.81+mineral*2.94+lip*9.67-ridge*3.25-tine*2.47*rakeMask;
    gloss=.894;
    shimmer=.012+.168*smoothstep(.35,.5,fine);
  }
  // Spill on the green follows the launch, two side shells and the
  // final higher one. Their positions remain fixed as the camera orbits.
  if(ngSalute.x>=0. && abs(ngPos.y-ngCup.y)<.47 && r<3.6){
    float sec=ngSalute.x;
    vec2 origin=(p-ngCup.xz)/ngSalute.w;
    vec2 l=origin+.83*ngSalute.yz, h=origin-.84*ngSalute.yz;
    float flash=exp(-sec*4.9)*exp(-r*r*5.7);
    float left=max(0.,sec-.54), right=max(0.,sec-.805), top=max(0.,sec-1.095);
    vec3 incoming=ngColours[0]*.561*step(.54,sec)*exp(-left*5.-dot(l,l)*1.69);
    incoming+=ngColours[1]*.615*step(.805,sec)*exp(-right*4.9-dot(h,h)*1.42);
    incoming+=ngColours[2]*.538*step(1.095,sec)*exp(-top*3.1-dot(origin,origin)*.57);
    incoming+=vec3(1.,.64,.18)*flash;
    base+=incoming*(.52+.64*base);
  }
  // Grooved brass with a direction mark set flush into the lane. The
  // material follows a slope or bank, including a narrow custom tee.
  vec3 fromTee=ngPos-ngTee;
  vec2 badge=vec2(abs(dot(fromTee.xz,ngTeeBasis.xy))-ngTeeBasis.z,
                  dot(fromTee.xz,vec2(ngTeeBasis.y,-ngTeeBasis.x)));
  float band=length(badge);
  float aaBadge=min(.007,.57*fwidth(band));
  if(band<.066 && abs(fromTee.y)<.31 && mat<4.5){
    float bezel=1.-smoothstep(.049-aaBadge,.051+aaBadge,band);
    float bull=1.-smoothstep(.039-aaBadge,.039+aaBadge,band);
    float groove=1.-smoothstep(.0012,.0027+aaBadge,abs(band-.044));
    float v=abs(badge.x)*.71+badge.y;
    float arrow=(1.-smoothstep(.005,.007+aaBadge,abs(v-.009)))*(1.-smoothstep(.016,.022+aaBadge,abs(badge.x)));
    float gleam=clamp(.65+badge.y*8.-sign(dot(fromTee.xz,ngTeeBasis.xy))*badge.x*6.,.24,1.);
    vec3 gold=vec3(.97,.599,.224)*gleam;
    vec3 enamel=mix(vec3(.016,.087,.107),vec3(.99,.87,.61),arrow);
    base*=.43+.57*smoothstep(.046,.060,band);
    base=mix(base,mix(gold*.96,enamel,bull)*(1.-groove*.85),bezel);
    heightMM=mix(heightMM,1.53-bull*.71-.55*groove+.23*arrow,bezel);
    gloss=mix(gloss,.32+.14*bull+.21*groove,bezel);
    shimmer=mix(shimmer,.22-.179*bull,bezel);
  }
  ${edges}
  float rainFilm=ngWet>.0?ngWet*receivesWeather(ngPos):0.;
  if(rainFilm>.0 && mat<4.5){
    float absorbent=mat<.5||mat>2.5?.18:1.;
    float wet=rainFilm*absorbent;
    float glint=texture2D(ngWave,p*.341).y;
    base*=1.-.236*wet;
    shimmer+=wet*(.266+glint*.184);
    gloss=mix(gloss,.212+.13*glint,wet);
    heightMM*=1.-.374*wet;
    #ifdef NG_POLISH
      // Millimetre-scale spreading raindrop rings on hard surfaces only.
      // A stable cell, clock and wind sample also reproduce them in replay.
      if(ngRainRings>0.&&absorbent>.5&&d<8.){
        vec2 cell=p*4.29;
        vec2 tile=floor(cell);
        float seed=grain(tile+17.);
        float age=fract(ngClock*(.82+.6*seed)+seed*31.743);
        vec2 drop=vec2(seed,grain(tile.yx+32.))*.39+.305;
        vec2 delta=fract(cell)-drop-clamp(ngGust,-8.,8.)*age*.003;
        float reach=length(delta);
        float scale=1.-smoothstep(.42,.91,age);
        float band=(reach-.345*age)*22.;
        float ring=cos(band*2.7)*exp(-abs(band)*.74)*scale;
        float weight=rainFilm*(1.-smoothstep(.004,.012,length(fwidth(p))));
        heightMM+=ring*weight*1.35;
        shimmer+=abs(ring)*weight*.21;
      }
    #endif
  }
  if(mouth)base*=.63+.37*smoothstep(.15,.256,r);
  diffuseColor.rgb=max(vec3(.0005),base*max(.34,1.-mask.r*.91));
`

/** Both the deck pigment and the nearby pile leave a clean brass inlay. */
export function teeSpan(c: Course) {
  const tee = c.hole.parts.find((p) => p.kind === 'tee')
  let span = 0.53
  if (tee)
    while (
      span > 0.21 &&
      [-1, 1].some((sign) => {
        const at = offset(tee, tee.yaw, 0, sign * (span + 0.096))
        return !floorAt(c, at.x, at.z, tee.y + 0.31)
      })
    )
      span -= 0.05
  return span
}

/** Mesh, opening, material and local orientation all come from the collision faces. */
export function ground(
  c: Course,
  detail: Detail,
  maps: Materials,
  plan: ReturnType<typeof contact>,
  surrounding?: Course,
  panels = exposedDeck(c),
) {
  const pos: number[] = [],
    colors: number[] = [],
    types: number[] = [],
    edges: number[] = []
  const neon = terraces(c)
  const strips: number[] = []
  const boundaries: number[] = []
  const indices: number[] = []
  const vertices = new Map<Part, Map<Point, number>>()
  const push = (p: Point, color: T.Color, mat: Surface | 'water', owner: Part, lift = 0) => {
    let shared = vertices.get(owner)
    if (!shared) {
      shared = new Map()
      vertices.set(owner, shared)
    }
    const existing = shared.get(p)
    if (existing !== undefined) {
      indices.push(existing)
      return
    }
    const index = pos.length / 3
    indices.push(index)
    shared.set(p, index)
    const yaw = owner.yaw
    const width =
      mat === 'wood' && !isArc(owner) && owner.kind !== 'green' && owner.kind !== 'contour'
        ? (owner.width ?? 0)
        : 0
    const lateral = (p.x - owner.x) * Math.cos(yaw * DEG) + (p.z - owner.z) * Math.sin(yaw * DEG)
    if (lift && owner.outline)
      edges.push(boundaries.length / (MAX_KNOTS * 4) - 1, owner.drape ? 1 : 0, 0, -owner.outline.length)
    else if (lift) {
      const along = (p.x - owner.x) * Math.sin(yaw * DEG) - (p.z - owner.z) * Math.cos(yaw * DEG)
      edges.push(lateral, owner.width! * 0.5, along, owner.length! * 0.5)
    } else edges.push(lateral, width * 0.5, 0, 0)
    const rims = neon.get(owner)
    strips.push(
      rims?.includes(-1) ? owner.width! * 0.5 + lateral : 40,
      rims?.includes(1) ? owner.width! * 0.5 - lateral : 40,
    )
    pos.push(p.x, p.y + lift, p.z)
    colors.push(color.r, color.g, color.b)
    types.push(channel[mat], Math.cos(yaw * DEG), Math.sin(yaw * DEG))
  }
  for (const { face: f, a, b, c: d } of panels) {
    const mat = f.roof ? 'stone' : f.surface
    const color = tint(groundColour(c, f))
    for (const p of [a, b, d]) push(p, color, mat, f.owner)
  }
  for (const raw of c.hole.parts)
    if (isPatch(raw)) {
      const patch = normalize(raw)
      const corners = patchCorners(patch)
      if (patch.outline) {
        for (let i = 0; i < MAX_KNOTS; i++) {
          const a = corners[i % corners.length],
            b = corners[(i + 1) % corners.length]
          boundaries.push(a.x, a.z, b.x, b.z)
        }
      }
      const material = finishOf(patch)!
      const shade = tint(colour(c, material, patch))
      // When a single painted patch is being dragged, the supporting
      // triangles still belong to the rest of the draft.
      const surface = c.coatings.has(patch.id) || !surrounding ? c : surrounding
      const host =
        c.coatings.get(patch.id) ??
        (patch.drape && surrounding ? paintSupport(surrounding, patch) : undefined)
      if (host) {
        const clip = patchWindow(corners)
        for (const f of surface.faces) {
          if (f.roof || f.owner.id !== host.id) continue
          const poly = clip(f.a, f.b, f.c)
          if (!poly) continue
          for (let i = 1; i + 1 < poly.length; i++)
            for (const q of [poly[0], poly[i], poly[i + 1]]) push(q, shade, material, patch, 0.003)
        }
      } else if (!patch.drape) {
        for (const i of patch.outline ? triangulate(corners).flat() : [0, 1, 2, 2, 3, 0])
          push(corners[i], shade, material, patch, 0.003)
      }
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setAttribute('edge', new T.Float32BufferAttribute(edges, 4))
  geo.setAttribute('strip', new T.Float32BufferAttribute(strips, 2))
  geo.setAttribute('terrain', new T.Float32BufferAttribute(types, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide })
  const cup = c.hole.parts.find((p) => p.kind === 'cup')
  const tee = c.hole.parts.find((p) => p.kind === 'tee')
  const span = teeSpan(c)
  const boundary = boundaries.length
    ? new T.DataTexture(
        new Float32Array(boundaries),
        MAX_KNOTS,
        boundaries.length / (MAX_KNOTS * 4),
        T.RGBAFormat,
        T.FloatType,
      )
    : null
  if (boundary) {
    boundary.needsUpdate = true
    mat.addEventListener('dispose', () => boundary.dispose())
  }
  const localLights = !!plan.ngBeamAtlas
  mat.customProgramCacheKey = () =>
    'ng-ground-' + detail + (boundary ? '-custom' : '') + (localLights ? '-lit' : '')
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, maps.uniforms, plan, {
      ngBoundary: { value: boundary },
      ngTee: { value: tee ? v3(tee) : new T.Vector3(300, 0, 0) },
      ngTeeBasis: { value: new T.Vector3(Math.cos(c.tee.yaw * DEG), Math.sin(c.tee.yaw * DEG), span) },
      ngCup: { value: cup ? v3(cup) : new T.Vector3(300, 0, 0) },
      ngLeftLED: { value: tint(stripColour(c.hole.conditions.place, -1)) },
      ngRightLED: { value: tint(stripColour(c.hole.conditions.place, 1)) },
    })
    shader.vertexShader =
      'attribute vec3 terrain;attribute vec4 edge;attribute vec2 strip;' +
      varying +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n ngPos=position;ngTerrain=terrain;ngEdge=edge;ngStrip=strip;\n',
      )
    shader.fragmentShader =
      (boundary ? '#define NG_BOUNDARY\n' : '') +
      (detail === 'low' ? '' : '#define NG_PILE\n#define NG_POLISH\n') +
      varying +
      declarations +
      (localLights ? lamps : '') +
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
          '#include <lights_fragment_end>',
          `
        #include <lights_fragment_end>
        vec2 ballLight=ngBallLight(ngPos);
        reflectedLight.directDiffuse*=ballLight.y;
        reflectedLight.directSpecular*=ballLight.y;
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        vec3 viewDir=normalize(vViewPosition);
        vec3 N=inverseTransformDirection(normal,viewMatrix);
        vec3 ray=reflect(-inverseTransformDirection(viewDir,viewMatrix),N);
        float glancing=pow(1.-clamp(dot(viewDir,normal),0.,1.),4.);
        float halo=pow(max(0.,dot(ngSun,ray)),14.)*(1.-.84*ngWet);
        float sheen=shimmer*(.08+glancing)*(1.-mask.r*.71);
        vec3 sky=mix(vec3(.22,.32,.49),vec3(.79,.84,.93),ngDay);
        outgoingLight+=sheen*(sky+vec3(1.,.51,.18)*halo*4.3);
        outgoingLight+=(diffuseColor.rgb+.052)*ngLantern*vec3(2.25,1.04,.27)*mask.g*${detail === 'high' && localLights ? '.21' : '1.'};
        ${localLights ? 'outgoingLight+=ngPractical(ngPos,N,diffuseColor.rgb);' : ''}
        float led=min(ngStrip.x,ngStrip.y);
        float spill=ngLights*(.09+.91*(1.-ngDay))*max(0.,1.0-exp(-led*32.));
        float dropoff=.711*exp(-led*7.9)+.289*exp(-led*2.53);
        vec3 stripLight=ngStrip.x<ngStrip.y?ngLeftLED:ngRightLED;
        outgoingLight+=stripLight*spill*dropoff*(.067+1.23*diffuseColor.g);
        ${polish}
        // A sky-facing rim stays visible under neon and on Low, where
        // the additional sampled reflections are disabled.
        if(mat>4.5 && ngRainRings>0.) {
          float facing=dot(drops.xy,vec2(.31,-.42));
          float crest=(drops.z+facing)*(.81+.39*ngDay)+1.4*drops.w;
          outgoingLight+=vec3(.086,.203,.286)*max(0.,crest);
          outgoingLight*=1.+.67*min(0.,crest);
        }
        outgoingLight*=ballLight.x;
        #include <opaque_fragment>
      `,
        )
  }
  const mesh = new T.Mesh(geo, mat)
  mesh.receiveShadow = true
  return mesh
}
