import { glazing } from './glazing'
import { joinery, lacquer, rail, woodMap } from './timber'
import { gneiss, headwall, mesa, mountains, strata } from './mountains'
import { riverInput, riverMotion, riverVaryings, whiteWater } from './whitewater'
import * as T from 'three'
import { WATER } from '../../course/geometry'
import { caps, precipitation } from './settling'
import { panorama } from './panorama'
import { lamps } from './practicals'
import { reedMaterial } from '../reeds'
import { flowerMaterial } from '../objects/blooms'
import { leafMaterial } from '../foliage'
import type { Detail } from '../types'
import type { Materials } from './library'

/** Geometry stays independent of render quality and asset loading. A batch
 * declares its finish, and World binds the maps for that location once. */
export type Finish =
  | 'paint'
  | 'teak'
  | 'pile'
  | 'rail'
  | 'brass'
  | 'rubber'
  | 'granite'
  | 'tile'
  | 'rock'
  | 'sandstone'
  | 'skerry'
  | 'karst'
  | 'basalt'
  | 'sand'
  | 'volcanic'
  | 'moss'
  | 'garden'
  | 'leaves'
  | 'blade'
  | 'bark'
  | 'reed'
  | 'bamboo'
  | 'paper'
  | 'hedge'
  | 'grove'
  | 'glass'
  | 'pilothouse'
  | 'pane'
  | 'siding'
  | 'masonry'
  | 'ashlar'
  | 'chamber'
  | 'limestone'
  | 'grass'
  | 'cloth'
  | 'alloy'
  | 'city'
  | 'schist'
  | 'mesa'
  | 'headwall'
  | 'gneiss'
  | 'massif'
  | 'alpine'
  | 'moor'
  | 'cascade'
  | 'ice'
  | 'snow'
  | 'quartz'
  | 'filament'
  | 'flowstone'
  | 'firestone'
  | 'cinders'
