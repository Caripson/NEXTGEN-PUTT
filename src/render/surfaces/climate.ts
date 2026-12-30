import { panorama } from './panorama'
import { nightSky } from './night'
import { rainRings } from './rain'
import { precipitation } from './settling'
import { CUP } from '../../course/geometry'
const fineNoise = `
float hash(vec2 p){
  vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
`

/** The equatorial HDR panorama receives its light from the same clock as
 * the scene. The sun, stars, forward scattering and haze are evaluated per ray. */
export const skyFragment = `
uniform vec3 sun, zenith, horizon;
uniform float time, day, storm, veil;
uniform vec3 hazeColor;
uniform sampler2D ngWave;
uniform vec2 wind;
varying vec3 dir;
${fineNoise}
${panorama}
${nightSky}
void main(){
  vec3 ray=normalize(dir);
  float d=distance(ray,sun);
  float h=max(0.,ray.y);
  float angle=asin(clamp(h,0.,1.));
  float dayMix=smoothstep(.53,.82,day);
  float nightMix=1.-smoothstep(.04,.48,day);
  // A subtle wind-driven drift around the disc. Use the same recorded
  // clock as waves, shadows and the flag. Keep the horizon continuous.
  vec2 flow=sin(wind*.09+.031*time)*.016;
  vec3 from=normalize(ray+vec3(flow.x,0.,flow.y)*min(d,1.)*h);
  vec3 radiance=ngRadiance(from,sun,.18);
  vec3 photo=ngSkyDisplay(radiance);
  vec3 noon=photo*mix(vec3(1.),.38+.96*zenith,.45);
  vec3 goldSky=photo*mix(vec3(1.16,.83,.57),vec3(.76,.71,.98),smoothstep(.03,.45,h));
  float density=dot(photo,vec3(.27,.58,.15));
  vec3 blueHour=mix(vec3(.07,.058,.17),vec3(1.,.352,.434),density*density*density);
  blueHour*=mix(vec3(.91,.95,1.26),vec3(.36,.43,.84),smoothstep(.02,.49,h));
  vec3 cloud=mix(goldSky,noon,dayMix);
  cloud=mix(cloud,blueHour,nightMix);
  vec3 haze=mix(vec3(.76,.318,.36),horizon,smoothstep(.065,.6,day));
  haze=mix(haze,vec3(.91,.92,.89),dayMix*.44);
  vec3 col=mix(haze,cloud,smoothstep(.0,.052,h));
  float strength=smoothstep(.08,.36,day)*(1.-storm*.94);
  float nearSun=1.-smoothstep(.43,.88,day);
  float radius=mix(.013,.031,nearSun);
  float sunset=(1.-smoothstep(.085,.29,sun.y))*strength;
  vec3 gold=mix(vec3(1.,.50,.165),vec3(.95,.88,.68),dayMix*(1.-sunset));
  // Keep the solar disc hotter than the surrounding sky. Summing several
  // lobes into an 8-bit target otherwise clips the entire cloud to white.
  col*=mix(vec3(1.),vec3(.97,.73,.60),sunset*exp(-1.3*d));
  col+=gold*strength*(.14*exp(-3.52*d)+.33*exp(-13.5*d)+.42*exp(-36.*d));
  col=mix(col,vec3(1.,.995,.866),strength*(1.-smoothstep(radius-.001,radius+.002,d)));
  col+=vec3(1.,.77,.5)*exp(-35.*d)*strength*.14;
  if(storm>.01){
    float mass=smoothstep(.53,.94,density);
    vec3 slate=mix(vec3(.23,.275,.315),vec3(.78,.826,.85),mass);
    slate=mix(vec3(.72,.76,.76),slate,smoothstep(.0,.32,h));
    col=mix(col,slate*(.51+.58*day),storm*.94);
  }
  // Match sky and sea to the actual extinction colour at the horizon, so
  // a fogged headland melts away without leaving a hard cut-out silhouette.
  col=mix(col,hazeColor,veil*(1.-smoothstep(.028,.39,h)*.82));
  vec2 skyPix=floor(ray.xy*580.);
  col+=(1.-smoothstep(.08,.31,day))*step(.998,hash(skyPix))*.68*smoothstep(.046,.45,h);
  if(ngNight.y>.00001) {
    vec3 polar=skyAtNight(ray,angle,col,veil);
    col=mix(col,polar,ngNight.y);
  }
  col+=.006*(hash(gl_FragCoord.xy)-.5);
  gl_FragColor=vec4(pow(clamp(col,0.,1.),vec3(2.2)),1.);
  #include <colorspace_fragment>
}
`
export const oceanFragment = `
${precipitation}
${rainRings}
uniform float time,day,reflecting,desert,storm,cavern,veil,visibility,shelter;
uniform vec4 ngStrike;
uniform vec3 ngBelow;
uniform vec4 ngNight;
uniform bool ngRefractBed;
uniform vec3 hazeColor;
#ifdef LOW_CUP
uniform vec2 pocket;
#endif
uniform vec3 sun,deep,shallow,horizon;
uniform vec2 wind,current;
uniform sampler2D reflection,ngWave,ngContact,ngShoreMap,ngCliff,ngRefract;
uniform vec4 ngShore;
uniform vec4 ngPlan;
uniform float ngLantern;
varying vec3 world;
varying vec4 projectPos;
varying vec2 tilt;
${fineNoise}
${panorama}
void main(){
  #ifdef LOW_CUP
    if(distance(world.xz,pocket)<${CUP}) discard;
  #endif
  vec3 eye=cameraPosition-world;
  float dist=length(eye);
  eye=normalize(eye);
  vec2 p=world.xz;
  vec3 mask=texture2D(ngContact,(p+ngPlan.xy)*ngPlan.zw).rgb;
  vec3 color;
  if(desert>.5){
    vec4 grit=texture2D(ngWave,p*.063);
    float dune=sin(29.*world.z+7.*world.x+grit.r*5.+texture2D(ngWave,p*.012).x*9.);
    color=mix(deep,shallow,.17+.43*grit.b+.27*grit.r+.042*dune+.14*hash(floor(world.xz*155.)));
    color*=1.-.4*mask.b;
    color*=.37+.73*day;
  } else {
    float speed=length(wind);
    // The lee shore suppresses the long swell. Short ripples continue to
    // travel downwind, so a reflected lamp breaks into moving slivers.
    float lee=shelter*(1.-.5*storm);
    vec2 a=p-current*(.029*time+.041*sin(.46*time));
    vec4 tide=texture2D(ngWave,a*.011+time*vec2(.004,.003));
    vec2 swell=texture2D(ngWave,a*vec2(.055,.122)+vec2(.019,-.023)*time+.011*tide.xy).xy;
    vec2 crossSea=texture2D(ngWave,a*vec2(.152,.221)+vec2(-.031,.057)*time+.039*swell.yx).zw;
    vec2 capillary=texture2D(ngWave,p*.61+vec2(.059,.097)*time+.041*crossSea).xy;
    float amp=(.091+.017*min(speed,7.)+storm*.09)*(1.-.41*cavern);
    vec2 slope=(swell-.5)*vec2(.79,1.66)+(crossSea-.5)*1.12+(capillary-.5)*.81;
    slope+=(tide.xw-.5)*.84;
    slope*=1.-.63*lee;
    vec2 heading=current/max(.2,length(current));
    float ripple=dot(p,heading)*34.-time*(2.43+length(current)*.79)+8.*swell.g+4.*crossSea.g;
    float resolved=1.-smoothstep(.76,3.8,fwidth(ripple));
    slope+=heading*sin(ripple)*resolved*lee*(.027+.124*capillary.r);
    float pixel=length(fwidth(p));
    vec4 drops=vec4(0.);
    if(ngRainRings>0. && pixel<.026){
      drops=rainOnWater(p,time,pixel)*receivesWeather(world);
      slope+=.54*drops.xy;
    }
    // The impact lives in world space. Wave normals perturb both the actual
    // reflection and the light fallback, even while the shot clock is held.
    float strikeTime=ngStrike.z;
    float froth=0.;
    if(strikeTime>=0.){
      vec2 delta=p-ngStrike.xy;
      float radius=length(delta);
      float front=.048+(.71+.52*ngStrike.w)*strikeTime;
      float lag=front-radius+.021*(capillary.r-.5);
      float env=smoothstep(-.052,.035,lag)*(1.-smoothstep(.045,.34+.21*strikeTime,lag))
        *(1.-smoothstep(.13,1.28,strikeTime))*(.62+ngStrike.w);
      float phase=lag*48./(1.+.45*strikeTime);
      slope+=delta/max(.052,radius)*env*(cos(phase)+.36*cos(phase*1.56))*1.22;
      froth=env*pow(max(0.,sin(phase)),5.)*(.23+.46*capillary.r);
      froth+=(1.-smoothstep(.01,.08+.29*strikeTime,radius))*(1.-smoothstep(.04,.54,strikeTime))*(.62+.46*crossSea.r);
    }
    vec3 normal=normalize(vec3(slope.x*amp+tilt.x,1.,slope.y*amp+tilt.y));
    vec3 ray=reflect(-eye,normal);
    float fres=pow(max(0.,1.-max(0.,dot(eye,normal))),3.);
    vec3 base=mix(deep,shallow,clamp(tide.b*.92+.21*tide.r-.14+.28*slope.y,0.,1.));
    // When looking down over a long fairway, resolve broad underwater
    // shelves rather than magnifying the repeating small wave pattern.
    if(cameraPosition.y>22.){
      float aerial=smoothstep(22.,93.,cameraPosition.y)*smoothstep(.085,.51,eye.y);
      vec2 atoll=p*mat2(.0016,-.00145,.00145,.0016);
      vec2 curl=texture2D(ngWave,atoll*.381).rb-.5;
      vec3 shelf=texture2D(ngWave,atoll+curl*.076).rgb;
      float bed=clamp(.24+.73*(shelf.g-.46)+.41*(shelf.r-.42)+.081*slope.y,.03,.87);
      base=mix(base,mix(deep,shallow,bed),aerial*.92);
    }
    base*=.43+.75*day;
    vec3 reflected=mix(horizon,vec3(.18,.32,.52),sqrt(abs(ray.y)))*(.3+.81*day);
    if(reflecting<.5 && ray.y>0. && cavern<.5) {
      // The light-weight path still reflects the same sky when the
      // second render of the buildings and hills is disabled.
      vec3 ambient=ngSkyDisplay(ngRadiance(ray,sun,2.2+amp*4.));
      vec3 tint=mix(vec3(1.,.51,.49),vec3(.74,.87,1.),smoothstep(.19,.84,day));
      reflected=mix(reflected,ambient*tint*(.38+.72*day),
        .81*smoothstep(.0,.116,ray.y)*(1.-storm*.83)*(1.-ngNight.y));
    }
    if(reflecting>.5&&projectPos.w>.025){
      vec2 screen=projectPos.xy/projectPos.w*.5+.5;
      vec2 shift=(slope+tilt*5.)*vec2(.029,.119)*(.82+amp*3.)*(1.-.57*smoothstep(8.,45.,dist));
      vec2 uv=screen+shift;
      vec2 edge=min(vec2(1.)-uv,uv);
      float visible=smoothstep(.0,.053,min(edge.x,edge.y));
      vec3 mirror=texture2D(reflection,clamp(uv,.002,.998)).rgb;
      reflected=mix(reflected,pow(max(mirror,vec3(0.)),vec3(.4545)),visible);
    }
    float strength=smoothstep(.04,.32,day)*(1.-storm*.85)*(1.-cavern);
    float separation=length(ray.xz-sun.xz);
    float flash=pow(max(.0,dot(ray,sun)),1680.);
    float streak=exp(-19.*separation)*max(0.,1.-abs(ray.y-sun.y)*2.65);
    float lagoon=clamp(.19+.28*tide.r-.25*fres+.41*mask.b,0.,.53);
    vec3 sunlit=mix(vec3(.83,.78,.94),vec3(.95,1.14,1.08),smoothstep(.06,.68,day));
    base=mix(base,base*sunlit+vec3(.0,.075,.061)*day,lagoon);
    float mirrorWeight=mix(.23+.69*fres,.37+.54*sqrt(fres),lee*reflecting);
    color=mix(base,reflected,mirrorWeight);
    strength*=1.-ngNight.y;
    float facets=smoothstep(.22,.6,capillary.r+.56*(crossSea.g-.5));
    color+=vec3(1.,.52,.173)*streak*strength*(.23+.72*facets)*(1.-.27*lee);
    color+=vec3(.38,.57,.928)*ngNight.y*ngNight.w*(.423*streak+flash+.12*pow(max(0.,dot(ray,sun)),129.))*(1.-veil);
    color+=vec3(1.,.78,.44)*strength*facets*(flash*2.7+.34*pow(max(0.,dot(ray,sun)),140.));
    float glitter=pow(max(0.,dot(ray,sun)),376.);
    float spark=smoothstep(.04,.31,capillary.x*crossSea.y);
    color+=vec3(.96,.91,.67)*glitter*strength*.45*spark;
    float foam=smoothstep(.54,.91,abs(slope.y))*(.2+.49*storm);
    color=mix(color,vec3(.91,.973,.959),foam);
    vec2 along=(p-ngShore.xy)*ngShore.z;
    float extent=max(abs(along.x),abs(along.y));
    if(ngShore.z>0.&&extent<.49){
      vec2 uv=along+.5;
      float limits=1.-smoothstep(.413,.49,extent);
      vec2 swellUv=uv+ngShore.z*((swell-.5)*.24+(crossSea-.5)*.156+(tide.xy-.5)*.1);
      vec2 rim=textureLod(ngShoreMap,swellUv,max(0.,ngShore.w-.22)).rg;
      vec2 roll=textureLod(ngShoreMap,swellUv,max(0.,ngShore.w+1.79)).rg;
      vec2 near=textureLod(ngShoreMap,uv,max(0.,ngShore.w+3.12)).rg;
      // Refract the view onto the real submerged silhouette and a
      // sediment shelf outside it. Colour attenuation increases with
      // path length. Keep the sky and sun at grazing angles.
      if(visibility>.01 && dist<44. && eye.y>.054) {
        float clear=visibility*(1.-.84*storm)*limits*smoothstep(.054,.46,eye.y)*(1.-smoothstep(25.,44.,dist));
        if(!ngRefractBed) {
          // A single lookup is enough to keep the travelling light on
          // tablets. The full refracted floor is reserved for High.
          float rays=texture2D(ngRefract,p/5.1+vec2(.019,-.023)*time+.033*crossSea+.041*slope).r;
          color+=vec3(.043,.124,.119)*clear*(.06+.94*day)*(1.-fres)*clamp(rays*7.5-.78,-.42,2.1);
        } else {
          vec3 transmitted=refract(-eye,normal,1./1.333);
          float flight=1./max(.32,-transmitted.y);
          vec2 shift=transmitted.xz*flight;
          float shoal=textureLod(ngShoreMap,uv,max(.0,ngShore.w+4.66)).b;
          float shell=textureLod(ngShoreMap,uv,max(.0,ngShore.w+1.48)).b;
          float basin=texture2D(ngWave,p*.016).b;
          float depth=clamp(2.38+1.26*(basin-.5)-3.05*shoal-1.11*shell,.14,3.21);
          vec2 q=uv+shift*depth*ngShore.z;
          float ledge=textureLod(ngShoreMap,q,max(.0,ngShore.w+.26)).b;
          depth=mix(depth,min(depth,1.8-1.74*ledge),.61);
          vec2 bed=p+shift*depth;
          vec4 sand=texture2D(ngWave,bed*.041);
          vec2 fluxUv=bed+vec2(.11,-.26)*depth+.52*(sand.rg-.5);
          vec3 pebble=texture2D(ngCliff,fluxUv*.72).rgb;
          float ripples=sin(bed.y*18.-bed.x*8.+sand.g*9.+sand.z*4.);
          float reef=smoothstep(.41,.70,sand.r*.46+sand.z*.25+.16*pebble.r+.15*sand.b+.34*ledge);
          float shellGrain=smoothstep(.18,.56,pebble.g);
          vec3 limestone=mix(vec3(.63,.77,.71),vec3(.99,.88,.68),shellGrain);
          vec3 turquoise=vec3(.14,.335,.244)+pebble*vec3(.45,.44,.28);
          vec3 bottom=mix(limestone*(.96+.047*ripples),turquoise,reef);
          vec3 filterRGB=exp(-vec3(1.33,.435,.346)*max(.23,depth+.53-1.35*shoal)*flight);
          vec3 daylight=mix(vec3(.073,.112,.184),vec3(1.16,1.17,1.09),smoothstep(.0,.76,day));
          float first=texture2D(ngRefract,fluxUv/5.1+vec2(.019,-.023)*time+.04*crossSea).r;
          float second=texture2D(ngRefract,fluxUv/3.7+vec2(-.031,.057)*time+.036*swell).g;
          float flux=max(-.6,7.5*(first*.59+second*.41)-1.);
          vec3 lit=daylight*bottom*(.9+.43*flux);
          lit*=1.-mask.b*.5;
          vec3 through=mix(color,lit,filterRGB);
          through+=vec3(.0,.078,.081)*(.32+day)*clamp(shoal*3.1,.0,1.)*(1.-reef*.67);
          color=mix(color,through,clear*(1.-fres)*(.70-.21*cavern));
        }
      }
      float breaker=clamp(2.07*rim.x+.54*rim.y+1.22*roll.x,0.,1.);
      float undertow=clamp(1.48*near.y+.99*roll.x,0.,1.)*limits;
      vec3 foamBed=texture2D(ngWave,p*.973+slope*.174+vec2(.095,-.038)*time).rgb;
      float drift=.5+.5*sin(p.y*3.817+p.x*1.294+2.32*time+tide.z*6.28);
      float bubbles=smoothstep(.33,.72,.56*foamBed.x+.17*capillary.x+.27*crossSea.x+.18*breaker);
      float lace=smoothstep(.21,.6,abs(foamBed.z-.47)+.4*crossSea.y);
      float wake=breaker*(.18+.82*bubbles)*(.41+.44*drift+.4*storm);
      wake+=lace*undertow*.26*drift;
      // Break a continuous white rim into thin, travelling wash and
      // broken flecks. Solidity alone is not a permanent line of foam.
      wake*=.57+.43*lace+.18*smoothstep(.12,.42,abs(foamBed.x-foamBed.y));
      color+=undertow*vec3(.039,.133,.079)*(.19+.81*day)*(1.-fres);
      color*=1.-.24*rim.x*limits;
      color=mix(color,mix(vec3(.33,.4,.52),vec3(.9,.985,.965),day)*(.68+.56*foamBed.g),limits*min(.89,wake)*(1.-.85*lee));
    }
    if(cavern>.5){
      vec2 caustic=p*.34+.13*slope;
      float lattice=.0;
      for(int k=0;k<3;k++){
        caustic=mat2(.756,-.898,.898,.756)*caustic;
        lattice+=sin(5.*caustic.x+.46*time+sin(2.6*caustic.y+time*.391));
      }
      float light=.18+.49*exp(-7.91*abs(lattice));
      color+=light*vec3(.09,.64,.59)*(.35+day)*(.54+tide.b)*(1.-fres);
    }
    if(strikeTime>=0.){
      // A refracted glimpse of the ball is lost as it descends. Only
      // underwater points contribute, so the real mesh crosses the surface.
      float submerged=world.y-ngBelow.y;
      if(submerged>0.&&submerged<.29){
        vec3 rayIn=refract(-eye,normal,.7519);
        vec2 bottom=p+rayIn.xz*submerged/max(.2,-rayIn.y);
        float sphere=1.-smoothstep(.021,.065+submerged*.036,distance(bottom,ngBelow.xz));
        color=mix(color,vec3(.69,.92,.89),sphere*(1.-fres)*.72*(1.-smoothstep(.015,.29,submerged)));
      }
      color=mix(color,vec3(.88,.996,1.)*(.51+.57*day),min(.91,froth));
    }
    color*=1.-.39*mask.b;
    color+=vec3(.12,.21,.25)*(drops.z+1.4*drops.w);
    color+=vec3(.47,.185,.049)*ngLantern*mask.g*max(.01,.65+slope.y);
  }
  vec3 horizonTint=mix(horizon*(.44+.68*day),vec3(.153,.215,.347),ngNight.y);
  // A distant surface straight below a survey camera is not the horizon.
  // Fade at grazing angles, retaining the lagoon colour under the course.
  float grazing=1.-.94*smoothstep(.096,.49,eye.y);
  color=mix(color,horizonTint,smoothstep(42.,148.,dist)*grazing*(.75+.25*ngNight.y));
  color=mix(color,hazeColor,veil*smoothstep(8.,49.,dist)*mix(.19,1.,grazing));
  gl_FragColor=vec4(pow(clamp(color,0.,1.),vec3(2.2)),1.);
  #include <colorspace_fragment>
}
`
