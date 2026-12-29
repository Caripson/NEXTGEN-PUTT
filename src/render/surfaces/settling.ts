import { coverGLSL } from '../particles/cover'

/** Powder can settle on the lip of a lane but never covers the putting
 * line. It is a finish only. Holes, grip and surface types stay legible. */
export const precipitation = `
  ${coverGLSL}
  uniform float ngDeposit;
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
export const edges = `
  #ifdef NG_POLISH
    if(ngDeposit!=0. && mat<4.5 && mask.r>.026){
      vec3 patchNoise=texture2D(ngWave,p*.66).rgb;
      float grainNoise=texture2D(ngWave,p*3.4).g;
      float lump=.54*patchNoise.g+.28*patchNoise.b+.18*grainNoise;
      float cover=smoothstep(.147,.501,mask.r+.58*(lump-.412));
      float keepClear=smoothstep(.36,.65,r)*smoothstep(.12,.22,band);
      float depth=cover*keepClear*receivesWeather(ngPos);
      float amount=depth*(ngDeposit>0.?.87:.42)*abs(ngDeposit);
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
    coat*=ngDeposit>0.?.967:.26;
    diffuseColor.rgb=mix(diffuseColor.rgb,powderTint(sugar),coat);
    relief+=coat*(.0012+.002*veil.r+.0011*sugar);
    sheen*=1.-coat*.81;
  }
`