const vary = 'varying vec3 ngWorld,vNgNormal,vNgLocal;\n'
const declarations = `
${panorama}
uniform sampler2D ngFacade,ngSchist,ngTeak,ngCliff,ngLeaves,ngGrass,ngWave;
uniform float ngDay, ngClock, ngLights,ngWet,ngMoisture;
uniform vec3 ngSun, ngDisc;
uniform vec2 ngGust;
float grayOf(vec3 c){return dot(c,vec3(.265,.641,.094));}
float randomOf(vec2 p){return fract(sin(dot(mod(p,1000.),vec2(18.27,119.7)))*418.15);}
vec3 naturalRock(vec3 p,vec3 w){
  vec3 r=texture2D(ngCliff,p.zy).rgb*w.x;
  r+=texture2D(ngCliff,p.xy).rgb*w.z;
  return r+texture2D(ngCliff,p.xz).rgb*w.y;
}
`
const finishes: Record<Finish, string> = {
  rock: `
    vec3 surface=naturalRock(p*.195,w);
    float rock=grayOf(surface);
    vec3 weather=texture2D(ngWave,uv*.028).rgb;
    float patches=weather.x-.5;
    float wear=max(.06,1.+2.06*(rock-.553)+.32*patches);
    float tide=1.-smoothstep(-.96,-.54,p.y+.13*patches);
    float wash=smoothstep(.39,.73,weather.b+.48*(.54-rock))*ngMoisture;
    diffuseColor.rgb*=wear*mix(vec3(1.),surface/max(.065,rock),.31)*(1.-.52*tide-.19*wash);
    diffuseColor.rgb*=.91+.22*dn.y;
    relief=mix(.014,.081,smoothstep(3.,16.,length(vViewPosition)))*rock;
    sheen=.019+.19*tide+.13*wash;
  `,
  skerry: `
    // Fine-grained feldspar, ribbons of quartz and a darker splash zone.
    float split=grayOf(naturalRock(p*vec3(.69,.88,.48),w));
    vec3 grain=texture2D(ngCliff,uv*vec2(2.4,1.9)).rgb;
    float grit=grayOf(grain);
    vec3 spread=texture2D(ngWave,p.xz*vec2(.085,.167)).rgb;
    float cut=p.x*.49+p.z*.61+p.y*.23+(spread.g-.5)*.381+(split-.54)*.35;
    float seam=abs(fract(cut*.67)-.5);
    float quartz=(1.-smoothstep(.0,.034+fwidth(cut)*.23,seam))*(.21+.53*grit);
    float tide=1.-smoothstep(-.951,-.552,p.y+.13*(spread.x-.5)+.086*grit);
    float weather=max(.14,.981+1.31*(split-.54)+1.62*(grit-.571)+.399*(spread.g-.51));
    vec3 surface=diffuseColor.rgb*weather+vec3(.34,.32,.32)*quartz;
    float lichen=smoothstep(.606,.84,spread.r*.65+split*.19+grit*.16)*max(.0,dn.y);
    diffuseColor.rgb=mix(surface,vec3(.31,.38,.158),lichen*.74)*(1.-.651*tide);
    relief=.017*split+.0035*(grit+quartz);
    sheen=.041+.278*tide+.034*dn.y;
  `,
  sandstone: `
    vec3 grain=naturalRock(p*vec3(.183,.216,.183),w);
    vec3 fabric=naturalRock(p*vec3(.77,.54,.77),w);
    float base=grayOf(grain),grit=grayOf(fabric);
    vec3 mineral=texture2D(ngWave,uv*vec2(.115,.073)).rgb;
    float bed=p.y+.21*mineral.g+.048*sin(.83*p.x+1.123*p.z)+.317*base;
    float seam=sin(14.03*bed)+.437*sin(38.937*bed+9.32)+.41*sin(66.2*bed);
    float joint=1.-smoothstep(.0,.51,abs(seam+1.131)+fwidth(bed)*2.1);
    float layer=smoothstep(.15,.83,mineral.b+.16*sin(4.3*bed+mineral.r*1.63));
    float ledge=smoothstep(-.01,.798,dn.y+(grit-.5)*.084);
    vec3 stains=mix(vec3(.82,.61,.725),vec3(1.09,1.24,1.18),layer);
    float brightness=clamp(1.096+(base-.57)*2.21+(grit-.534)*.69-.237*joint,.116,1.62);
    float light=clamp(.756+dot(ngSun,dn)*.496+dn.y*.24,.34,1.);
    vec3 shade=mix(vec3(.672,.748,.901),vec3(1.18,1.073,.936),light);
    diffuseColor.rgb*=brightness*mix(stains,vec3(1.1,1.28,1.24),ledge*.59)*shade;
    relief=.114*base+.046*grit-.017*joint;
    sheen=.012;
  `,
  karst: `
    // Limestone weathers down its face. Two independent scales of mineral
    // streaks, warm deposits, wet undercuts and mats of hanging vegetation.
    vec3 noise=texture2D(ngWave,p.xz*.052+p.y*vec2(.018,-.012)).rgb;
    vec3 q=p+(noise-.5)*vec3(.373,.64,.423);
    vec3 joints=faults(q*vec3(.098,.053,.092),w);
    vec3 surface=naturalRock(q*vec3(.093,.102,.089),w);
    vec3 breaks=naturalRock(p*vec3(.335,.271,.367),w);
    float patina=joints.r-.5;
    float seam=grayOf(surface);
    float ridge=grayOf(breaks);
    float wet=1.-smoothstep(-.97,.23,p.y+.26*noise.b);
    float erosion=clamp(.841+(seam-.565)*1.69+(ridge-.518)*1.11+(noise.x-.5)*.798+patina*1.713,.127,1.747);
    float wash=smoothstep(.22,.71,noise.g+.41*(ridge-.5));
    float ledge=smoothstep(-.37,.52,dn.y);
    float flank=clamp(.59+.52*dot(dn,ngSun)+.31*dn.y,.14,1.);
    vec3 buried=mix(vec3(.43,.58,.684),vec3(1.42,1.13,.91),flank);
    vec3 lime=mix(vec3(.741,.973,1.141),vec3(1.145,.904,.69),wash);
    float moss=smoothstep(.002,.021,diffuseColor.g-diffuseColor.r+(ridge-.59)*.034+.020*patina);
    vec3 leaf=texture2D(ngLeaves,(p.xy+p.zy*vec2(.891,.07))*.305).rgb;
    float area=smoothstep(.2,.48,grayOf(leaf));
    float runoff=smoothstep(.532,.764,noise.g+patina*.472+.159*(seam-.57)-.066*ledge);
    vec3 limestone=diffuseColor.rgb*erosion*buried*lime*(.727+.48*ledge-.42*runoff);
    float tide=1.-smoothstep(.0,.32,abs(p.y+.287+(seam-.5)*.51+.179*noise.x));
    limestone*=1.+.414*tide;
    vec3 canopy=leaf*leaf*(.39+flank*.87)*vec3(.68,1.13,.71);
    diffuseColor.rgb=mix(limestone,canopy,moss)*mix(1.,.28,wet);
    relief=.109*seam+.074*ridge+.092*moss*area+.14*patina;
    sheen=.012+.084*wet;
  `,
  basalt: `
    vec3 surface=naturalRock(p*vec3(.417,.52,.535),w);
    float cuts=grayOf(surface);
    vec3 veins=texture2D(ngWave,uv*.097).rgb;
    float grit=grayOf(texture2D(ngCliff,uv*vec2(1.421,1.31)).rgb);
    float seam=fract(p.y*.992+veins.b*.041+cuts*.083+p.z*.019+p.x*.052+veins.x*.162);
    float damp=1.-smoothstep(-.91,.54,p.y+.18*veins.x);
    float crack=(1.-smoothstep(.004,.028,abs(seam-.5)))*(.36+.51*veins.b);
    float dark=max(.083,.73+2.16*(cuts-.455)+1.2*(grit-.52)+.422*veins.x-.625*crack);
    vec3 stone=diffuseColor.rgb*dark*vec3(.91,.97,1.);
    float salt=smoothstep(.639,.936,cuts*.62+grit*.38)*(.63+abs(dn.y));
    stone+=vec3(.161,.221,.226)*salt;
    // Yellow-green lichen breaks across adjacent stones where damp air
    // reaches the sunlit ledges. Patches stop above the high-tide stain.
    vec3 trend=texture2D(ngWave,p.xz*.043+p.y*.021).rgb;
    float shelf=smoothstep(-.15,.773,dn.y);
    float lichen=smoothstep(.61,.681,trend.x*.51+veins.x*.28+cuts*.21+.21*(grit-.51)+shelf*.071);
    vec3 green=mix(vec3(.051,.077,.034), vec3(.38,.356,.129), smoothstep(.49,.81,veins.g+grit*.34));
    diffuseColor.rgb=mix(stone,green*(.416+1.23*(grit-.339)),lichen*(.467+.37*shelf)*(1.-damp));
    diffuseColor.rgb*=1.-damp*.568;
    relief=mix(.021,.071,smoothstep(3.,16.,length(vViewPosition)))*cuts+.007*(veins.r-crack+grit)+lichen*.003;
    sheen=.069+.209*damp+.06*shelf;
  `,
  moor: `
    // Glacial valleys. Ground colour follows exposure and the local pitch
    // of the scree. Salt darkens only the stone at the actual waterline.
    vec3 surface=naturalRock(p*vec3(.195,.232,.193),w);
    vec3 wash=texture2D(ngWave,uv*.099).rgb;
    float rock=grayOf(surface);
    vec3 scree=naturalRock(p*vec3(.76,.802,.529),w);
    float grit=grayOf(scree);
    float strip=grayOf(texture2D(ngWave,p.xz*.024+vec2(.045,.037)*p.y).rgb);
    float ridge=smoothstep(7.5,19.1,p.y+5.*(rock-.53)+2.4*(wash.x-.5));
    float stone=smoothstep(.247,.865,.98-abs(dn.y)+1.15*(rock-.553)+.715*(strip-.5));
    float heather=smoothstep(.569,.727,strip+.68*(grit-.5)+.28*(wash.b-.5));
    float shore=1.-smoothstep(-.85,-.349,p.y+.432*(rock-.51));
    vec3 grass=mix(vec3(.64,.817,.277),vec3(.811,.427,.512),heather*.823);
    vec3 bed=mix(grass,vec3(.64,.585,.58),stone);
    float variegation=max(.101,.924+2.053*(rock-.53)+1.91*(grit-.52)+1.242*(strip-.5));
    vec3 cliff=diffuseColor.rgb*bed*variegation;
    // The only high slopes still using this pass are the low-latitude
    // wooded coastal ranges. Glacial snow belongs to the massif pass.
    vec3 canopy=texture2D(ngLeaves,(p.xz+vec2(.79,.31)*p.y)*.112).rgb;
    vec3 jungle=vec3(.068,.097,.054)*(.56+canopy.g+strip*.51)*(.33+1.12*variegation);
    diffuseColor.rgb=mix(cliff*(1.-.531*shore),jungle,ridge*(1.-.62*stone)*.76);
    relief=.117*rock+.02*grit+.071*stone;
    sheen=.012+.084*shore;
  `,
  headwall,
  mesa,
  gneiss,
  massif: mountains,
  alpine: `
    // Folded granite and wind-packed snow. The snow line is on the
    // mountain mesh, then slope and small ledges break up its edge.
    vec3 n=normalize(vNgNormal);
    vec3 face=naturalRock(p*vec3(.73,.41,.69),w);
    float rock=grayOf(face);
    float gully=texture2D(ngWave,p.xz*.011+vec2(.079,.047)*p.y).g;
    float ledge=max(0.,n.y)+.58*(rock-.49)+.45*(gully-.51);
    float height=smoothstep(-.83,-.24,p.y+.13*(gully-.5));
    float snow=height*smoothstep(.25,.68,ledge);
    vec3 crag=diffuseColor.rgb*vec3(.51,.56,.63)*max(.23,.72+2.964*(rock-.53)+.611*(gully-.47));
    vec3 cap=vec3(.91,.957,1.)*min(1.11,.86+.53*(rock-.56));
    diffuseColor.rgb=mix(crag,cap,snow);
    relief=(.061-.035*snow)*rock+.021*gully;
    sheen=.022+.063*snow;
  `,
  snow: `
    // Wind-packed snow curls over the ridge and eaves. Blue light scatters
    // into the overhang while upward surfaces collect fresh powder.
    vec2 patchUv=uv*vec2(.397,.562)+p.y*.083;
    vec3 crust=texture2D(ngWave,patchUv).rgb;
    float powder=grayOf(texture2D(ngCliff,uv*1.83).rgb);
    float ridge=texture2D(ngWave,uv*vec2(.699,1.98)+crust.gb*.046).g;
    float cover=smoothstep(.13,.74,dn.y+.32*(ridge-.47));
    diffuseColor.rgb*=mix(vec3(.481,.61,.794),vec3(.994,1.,1.),cover);
    diffuseColor.rgb*=.934+.266*(powder-.5)+.252*(ridge-.5)+.41*(crust.g-.45);
    relief=.006*powder+.008*ridge+.012*crust.r;
    sheen=.047+.033*crust.r;
  `,
  schist: `
    vec3 surface=texture2D(ngSchist,uv*.472).rgb;
    float lum=grayOf(surface);
    diffuseColor.rgb*=max(vec3(.12),pow(surface,vec3(1.63))*3.61);
    relief=.038*lum;
    sheen=.019;
  `,
  limestone: `
    // Carved, porous beds with darker mineral seams. Courses are real
    // geometry here, so no extra brick pattern across obelisks or statuary.
    vec3 surface=naturalRock(p*vec3(.71,1.057,.71),w);
    vec3 wash=texture2D(ngWave,uv*.23).rgb;
    float grain=grayOf(surface);
    float flake=grayOf(naturalRock(p*vec3(3.92,6.53,3.92),w));
    float layer=p.y*5.5+wash.g*1.6+grain*.22;
    float seam=(1.-smoothstep(.0,.052+fwidth(layer),abs(fract(layer+.5)-.5)))
      *(1.-smoothstep(.04,.44,fwidth(layer)))*(.3+.7*wash.b);
    float patina=clamp(.24+1.3*(wash.g-.46)+1.4*(.54-grain),0.,1.);
    float salt=smoothstep(.64,.86,flake+.4*(wash.r-.5));
    float pits=1.-smoothstep(.25,.39,flake);
    vec3 stone=diffuseColor.rgb*mix(vec3(1.13,1.08,1.02),vec3(.73,.65,.56),patina);
    stone*=max(.25,1.06+.81*(grain-.52)+.58*(flake-.5)-.21*seam-.27*pits);
    diffuseColor.rgb=stone+vec3(.094,.071,.047)*salt;
    relief=.017*grain+.0031*flake-.0037*pits-.0041*seam;
    sheen=.012+.024*salt;
  `,
  ashlar: `
    // Irregular lengths of dressed fieldstone, with continuous courses
    // around drum towers. The slab width closes at the rear seam.
    vec3 surface=naturalRock(p*vec3(.813,.912,.814),w);
    vec3 wash=texture2D(ngWave,uv*.328).rgb;
    float rock=grayOf(surface);
    vec2 wobble=(wash.gb-.5)*.069+(rock-.555)*vec2(.183,.092);
    float row=uv.y*6.38+wobble.y;
    float stepKey=randomOf(vec2(floor(row),14.7));
    float size=2.57+stepKey*1.528;
    float lengthways=uv.x*size;
    #ifdef NG_INSTANCE
      if(vNgFacet.z<0. && w.y<.51){
        float arc=.5+atan(vNgFacet.x,vNgFacet.y)/6.283185;
        float slices=max(4.,floor(size*3.14159*(-vNgFacet.z)+.5));
        lengthways=arc*slices;
      }
    #endif
    vec2 face=vec2(lengthways+stepKey*3.74+wobble.x,row);
    vec2 cell=abs(fract(face)-.5);
    float grit=grayOf(texture2D(ngCliff,uv*vec2(2.42,2.01)).rgb);
    float dress=randomOf(floor(face));
    float crease=max(smoothstep(.441,.493,cell.x),smoothstep(.404,.491,cell.y));
    float joint=mix(crease,.147,smoothstep(.13,.74,fwidth(uv.y*6.38)));
    float dark=max(.17,.715+.37*dress+1.62*(rock-.527)+1.2*(grit-.553)+.32*(wash.g-.5));
    vec3 stone=diffuseColor.rgb*dark*mix(vec3(.82,.931,1.08),vec3(1.145,.984,.797),dress);
    float weather=.37*wash.g+.524*rock+.17*grit+.124*max(0.,dn.y);
    float lichen=smoothstep(.648,.881,weather+.06*joint);
    float damp=(1.-smoothstep(-.23,.57,p.y+.844*(rock-.57)));
    diffuseColor.rgb=mix(stone,vec3(.083,.108,.031)*(.18+1.93*wash.b),lichen*.76)*(1.-.485*joint-.32*damp);
    relief=.014*rock+.0049*grit-.0087*joint+.0027*dress;
    sheen=.019+.08*damp;
  `,
  chamber: `
    // Recesses with warm windows, masked by actual transoms and stonework.
    float room=randomOf(floor(p.xz*1.79));
    float light=(1.-smoothstep(.11,.77,ngDay))*ngLights*smoothstep(.099,.38,room);
    float flutter=.956+.099*sin(ngClock*7.3+room*4.)+.086*cos(ngClock*2.7+room*8.);
    totalEmissiveRadiance+=vec3(2.73,.946,.184)*light*flutter*(.46+.941*room);
    sheen=.13;
  `,
  masonry: `
    vec2 grid=uv*vec2(1.95,4.38);
    grid.x+=floor(grid.y)*.482;
    vec2 gap=abs(fract(grid)-.5);
    float stone=smoothstep(.448,.493,max(gap.x,gap.y));
    vec3 grey=texture2D(ngCliff,uv*.52).rgb;
    float grain=grayOf(grey);
    float hue=randomOf(floor(grid));
    vec3 block=diffuseColor.rgb*max(.18,.83+hue*.3+1.31*(grain-.54));
    diffuseColor.rgb=mix(block,block*.36,stone);
    relief=.011*grain-.013*stone;
    sheen=.008;
  `,
  garden: `
    // Keep the moss boundary continuous over a curved boulder. Pools of
    // water show between the clumps and glisten on the exposed granite.
    float slab=grayOf(naturalRock(p*.716,w));
    vec2 bank=p.xz+vec2(.51,-.85)*p.y;
    float speck=grayOf(texture2D(ngCliff,bank*2.7).rgb);
    vec3 grain=texture2D(ngWave,bank*.127).rgb;
    vec3 streaks=texture2D(ngWave,(p.xz+vec2(.17,.24)*p.y)*.71).rgb;
    float turf=texture2D(ngGrass,bank*1.56).g;
    float shore=1.-smoothstep(-.85,-.37,p.y+.24*(grain.r-.5)+.22*(slab-.54));
    float runoff=grain.g+.62*(streaks.b-.5)+.43*(.56-slab);
    float moisture=max(shore,ngMoisture*(.34+.66*smoothstep(.29,.64,runoff)));
    float growth=.91*(grain.r-.5)+.51*(streaks.g-.5)+.72*(slab-.54)+.73*(turf-.46);
    float cover=smoothstep(.54,.71,.76*dn.y+growth+.07*moisture)*(1.-shore);
    float tips=clamp(.41+3.26*(turf-.48)+1.08*(grain.b-.5)+.66*(streaks.g-.5),.0,1.);
    vec3 velvet=mix(vec3(.017,.044,.008),vec3(.24,.349,.036),tips);
    float scale=clamp(.99+(speck-.549)*2.19+(slab-.52)*2.46+.76*(grain.g-.51),.18,1.91);
    vec3 granite=diffuseColor.rgb*scale*(1.-.51*moisture)*vec3(.91,.97,1.12);
    diffuseColor.rgb=mix(granite,velvet*(.51+.71*scale),cover)*(.87+.16*dn.y);
    relief=.0031*speck+.017*slab+.003*streaks.g+cover*(.007+.012*turf);
    sheen=.024+.79*moisture*(1.-.98*cover);
  `,
  moss: `
    vec3 surface=naturalRock(p*.59,w);
    float stone=grayOf(surface);
    vec3 lichen=texture2D(ngWave,p.xz*.22).rgb;
    float grit=texture2D(ngGrass,p.xz*.99).g;
    float rough=smoothstep(.22,.85,dn.y+.44*(lichen.r-.54)+.45*(grit-.5));
    float wet=1.-smoothstep(-.98,-.53,p.y+.13*(lichen.g-.45));
    float moss=rough*(1.-wet*.92);
    vec3 rock=vec3(.179,.126,.092)*max(.23,.82+2.25*(stone-.53)+.97*(lichen.b-.5));
    vec3 turf=diffuseColor.rgb*max(.14,.81+2.27*(grit-.46)+1.2*(lichen.g-.5));
    diffuseColor.rgb=mix(rock,turf,moss)*(1.-wet*.7);
    sheen=.016+.096*wet;
    relief=mix(.035*stone,.053+.010*grit,moss);
  `,
  volcanic: `
    vec3 tide=texture2D(ngWave,p.xz*.19).rgb;
    float grit=grayOf(texture2D(ngCliff,p.xz*1.65).rgb);
    float wet=1.-smoothstep(-.944,-.593,p.y+.181*(tide.r-.5)+.1*(grit-.5));
    float dune=.5+.5*cos(p.z*39.+p.x*8.+(tide.g-.5)*8.+sin(7.*p.x));
    float vein=smoothstep(.57,.74,tide.b+grit*.221);
    float grains=randomOf(floor(p.xz*196.));
    float salt=smoothstep(.87,.99,grains)*.05;
    vec3 ash=diffuseColor.rgb*(.54+.646*tide.g+.25*tide.r+.84*(grit-.5)+.14*dune+.456*vein+grains*.26);
    diffuseColor.rgb=(ash+salt*grit)*(1.-wet*.66);
    sheen=.022+wet*.31;
    relief=.009*grit+.0018*grains+.0019*dune;
  `,
  sand: `
    vec3 ripple=texture2D(ngWave,p.xz*.08).rgb;
    float grit=grayOf(texture2D(ngCliff,p.xz*.82).rgb);
    float wet=1.-smoothstep(-.97,-.66,p.y+.12*(ripple.r-.5));
    vec3 streaks=texture2D(ngWave,p.xz*.482).rgb;
    float phase=p.z*42.+p.x*9.+(ripple.g-.5)*15.+sin(3.*p.x+streaks.g*1.746);
    float dune=.5+.5*cos(phase);
    float interference=.58+.42*cos(phase*.523+streaks.z*3.59);
    float duneArea=smoothstep(.316,.767,ripple.r+.44*(streaks.x-.36))*(1.-wet);
    float v=.725+.188*ripple.g+.23*ripple.r+.4*(grit-.5)+.08*dune*duneArea+.154*(streaks.x-.5);
    if(cameraPosition.y>25.){
      vec2 q=p.xz*mat2(.005,.003,-.003,.005);
      vec3 swale=texture2D(ngWave,q*.43).xyz;
      float fold=texture2D(ngWave,q*vec2(.73,1.26)+swale.zy*.17).g;
      float reliefScale=smoothstep(25.,102.,cameraPosition.y);
      v=mix(v,.97+.351*(fold-.52)+.141*(swale.x-.5)+.095*(ripple.r-.5),reliefScale);
    }
    float grain=randomOf(floor(p.xz*372.));
    float speck=1.-smoothstep(.002,.006,fwidth(p.x)+fwidth(p.z));
    diffuseColor.rgb*=(v+speck*(grain-.5)*.212)*(1.-wet*.48);
    relief=.0033*grit+.001*streaks.b+.0044*duneArea*dune*interference;
    sheen=.022+wet*.23+.153*speck*smoothstep(.9,1.,grain);
  `,
  blade: `
    vec2 leafUv=(p.xy+p.zy*vec2(.831,.031))*vec2(.71,1.93);
    vec3 vein=texture2D(ngTeak,leafUv).rgb;
    float spring=grayOf(vein);
    vec3 variegation=texture2D(ngLeaves,(p.xy+p.zy*vec2(.73,.038))*.528).rgb;
    float backlight=pow(max(0.,dot(normalize(p-cameraPosition),ngDisc)),3.);
    float vertical=.25+.75*abs(dot(ngSun,dn));
    diffuseColor.rgb*=max(.13,.41+spring*.918+(grayOf(variegation)-.38)*1.59);
    totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.98,.49)*vertical*ngDay*(.106+.61*backlight);
    relief=.0016*spring+.0032*variegation.g;
    sheen=.084;
  `,
  leaves: `
    vec3 leaves=texture2D(ngLeaves,uv*.253).rgb;
    float v=grayOf(leaves);
    float light=max(.12,.58+1.72*(v-.248));
    diffuseColor.rgb*=light*mix(vec3(1.),leaves/max(.023,v),.28);
    diffuseColor.rgb*=.77+.34*dn.y;
    relief=.046*v;
    sheen=.027;
  `,
  grove: `
    // A broad, shadowed crown under the distinct foreground sprays.
    vec2 tilt=p.xz+vec2(.397,.838)*p.y;
    // Blend all three leaf projections with the stable geometric normal.
    // The hills can be nearly vertical in a long, narrow custom layout.
    vec3 canopy=texture2D(ngLeaves,p.xz*.163+vec2(.31,.03)).rgb*w.y
        +texture2D(ngLeaves,p.xy*.179).rgb*w.z
        +texture2D(ngLeaves,p.zy*.154).rgb*w.x;
    float core=grayOf(canopy);
    vec3 dapple=texture2D(ngWave,(tilt+vec2(.19,-.45)*p.y)*.039).rgb;
    float daylight=.744+.422*dn.y;
    diffuseColor.rgb*=max(.154,.835+2.34*(core-.384)+1.34*(dapple.g-.483))*daylight;
    diffuseColor.rgb*=mix(vec3(1.),canopy/max(.061,core),.296);
    relief=.071*core+.121*dapple.r;
    sheen=.006;
  `,
  hedge: `
    vec3 leaves=texture2D(ngLeaves,uv*.409).rgb;
    float v=grayOf(leaves);
    diffuseColor.rgb*=max(.11,1.+1.9*(v-.408))*mix(vec3(1.),leaves/max(.025,v),.38);
    relief=.023*v;
    sheen=.029;
  `,
  bamboo: `
    // Local axial distance works on the tilted stems as well as vertical
    // ones. A fine brown sheath edge sits just below a pollen-coloured lip.
    float h=vNgLocal.y+.5;
    float t=h*12.;
    vec2 side=normalize(vNgLocal.xz+vec2(.0001));
    float a=side.x*.48+side.y*.27;
    vec2 fibre=texture2D(ngTeak,vec2(h*.982+dot(p.xz,vec2(.062,.103)),a*.61)).rg;
    float grain=texture2D(ngWave,vec2(a*.466,p.y*.073)+p.xz*.19).y;
    float seam=fract(t+.5+.014*(grain-.5))-.5;
    float fw=clamp(.721*fwidth(t),.007,.5);
    float fade=(1.-smoothstep(.043,.19,fw))*(1.-smoothstep(.64,.93,abs(dn.y)));
    float ridge=(1.-smoothstep(.004,.015+fw,abs(seam-.007)))*fade;
    float crease=(1.-smoothstep(.005,.017+fw,abs(seam+.021)))*fade;
    float groove=1.-smoothstep(.09,.31,abs(a+.182*sin(floor(t)*3.15)));
    float shade=1.+1.48*(fibre.r-.55)+.84*(grain-.47)-.24*groove;
    vec3 shaft=mix(diffuseColor.rgb*vec3(.46,.64,.65),diffuseColor.rgb*vec3(.97,1.2,.86),smoothstep(.05,.46,h));
    diffuseColor.rgb=mix(shaft,vec3(.036,.024,.009),crease*.889);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.54,.29),ridge*.75)*max(.191,shade);
    diffuseColor.rgb*=1.-.33*(1.-smoothstep(.0,.109,abs(seam+.049)))*fade;
    relief=.0016*fibre.x+.0018*grain+.0031*ridge-.0012*crease-.0012*groove;
    sheen=.11+.14*ridge+.19*ngMoisture*grain;
  `,
  reed: `
    float hue=texture2D(ngTeak,vec2(p.y*.476,(p.x+p.z)*2.1)).r;
    float stain=texture2D(ngWave,p.xy*.078).y;
    diffuseColor.rgb*=max(.15,.83+hue*1.1-.652+stain*.671);
    relief=.0012*hue;
    sheen=.118;
  `,
  paper: `
    float rand=texture2D(ngWave,uv*.62).r;
    diffuseColor.rgb*=.438+rand*.35;
    totalEmissiveRadiance+=vec3(1.,.51,.165)*(.49+.84*(1.-ngDay))*ngLights;
  `,
  bark: `
    // Follow the axis of each branch, even where it bends horizontally.
    vec2 axis=vec2(vNgLocal.y,dot(vNgLocal.xz,vec2(.87,1.16)));
    float split=grayOf(texture2D(ngCliff,axis.yx*vec2(2.84,.85)).rgb);
    vec3 grain=texture2D(ngTeak,axis*vec2(.63,1.91)+vec2(.0,.064)*split).rgb;
    float ridge=clamp(2.7*(grayOf(grain)-.43)+1.98*(split-.53),-.73,.89);
    vec3 bark=diffuseColor.rgb*(.91+ridge);
    float moss=smoothstep(.3,.81,dn.y+.61*ridge)*ngMoisture;
    diffuseColor.rgb=mix(bark,vec3(.059,.088,.017)*(.73+.91*ridge),moss*.71);
    relief=.0053*ridge+.004*moss;
    sheen=.036+.12*ngMoisture*(1.-moss);
  `,
  grass: `
    float v=texture2D(ngGrass,p.xz*.53).g;
    float shade=texture2D(ngWave,uv*.024).z-.5;
    diffuseColor.rgb*=max(.07,.87+2.3*(v-.49)+.62*shade);
    relief=.008*v; sheen=.008;
  `,
  brass: `
    vec2 streaks=vec2(vNgLocal.z,vNgLocal.y+.86*vNgLocal.x);
    float v=grayOf(texture2D(ngTeak,streaks*vec2(.31,3.54)).rgb);
    vec3 wear=texture2D(ngWave,(p.xz+vec2(.41,.89)*p.y)*.86).rgb;
    float bright=smoothstep(.22,.91,abs(dn.y));
    float oxide=smoothstep(.56,.82,wear.g+.53*(.47-v))*(1.-.77*bright)*ngMoisture;
    vec3 metal=diffuseColor.rgb*max(.24,.38+.39*bright+.81*v+.53*(wear.b-.5));
    diffuseColor.rgb=mix(metal,metal*vec3(.21,.6,.79),oxide);
    relief=.00083*v+.00024*wear.b;
    sheen=(.48+.38*v)*(1.-.86*oxide);
  `,
  rubber: `
    float t=vNgLocal.y*102.;
    float grain=texture2D(ngWave,uv*1.41).z;
    float grip=smoothstep(.29,.48,abs(fract(t)-.5))*(1.-smoothstep(.0,.69,fwidth(t)))*(1.-abs(dn.y));
    diffuseColor.rgb*=max(.16,.69+.63*grain-.23*grip);
    relief=.00072*(grain-grip);
    sheen=.033;
  `,
  granite: `
    float quartz=grayOf(naturalRock(p*1.21,w));
    float speck=texture2D(ngWave,uv*1.04).z;
    float grain=1.65*(quartz-.51)+.49*(speck-.5);
    float flake=smoothstep(.71,.91,speck+.39*grain);
    float damp=ngMoisture*smoothstep(.22,.74,.46-grain+.22*dn.y);
    diffuseColor.rgb*=max(.13,.96+grain)*(1.-.33*damp);
    diffuseColor.rgb+=vec3(.087,.084,.076)*flake;
    relief=.0026*grain+.00085*flake;
    sheen=.069+.07*abs(dn.y)+.22*damp+.26*flake;
  `,
  rail,
  alloy: `
    float brushed=grayOf(texture2D(ngTeak,uv*vec2(.32,1.)).rgb);
    diffuseColor.rgb*=.69+.45*brushed;
    relief=.00048*brushed;
    sheen=.37;
  `,
  pile: `
    float grain=grayOf(texture2D(ngTeak,vec2(p.y*.77,dot(p.xz,vec2(1.37,1.9)))).rgb);
    float barnacle=texture2D(ngWave,p.xy*1.76+p.zz*.86).r;
    float level=p.y-(${WATER.toFixed(5)})+.12*(barnacle-.5);
    float damp=1.-smoothstep(.056,.172,level);
    float salt=smoothstep(.115,.159,level)*(1.-smoothstep(.167,.223,level));
    diffuseColor.rgb*=max(.15,.83+1.34*(grain-.4));
    diffuseColor.rgb*=mix(vec3(1.),vec3(.21,.36,.33),damp);
    diffuseColor.rgb+=vec3(.051,.055,.039)*(salt*.61+damp*smoothstep(.59,.87,barnacle));
    relief=.0023*grain+.004*barnacle*damp;
    sheen=.065+.24*damp;
  `,
  teak: joinery,
  paint: `
    vec2 grainUV=abs(vNgNormal.y)>.85?vNgLocal.xz:vNgLocal.zy+vNgLocal.xy*vec2(.7,.1);
    vec3 weather=texture2D(ngTeak,grainUV*vec2(.71,1.18)).rgb;
    float grain=grayOf(weather);
    diffuseColor.rgb*=.955+.54*(grain-.43);
    relief=.0011*grain;
    sheen=.036;
  `,
  tile: `
    vec2 grid=vNgLocal.xz*vec2(4.3,5.2);
    float column=fract(grid.y);
    float spacing=clamp(fwidth(grid.y),.004,1.);
    float roll=sin(6.283*column);
    float line=smoothstep(.33-spacing*.35,.49+spacing*.45,abs(column-.5));
    float speck=grayOf(texture2D(ngCliff,vNgLocal.xz*.78).rgb);
    float wear=randomOf(floor(grid-.5));
    float imprint=1.-smoothstep(.0,.68,spacing);
    diffuseColor.rgb*=max(.22,.96+.52*(speck-.5)+(.18*roll-.43*line+.155*(wear-.5))*imprint);
    relief=.002*speck+(.0042*roll-.006*line)*imprint;
    sheen=.081;
  `,
  siding: `
    // Pine grain runs along the boards. The edges of each batten
    // darken under the paint where water and salt would collect.
    vec2 wood=vec2(uv.y*.39,uv.x*1.63);
    float grain=grayOf(texture2D(ngTeak,wood).rgb);
    float patches=texture2D(ngWave,uv*.83).z-.5;
    float foot=smoothstep(-.40,.26,vNgLocal.y);
    float damp=smoothstep(.32,.54,-vNgLocal.y+patches*.21);
    // Both side and gable boards run vertically. Integrate their narrow
    // seams across the pixel footprint before they reach the horizon.
    float boards=6.57*(vNgLocal.x+vNgLocal.z);
    float fw=max(.006,fwidth(boards)*.52);
    float plank=abs(fract(boards)-.5);
    float fadeBoard=(1.-smoothstep(.15,.58,fw))*(1.-w.y);
    float seam=(1.-smoothstep(.016-fw,.026+fw,plank))*fadeBoard;
    float bevel=(1.-smoothstep(.026,.084+fw,plank))*fadeBoard;
    float shadeBoard=fadeBoard*(randomOf(vec2(floor(boards),1.72))-.5);
    float lift=.79+.61*(grain-.28)+.32*patches+.10*foot;
    diffuseColor.rgb*=max(.15,lift-.43*damp-.57*seam+.086*bevel+.174*shadeBoard);
    relief=.0023*grain+.0013*patches-.004*seam-.002*bevel;
    sheen=.039;
  `,
  pilothouse: `
    // The open gunwale ends at .842, the first window starts at .983.
    // All triangles stay on one side, including while the hull rolls.
    vec3 local=vNgLocal;
    vec2 plumb=vec2(local.x+.76*local.z,local.y);
    vec3 rain=texture2D(ngWave,plumb*vec2(1.47,.37)).rgb;
    if(local.y<.91){
      // Salt and paint stay on the boat as the contact line moves.
      float grain=grayOf(texture2D(ngTeak,plumb*vec2(1.06,2.37)).rgb);
      float edge=p.y-(${WATER.toFixed(3)})+.038*(rain.b-.5);
      float soaked=1.-smoothstep(-.014,.102,edge);
      float salt=1.-smoothstep(.0,.073,abs(local.y-.097+.068*(rain.r-.5)));
      float runoff=smoothstep(.57,.84,rain.x)*smoothstep(.12,.48,local.y);
      diffuseColor.rgb*=.93+.49*(grain-.4)+.32*(rain.r-.5)-.21*soaked-.26*runoff;
      diffuseColor.rgb+=vec3(.019,.022,.021)*(salt+.55*runoff);
      relief=.0016*grain+.0011*rain.y;
      sheen=.119+.23*soaked;
    }else{
      vec3 incoming=normalize(p-cameraPosition);
      float rake=clamp(abs(dot(incoming,dn)),.01,1.);
      vec3 reflected=reflect(incoming,dn);
      vec3 weather=ngSkyDisplay(ngRadiance(reflected,ngDisc,2.1));
      // Intersect a second ray in the moving boat's frame with the
      // inside of the cabin. The far windows and their mullions move
      // behind the nearer frames as the eye passes the bow.
      vec3 ray=local-vNgFacet;
      vec3 centre=vec3(.348,1.247,0.);
      vec3 extents=vec3(.774,.293,.628);
      vec3 exitAt=(extents-sign(ray)*(local-centre))/max(abs(ray),vec3(.0001));
      vec3 here=local+ray*min(exitAt.x,min(exitAt.y,exitAt.z))-centre;
      float lateral=exitAt.x<exitAt.z?here.z:here.x;
      float slat=abs(fract(lateral*2.35)-.5);
      float fp=max(.01,fwidth(lateral)*2.35);
      float shadow=(1.-smoothstep(.017-fp,.045+fp,slat))*(1.-smoothstep(.09,.47,fp));
      float openPane=(1.-smoothstep(.176,.207,abs(here.y)))*(1.-shadow);
      float chart=exp(-4.3*abs(here.y+.224)-.84*abs(here.x-.39));
      float frost=smoothstep(.57,.83,rain.r)*.15+.04*rain.y;
      float fresnel=.14+.74*pow(1.-rake,3.);
      vec3 horizon=mix(vec3(.018,.04,.063),vec3(.29,.447,.64),smoothstep(-.16,.33,reflected.y));
      vec3 glow=vec3(.89,.38,.096)*(.053+.44*chart+.33*openPane)*ngLights;
      vec3 cabin=mix(glow,vec3(.21,.32,.5)*(.24+.71*openPane),ngDay);
      totalEmissiveRadiance+=mix(cabin,horizon*(.34+weather*1.03),fresnel+frost*.32);
      diffuseColor.rgb*=.107+frost;
      sheen=.31;
    }
  `,
  pane: glazing,
  glass: `
    vec3 incoming=normalize(p-cameraPosition);
    vec3 reflected=reflect(incoming,dn);
    vec3 mirror=ngSkyDisplay(ngRadiance(reflected,ngDisc,1.8));
    float rim=1.-abs(dot(incoming,dn));
    vec3 hue=mix(vec3(.047,.065,.11),vec3(.49,.74,.98),smoothstep(-.16,.183,reflected.y));
    diffuseColor.rgb*=.42;
    totalEmissiveRadiance+=(.124+.63*rim*rim)*hue*mirror*ngDay;
    sheen=.51;
  `,
  cloth: `
    float thread=texture2D(ngWave,vNgLocal.xy*2.).x;
    diffuseColor.rgb*=.95+.13*thread;
    sheen=.018;
  `,
  filament: `
    totalEmissiveRadiance+=diffuseColor.rgb*ngLights*(3.28-ngDay);
    diffuseColor.rgb*=.41;
    sheen=.204;
  `,
  ice: `
    // Compressed blue at the waterline, air bubbles and fine fractures
    // under opaque snow. Keep the texture locked to each drifting floe.
    vec3 localIce=vNgLocal;
    vec2 icePlane=vec2(dot(localIce.xz,vec2(.84,-.54)),localIce.y+dot(localIce.xz,vec2(.15,.16)));
    vec4 vein=texture2D(ngWave,icePlane*vec2(.133,.216));
    vec4 etch=texture2D(ngWave,localIce.xz*.431+localIce.y*vec2(.18,-.34));
    float bubbles=texture2D(ngGrass,icePlane*1.09+localIce.xz*.54).g;
    float chips=grayOf(naturalRock(localIce*vec3(.89,.64,.92),w));
    float scar=grayOf(naturalRock(localIce*vec3(.26,.64,.29)+.3,w));
    float steep=1.-smoothstep(.42,.925,dn.y);
    float cut=abs(vein.b+.21*etch.r+.18*scar-.699);
    float fault=(1.-smoothstep(.013,.029+fwidth(cut),cut))*.42*smoothstep(.44,.8,vein.g);
    float bed=icePlane.y+.095*vein.r+.021*etch.g+.027*scar;
    float ridge=sin(38.*bed+1.6*sin(bed*12.61));
    float bands=ridge*.104*steep*(1.-smoothstep(.038,.106,fwidth(bed)));
    // Long fractures shear through several layers. Fade the thin light
    // return once the footprint of a pixel is broader than the fracture.
    float split=icePlane.x+.31*icePlane.y+.089*vein.g+.037*etch.b+.045*scar;
    float seam=abs(fract(split*1.89)-.5);
    float width=fwidth(split);
    float crack=(1.-smoothstep(.0,.017+.61*width,seam))*(1.-smoothstep(.008,.045,width));
    float fissure=crack*smoothstep(.24,.68,vein.r+.34*(scar-.5));
    float water=1.-smoothstep(-.024,.171,p.y-(${WATER.toFixed(3)})+.038*(etch.g-.5));
    float wet=max(water,steep*.76);
    vec3 frost=mix(vec3(.71,.848,.97),vec3(1.),smoothstep(.25,.68,etch.b));
    float grain=.946*(chips-.54)+.76*(scar-.56)+.25*(bubbles-.45);
    diffuseColor.rgb*=frost*max(.24,.91+.19*vein.a+grain+bands);
    float powder=smoothstep(.263,.769,dn.y+.74*(chips-.5)+.19*(etch.b-.5));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.938,.973,1.)*(.698+.55*chips),powder*.72);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.315,.46),fissure*.78);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.79,.92,.978),fault);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.33,.56,.68),water*.75);
    vec3 eye=normalize(cameraPosition-p);
    float back=pow(max(0.,-dot(eye,ngSun)),3.);
    float soft=(.5+.5*max(0.,dot(dn,ngSun)));
    // Diffuse sky transmitted through the thinner calved edges, never
    // the self-lit quartz used in the glowworm cave.
    float glancing=pow(1.-clamp(abs(dot(eye,dn)),.01,.99),3.);
    totalEmissiveRadiance+=vec3(.009,.058,.081)*(.31+.76*soft+back)*wet*(1.-water*.64);
    totalEmissiveRadiance+=vec3(.071,.23,.248)*wet*glancing*(.69+.38*vein.r);
    totalEmissiveRadiance+=vec3(.046,.075,.091)*powder*(.67+.4*etch.y);
    relief=.004*vein.r+.002*etch.a+.00076*bubbles+.0012*fault+.00086*bands+.008*scar+.003*chips-.0016*fissure;
    sheen=.048+.27*wet;
  `,
  quartz: `
    // View-dependent internal reflection and fine inclusions. The shared
    // normal field doubles as a refraction lookup and stays fixed in stone.
    vec3 incoming = normalize(p-cameraPosition);
    vec3 side = faceforward(dn,incoming,dn);
    vec3 into = refract(incoming,side,.644);
    vec3 across = reflect(into,normalize(side+vec3(.113,.14,-.066)));
    vec3 deep = p+.21*across;
    vec3 shards = texture2D(ngWave,vec2(deep.x+deep.z*1.1,deep.y)*.64).rgb;
    float split = texture2D(ngWave,deep.yz*vec2(1.34,.957)+shards.xy*.16).b;
    vec3 skyRay=reflect(incoming,side);
    vec3 mantle=ngSkyDisplay(ngRadiance(skyRay,ngDisc,2.4));
    float wrap=pow(1.-clamp(-dot(side,incoming),0.,1.),2.7);
    float bright=smoothstep(.53,.98,dot(skyRay,normalize(ngSun+vec3(.01,.52,.094))));
    float fracture=smoothstep(.623,.91,split+.46*(shards.r-.5));
    float speck=pow(max(.0,split),10.);
    float prism=.93+.37*sin(17.2*deep.z-22.*deep.y+shards.r*2.7);
    vec3 gem=diffuseColor.rgb;
    vec3 fire=mix(gem,vec3(1.),.55*fracture+.17*bright);
    diffuseColor.rgb=gem*max(.14,.37+.91*shards.x+.31*split);
    totalEmissiveRadiance+=ngLights*(.29*prism+.11)*gem
      +fire*(.11+.62*fracture+2.7*speck+bright*1.7)
      +mantle*wrap*(.24+.38*prism+.52*bright);
    sheen=.772;
    relief=.00024*split;
  `,
  flowstone: `
    // Dark calcite, pale mineral veins, upward moss, and reflected waves
    // that move across the wet stone at the level of the pool.
    vec3 sampleA=naturalRock(p*vec3(.51,.21,.51),w);
    vec3 sampleB=naturalRock(p*vec3(1.79,1.08,1.79),w);
    float strata=grayOf(sampleA);
    float bed=grayOf(sampleB);
    vec3 chip=texture2D(ngWave,uv*.417).rgb;
    float ridge=length(sampleA-.52);
    float fold=sin((p.x+p.z)*23.1+p.y*1.44+strata*7.52+chip.g*2.1);
    float lichen=smoothstep(.28,.72,(gl_FrontFacing?dn.y:-dn.y)+1.08*(chip.r-.5)+.89*(strata-.52));
    vec3 moss=texture2D(ngLeaves,uv*1.05).rgb;
    float veins=smoothstep(.055,.327,ridge)*(.77+.21*fold);
    float wet=1.-smoothstep(.0,2.284,p.y+chip.g-.6);
    vec3 stone=diffuseColor.rgb*vec3(.85,.96,1.06)*max(.28,1.08+1.91*(strata-.5)+1.62*(bed-.5)+.17*fold)+veins*.104;
    diffuseColor.rgb=mix(stone*(1.-.4*wet),moss*vec3(.37,.567,.41),lichen*.735);
    vec2 window=p.xz*.217+vec2(.171,.66)*p.y;
    vec3 wave=texture2D(ngWave,window*.49+.024*ngClock).rgb;
    float wash=texture2D(ngWave,window-wave.rg*.18-.046*ngClock).b;
    float caustic=.45*pow(max(0.,wave.g+.37*wash),5.)+.81*smoothstep(.561,.91,wash+wave.b-.57);
    totalEmissiveRadiance+=wet*vec3(.017,.079,.102)*(.53+caustic)*(.76+.41*ngDay);
    relief=.017*strata+.012*bed+.004*veins+.002*fold+.008*lichen;
    sheen=.026+.241*wet;
  `,
  cascade: whiteWater,
  firestone: `
    float stone=grayOf(naturalRock(p*1.17,w));
    float light=smoothstep(-.217,.57,.45*vNgLocal.y-vNgLocal.z);
    float flicker=.86+.19*sin(ngClock*7.3+p.x)+.153*cos(ngClock*11.7+p.z);
    totalEmissiveRadiance+=vec3(.979,.235,.034)*light*flicker*(.085+stone*stone*1.45);
    diffuseColor.rgb*=max(.052,1.+2.81*(stone-.53));
    relief=.017*stone;
  `,
  cinders: `
    float wood=texture2D(ngTeak,p.xy*vec2(.97,.241)+p.z*.17).r;
    float chip=grayOf(naturalRock(p*vec3(3.43,1.88,2.88),w));
    float light=clamp(2.41*(chip-.525)+wood*.52+vNgLocal.y*.42,0.,1.);
    float flicker=.773+.22*sin(ngClock*5.7+p.x)+.176*cos(ngClock*8.81+p.z);
    float ember=smoothstep(.12,.48,diffuseColor.r);
    float coal=.108+.63*ember+.85*smoothstep(.646,.994,light);
    totalEmissiveRadiance+=vec3(1.,.139+.177*ember,.018)*flicker*(.082+light)*coal;
    diffuseColor.rgb*=max(.052,1.+2.2*(wood-.479));
    relief=.009*chip;
  `,
  city: `
    vec3 body=diffuseColor.rgb;
    float index=randomOf(floor(body.xy*425.));
    float size=clamp(vNgFacet.z*.044,.116,.673)*(.84+.25*index);
    vec2 pane=vNgFacet.xy/size;
    vec3 incoming=normalize(p-cameraPosition);
    float facing=abs(dot(incoming,dn));
    vec2 towards=vec2(dot(incoming,cross(vec3(0.,1.,0.),dn)),incoming.y);
    // Set offices back behind the outer glazing. Reflections follow
    // the viewer while the metal dividers remain on the façade.
    vec2 scroll=.144*towards/max(.30,facing);
    vec2 st=(pane+scroll)/vec2(10.55,11.)+vec2(index,index*.39);
    vec3 office=texture2D(ngFacade,st).rgb;
    vec2 bay=vec2(pane.x*1.52,pane.y)+index;
    vec2 aa=fwidth(bay);
    vec2 boundary=abs(fract(bay)-.5);
    vec2 strip=smoothstep(vec2(.443)-aa*.42,vec2(.482)+aa*.42,boundary);
    float glazing=1.-.78*max(strip.x,strip.y)*(1.-smoothstep(.15,.55,max(aa.x,aa.y)));
    vec2 tile=floor(st*vec2(17.,11.));
    float night=1.-smoothstep(.17,.79,ngDay);
    float dimmer=smoothstep(.21,.62,randomOf(tile+floor(index*47.)));
    float zone=randomOf(vec2(floor(index*98.),floor(st.y*2.75)));
    vec3 sector=mix(vec3(1.33,.81,.62),vec3(.39,.84,1.45),zone);
    float lit=smoothstep(.326,.65,grayOf(office));
    float cool=randomOf(tile*vec2(.98,1.05)+7.);
    vec3 radiance=mix(vec3(1.13,.77,.45),vec3(.59,1.03,1.33),smoothstep(.44,.67,cool));
    vec3 windows=pow(office,vec3(1.91))*glazing;
    float wall=1.-smoothstep(.3,.7,abs(dn.y));
    totalEmissiveRadiance+=windows*wall*(.28+ngLights*(.54+2.19*night)*mix(radiance,sector,.54)*lit*dimmer);
    float heightShade=.59+.41*smoothstep(-1.,15.,p.y);
    diffuseColor.rgb*=heightShade*(.33+w.y+.54*office.b);
    diffuseColor.rgb+=heightShade*windows*(1.-night)*.35;
    vec3 mirror=reflect(incoming,dn);
    float bearing=atan(mirror.z,mirror.x);
    vec2 rv=vec2(bearing*.434+.5,.67-mirror.y*.68);
    vec3 twin=pow(texture2D(ngFacade,rv*vec2(2.63,1.9)+vec2(.01*index,.153)).rgb,vec3(2.4));
    float highrise=smoothstep(.04,.44,mirror.y+.13*index);
    float sill=.36+highrise;
    vec3 clouds=ngSkyDisplay(ngRadiance(mirror,ngDisc,1.64));
    vec3 horizon=mix(vec3(.20,.073,.092),vec3(.049,.096,.264),smoothstep(.05,.46,mirror.y));
    vec3 evening=mix(horizon,vec3(.39,.65,.82),ngDay)*(.26+.79*clouds);
    float grazing=.083+.69*pow(1.-clamp(facing,0.,1.),2.);
    vec3 reflection=mix(twin*(.207+.65*night*ngLights),evening,highrise);
    totalEmissiveRadiance+=glazing*wall*grazing*(.051*sill+reflection)*(.52+.44*index);
    sheen=.19*wall+.04;

  `,
}
const eroded = new Set<Finish>(['massif', 'karst', 'gneiss', 'headwall', 'mesa'])
const trim = new Set<Finish>(['rail', 'brass', 'granite', 'rubber'])
const polished = new Set<Finish>(['rail', 'brass', 'teak', 'garden', 'granite'])
// Instance dimensions are constant along a beam. Orient the wood grain
// once per vertex and sample a different part of the board on each post.
const timber = `
  if(beamSize.y>=max(beamSize.x,beamSize.z)){
    vNgLocal.xy=vec2(vNgLocal.y,vNgLocal.x+.74*vNgLocal.z);
  }else if(beamSize.x>=beamSize.z){
    vNgLocal.y+=.74*vNgLocal.z;
  }else{
    vNgLocal.xy=vec2(vNgLocal.z,vNgLocal.y+.74*vNgLocal.x);
  }
  vNgLocal.xy+=instanceMatrix[3].xz*vec2(.31,.77);
`
const shading = `
  vec3 p=ngWorld;
  vec3 dn=normalize(vNgNormal);
  vec3 w=abs(dn); w*=w; w*=w;
  w/=max(.001,w.x+w.y+w.z);
  vec2 uv=w.y>.52?p.xz:(w.z>w.x?p.xy:p.zy);
  float relief=0.,sheen=.0;
  float rainFilm=ngWet;
  #ifdef NG_TRIM
    if(ngWet>0.) rainFilm*=receivesWeather(p);
  #endif
`
const bump = `
  vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition);
  vec3 dp=cross(py,normal), dq=cross(normal,px);
  float det=dot(px,dp);
  vec3 dif=dFdx(relief)*dp+dFdy(relief)*dq;
  normal=normalize(normal-sign(det)*dif/max(.0000001,abs(det)));
`
const radiance = `
  sheen+=rainFilm*(.08+.17*max(0.,dn.y));
  outgoingLight*=1.-.13*rainFilm;
  vec3 wn=inverseTransformDirection(normal,viewMatrix);
  vec3 viewDir=normalize(cameraPosition-p);
  vec3 ray=reflect(-viewDir,wn);
  float fres=pow(max(0.,1.-max(0.,dot(wn,viewDir))),4.);
  float specSignal=dot(reflectedLight.directDiffuse,vec3(.25,.55,.20));
  vec3 sky=mix(vec3(.055,.078,.16),vec3(.47,.67,.91),ngDay);
  vec3 warmth=mix(vec3(.97,.42,.13),vec3(1.,.92,.74),ngDay);
  float shine=max(0.,dot(ray,ngSun));
  float flare=pow(max(0.,-dot(ngDisc,viewDir)),14.);
  #ifdef NG_POLISHED
    // A rough reflection of the current panorama and a directional glint.
    // Only the sky is visible in shade. The sun follows the shadow atlas.
    float sunlight=smoothstep(.018,.28,specSignal/max(.015,grayOf(diffuseColor.rgb)));
    float exposure=smoothstep(.0,.57,ngDay)*(1.-.73*rainFilm);
    vec3 reflected=ngRadiance(ray,ngDisc,mix(4.7,2.1,clamp(sheen,.0,1.)));
    vec3 clouds=reflected/(.97+.54*reflected);
    vec3 ambient=mix(.18*sky,clouds*warmth,smoothstep(-.06,.14,ray.y)*exposure);
    vec3 specular=ambient*(.086+.69*fres)*(.42+.74*sunlight);
    float light=pow(shine,48.)+.62*pow(shine,214.);
    light+=1.36*pow(max(0.,dot(ray,ngDisc)),137.);
    outgoingLight+=sheen*(specular+warmth*light*sunlight*exposure);
    #ifdef NG_WOOD
      ${lacquer}
    #endif
  #else
    outgoingLight+=sheen*((.027+.55*fres)*sky*(.52+.47*ray.y)
      +warmth*pow(shine,54.)*smoothstep(.0,.034,specSignal));
  #endif
  float path=1.-exp(-.009*length(cameraPosition-p));
  outgoingLight+=warmth*flare*path*smoothstep(.18,.41,ngDay)*.157;
`
export function finishTree(group: T.Object3D, kit: Materials, detail: Detail) {
  const done = new Set<T.Material>()
  group.traverse((o) => {
    if (!(o instanceof T.Mesh) || Array.isArray(o.material)) return
    const mat = o.material as T.Material
    if (mat.userData.breakers) {
      mat.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, kit.uniforms)
        const varFoam = 'varying vec2 vFoamUv,vFoam;\n'
        shader.vertexShader =
          varFoam +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\n vFoamUv=uv; vFoam=position.xz;',
          )
        shader.fragmentShader =
          varFoam +
          declarations +
          shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
          float t=ngClock;
          vec2 pos=.058*vFoam+ngGust*.015*sin(t*.4);
          vec3 swirl=texture2D(ngWave,pos+vec2(.01,-.024)*t).xyz;
          vec3 drizzle=texture2D(ngWave,pos*3.1+swirl.xy*.056+t*.046).xyz;
          float d=length(vec2(vFoamUv.x,vFoamUv.y+.29*sin(t+swirl.y*4.)+.4*(swirl.b-.5)));
          float alpha=(1.-smoothstep(.21,1.,d))*(.21+smoothstep(.26,.64,swirl.x*.45+drizzle.r*.55));
          outgoingLight=mix(vec3(.145,.245,.31),vec3(.923,.997,1.),ngDay*.91+.081)*(.74+.57*drizzle.g);
          // The apparent edge moves inside a fixed quad. Suppress every
          // border after displacement, including the downwind edge.
          float feather=1.-smoothstep(.646,.998,max(abs(vFoamUv.x),abs(vFoamUv.y)));
          diffuseColor.a*=min(.94,alpha)*feather;
          #include <opaque_fragment>
        `,
          )
      }
      return
    }
    if (mat.userData.flowers && mat instanceof T.MeshLambertMaterial) {
      flowerMaterial(o, mat, kit)
      return
    }
    if (mat.userData.meadow && mat instanceof T.MeshLambertMaterial) {
      reedMaterial(o, mat, kit)
      return
    }
    if (mat.userData.species && mat instanceof T.MeshLambertMaterial) {
      leafMaterial(o, mat, kit)
      return
    }
    const finish = mat.userData.finish as Finish | undefined
    if (!finish || done.has(mat)) return
    done.add(mat)
    const footprint = mat.userData.footprint
    const bulbs = mat.userData.bulbs
    const stems = !!mat.userData.stems
    // Three supplies USE_INSTANCING only in the vertex program. The
    // fragment stage also needs to know when local beam UVs are available.
    const instanced = o instanceof T.InstancedMesh && (finish === 'teak' || finish === 'ashlar')
    const numbered = !!mat.userData.numbered
    if (!numbered && detail === 'low' && (finish === 'cloth' || finish === 'paint')) return
    if (finish === 'city' && !kit.uniforms.ngFacade.value) void kit.glass().catch(() => {})
    mat.customProgramCacheKey = () =>
      'ng-coat-' +
      finish +
      '-' +
      detail +
      (stems ? '-stems' : '') +
      (instanced ? '-instance' : '') +
      (numbered ? '-flag' : '') +
      (footprint ? '-bank' : '') +
      (bulbs ? '-lit' : '')
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, kit.uniforms)
      if (footprint) Object.assign(shader.uniforms, footprint)
      if (bulbs) Object.assign(shader.uniforms, bulbs)
      // A printed number faces the viewer on both sides of the flag. Use its
      // ink as the backlight colour, avoiding a second texture read at sunset.
      if (numbered)
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <map_fragment>',
          `vec2 flagUv = gl_FrontFacing ? vMapUv : vec2(1.-vMapUv.x, vMapUv.y);
           vec3 ink=texture2D(map,flagUv).rgb;
           diffuseColor.rgb*=ink;
           totalEmissiveRadiance*=ink;`,
        )
      const falling = finish === 'cascade' ? riverVaryings : ''
      const facade =
        finish === 'city' || finish === 'ashlar' || finish === 'pilothouse' || finish === 'pane'
          ? 'varying vec3 vNgFacet;\n'
          : ''
      shader.vertexShader =
        (stems ? 'attribute vec3 ngStem;\n' : '') +
        (falling ? riverInput + falling : '') +
        facade +
        vary +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
        ${falling ? riverMotion : ''}
        #include <project_vertex>
        vNgNormal=inverseTransformDirection(transformedNormal,viewMatrix);
        ngWorld=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz+cameraPosition;
        vNgLocal=${stems ? 'ngStem' : 'position'};
        ${finish === 'pane' ? 'vNgFacet=vec3(0.);' : ''}
        ${finish === 'pilothouse' ? 'vNgFacet=(vec4(cameraPosition-modelMatrix[3].xyz,0.)*modelMatrix).xyz;' : ''}
        #ifdef USE_INSTANCING
          vec3 beamSize=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
          vNgLocal=position*beamSize;
          ${finish === 'teak' ? timber : ''}
          ${finish === 'rail' ? 'vNgLocal.yz+=instanceMatrix[3].xz*vec2(.17,.53);' : ''}
          ${finish === 'firestone' || finish === 'cinders' || finish === 'bamboo' ? 'vNgLocal=position;' : ''}
          ${finish === 'pane' ? 'vNgFacet=vec3(abs(normal.x)>.5?position.z*normal.x:-position.x*normal.z,position.y,dot(instanceMatrix[3].xz,vec2(.837,.613)));' : ''}
          ${finish === 'ashlar' ? 'vNgFacet=vec3(position.xz,length(position.xz));if(vNgFacet.z<.54)vNgFacet.z=-length(instanceMatrix[0].xyz);' : ''}
          ${finish === 'city' ? 'vNgFacet=vec3(abs(normal.z)>.62?vNgLocal.x:vNgLocal.z,vNgLocal.y,length(instanceMatrix[1].xyz));' : ''}
        #endif
      `,
        )
      if (finish === 'massif') {
        // Haze hugs the valley floor. Leave the summits clear, especially
        // in low sunlight where aerial scattering already veils the view.
        shader.vertexShader = shader.vertexShader.replace(
          '#include <fog_vertex>',
          `
          #include <fog_vertex>
          #ifdef USE_FOG
            vFogDepth*=mix(.958,.607,smoothstep(1.,23.,position.y));
          #endif
        `,
        )
      }
      const strand =
        footprint && finish === 'sand'
          ? `
        // Darker, compacted intertidal sand with a pale salt deposit.
        float level=p.y+.049*(streaks.r-.5)+.182*(ripple.r-.521)+.048*(grit-.5);
        float salt=1.-smoothstep(.006,.039,abs(level+.674));
        float washed=1.-smoothstep(-.722,-.654,level);
        float lines=sin(81.*level+grit*4.31+streaks.z*3.4);
        float terrace=smoothstep(-.97,-.82,level)*(1.-smoothstep(-.732,-.472,level));
        diffuseColor.rgb*=mix(vec3(1.),vec3(.676,.587,.53),washed);
        diffuseColor.rgb*=1.+.084*terrace*lines+salt*(.097+.45*streaks.g);
        relief+=.00124*terrace*lines+.0016*salt;
        sheen+=.16*washed;
      `
          : ''
      const shade = footprint
        ? `
        vec2 contactUv=(p.xz+ngPlan.xy)*ngPlan.zw;
        vec2 shade=texture2D(ngContact,contactUv).bg;
        diffuseColor.rgb*=1.-.714*shade.r;
        totalEmissiveRadiance+=vec3(.69,.255,.057)*shade.g*(1.-ngDay)*ngLights*.28;
      `
        : ''
      const exposed = detail !== 'low' && trim.has(finish)
      shader.fragmentShader =
        (instanced ? '#define NG_INSTANCE\n' : '') +
        (finish === 'rail' || finish === 'teak' ? '#define NG_WOOD\n' + woodMap : '') +
        (detail !== 'low' && polished.has(finish) ? '#define NG_POLISHED\n' : '') +
        (exposed ? '#define NG_TRIM\n' + precipitation : '') +
        (footprint ? 'uniform sampler2D ngContact;uniform vec4 ngPlan;\n' : '') +
        falling +
        facade +
        vary +
        declarations +
        (eroded.has(finish) ? strata : '') +
        (bulbs ? lamps : '') +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            '#include <color_fragment>\n' +
              shading +
              finishes[finish] +
              strand +
              shade +
              (exposed ? caps : ''),
          )
          .replace(
            '#include <normal_fragment_maps>',
            '#include <normal_fragment_maps>\n' + (detail === 'low' ? '' : bump),
          )
          .replace(
            '#include <opaque_fragment>',
            radiance +
              (bulbs ? 'outgoingLight+=ngPractical(p,wn,diffuseColor.rgb);' : '') +
              '\n#include <opaque_fragment>',
          )
    }
  })
}
