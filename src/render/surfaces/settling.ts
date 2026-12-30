import { coverGLSL } from '../particles/cover'
import { HZ } from '../../simulation/world'
import { refillSeconds } from './tracks'

/** The upper deck shelters the lower lane, including the trim. */
export const precipitation = `
  ${coverGLSL}
  uniform float ngDeposit, ngAccumulation;
  float receivesWeather(vec3 at) {
    // Tolerate the height difference between the centre of one texel
    // and a fragment on a slope. An upper lane shelters a lower lane.
    return 1.-smoothstep(.082,.218,topAt(at.xz)-at.y);
  }
  vec3 powderTint(float flake) {
    return ngDeposit>0. ? mix(vec3(.48,.601,.735),vec3(.85,.919,.998),flake)
                        : mix(vec3(.49,.287,.145),vec3(.91,.67,.316),flake);
  }
`
export const furrows = `
  uniform sampler2D ngSnowMap;
  uniform vec2 ngSnowWind;
  uniform vec4 ngSnowGrid;
  float pressureAt(ivec2 cell) {
    vec4 mark=texelFetch(ngSnowMap,cell,0);
    float time=dot(mark.rgb,vec3(1.,256.,65536.))*(255./${HZ.toFixed(1)});
    return mark.a*clamp(1.-(ngSnowGrid.w-time)/${refillSeconds.toFixed(1)},0.,1.);
  }
  float furrow(vec2 p){
    if(ngSnowGrid.z<=0.)return 0.;
    // Interpolate pressure *after* aging each sample. Filtering the
    // timestamp itself produces a hard edge around old and new marks.
    vec2 uv=clamp((p-ngSnowGrid.xy)*ngSnowGrid.z-.5,vec2(0.),vec2(textureSize(ngSnowMap,0)-2));
    ivec2 c=ivec2(uv);
    vec2 f=fract(uv);
    return mix(mix(pressureAt(c),pressureAt(c+ivec2(1,0)),f.x),
               mix(pressureAt(c+ivec2(0,1)),pressureAt(c+ivec2(1,1)),f.x),f.y);
  }
`

export const edges = `
  if(ngDeposit>0. && mat<4.5){
    // Streaks of powder build out from the rails. Sweep across the
    // lane in the prevailing wind, independent of animated gusts.
    vec3 patchNoise=texture2D(ngWave,p*.66).rgb;
    float grainNoise=texture2D(ngWave,p*3.4).g;
    vec2 drift=ngSnowWind;
    vec2 windUV=vec2(dot(p,drift)*.27,dot(p,vec2(-drift.y,drift.x))*1.41);
    float wisp=texture2D(ngWave,windUV+.14*patchNoise.rg).b;
    float frost=.40*patchNoise.g+.22*patchNoise.b+.22*wisp+.16*grainNoise;
    float shelter=receivesWeather(ngPos);
    float bank=smoothstep(.02,.47,mask.r);
    float mass=ngAccumulation*.50+.34*bank+1.6*(frost-.5);
    float dusting=smoothstep(.015,.515,mass);
    float keepClear=(mouth?smoothstep(.17,.37,r):1.)*smoothstep(.059,.14,band);
    float loose=(.066+.21*ngAccumulation+.65*dusting)*keepClear*shelter;
    // Leave the hue of rough and sand readable through the snow.
    if(mat>2.5)loose*=.46;
    float pressure=furrow(p)*(1.-smoothstep(.018,.074,footprint));
    float cut=smoothstep(.24,.91,pressure);
    float lip=smoothstep(.035,.36,pressure)*(1.-smoothstep(.36,.63,pressure));
    float amount=loose*(1.-cut*.91);
    float crystal=grain(floor(p*411.))-.5;
    crystal*=1.-smoothstep(.0012,.004,footprint);
    vec3 snow=powderTint(grainNoise)*(.81+.30*wisp+.19*crystal+.24*lip);
    base=mix(base,snow,amount);
    heightMM=mix(heightMM,1.37+3.45*frost+1.31*grainNoise+lip*2.,amount);
    shimmer=mix(shimmer,.052+.073*grainNoise,amount);
    gloss=mix(gloss,.85,amount);
  }
  #ifdef NG_POLISH
    if(ngDeposit<0. && mat<4.5 && mask.r>.026){
      vec3 patchNoise=texture2D(ngWave,p*.66).rgb;
      float grainNoise=texture2D(ngWave,p*3.4).g;
      float lump=.54*patchNoise.g+.28*patchNoise.b+.18*grainNoise;
      float cover=smoothstep(.147,.501,mask.r+.58*(lump-.412));
      float keepClear=smoothstep(.36,.65,r)*smoothstep(.12,.22,band);
      float depth=cover*keepClear*receivesWeather(ngPos);
      float amount=depth*.42*abs(ngDeposit);
      // The occasional sugar crystal catches the sun at low angles.
      base=mix(base,powderTint(grainNoise),amount);
      heightMM=mix(heightMM,1.93+1.48*grainNoise,amount);
      shimmer*=1.-amount;
      gloss=mix(gloss,.89,amount);
    }
  #endif
`
export const caps = `
  if(ngDeposit!=0. && dn.y>.37) {
    vec3 veil=texture2D(ngWave,p.xz*.76).rgb;
    float sugar=texture2D(ngWave,p.xz*4.77).r;
    float crest=smoothstep(.45,.87,dn.y+.26*(veil.b-.5));
    float clump=smoothstep(.19,.62,veil.g*.52+veil.b*.28+sugar*.2);
    float coat=crest*receivesWeather(p)*(.34+.66*clump)*abs(ngDeposit);
    coat*=ngDeposit>0.?.57+.397*ngAccumulation:.26;
    diffuseColor.rgb=mix(diffuseColor.rgb,powderTint(sugar),coat);
    relief+=coat*(.0012+.002*veil.r+.0011*sugar);
    sheen*=1.-coat*.81;
  }
`
