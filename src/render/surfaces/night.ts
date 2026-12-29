/** Celestial coordinates stay fixed on the sphere when looking around.
 * The shader is shared by the main scene and the reflection camera. */
export const nightSky = `
uniform vec4 ngNight;
float starlight(vec2 chart,float n,float threshold,float width) {
  vec2 id=floor(chart*n);
  vec2 local=fract(chart*n)-.5;
  float amplitude=hash(id);
  vec2 pt=vec2(hash(id+vec2(23.,7.)),hash(id+vec2(17.,259.)))-.5;
  float r=length(local-pt*.63);
  float mask=smoothstep(threshold,1.,amplitude);
  float footprint=clamp(length(fwidth(chart))*n,.015,.356);
  float weight=width+.266*footprint;
  float radius=1.-smoothstep(.0,weight,r);
  float flare=max(0.,1.-r*4.3);
  return mask*(radius*width/weight+.091*flare*flare);
}
// Curtain foot is bright and sharp. Upper oxygen emission is dimmer
// and more diffuse. Wavy folds are driven by the recorded clock.
vec3 curtain(vec2 arc,float t,float drift,float offset){
  float u=arc.x+offset;
  float wave=.31*t+.084*drift;
  float curve=.158+.041*cos(7.*u+wave)+.073*sin(3.*u-.65*wave);
  curve+=.021*cos(u*18.-.3*wave+1.83*cos(4.*u+.81*wave));
  float d=arc.y-curve;
  float roll=u+.147*sin(5.*u+.71*wave)+.147*max(0.,d);
  // Four, fifteen and forty-six full periods across a full orbit.
  vec2 grid=vec2(roll*.636619772-.016*t,wave*.031+d*.068);
  vec4 sheet=texture2D(ngWave,grid);
  float pole=texture2D(ngWave,grid*vec2(3.75,.545)).g;
  float detail=texture2D(ngWave,grid*vec2(11.5,.312)).b;
  float bead=.098+pole*.456+sheet.a*.457+.275*detail;
  float fold=smoothstep(.23,.72,sheet.g+.22*(sheet.b-.5));
  float fade=smoothstep(-.05,.008,d)*exp(-9.45*abs(d));
  float slash=exp(-141.*abs(d));
  float corona=smoothstep(-.126,.031,d)*exp(-7.8*abs(d));
  float gate=clamp(.534+.16*sin(2.*u+wave)+.334*sin(u+offset-wave),.18,1.);
  vec3 mint=mix(vec3(.035,.836,.482),vec3(.351,1.,.327),fold);
  vec3 violet=vec3(.584,.216,.773)*corona;
  return gate*(bead*fold*(fade+.423*slash)*mint+violet*.36+.062*fade*mint);
}
float meteorTrail(vec2 arc,float clock,float offset){
  float stepNo=floor(clock);
  float t=fract(clock);
  float slope=.284+.36*hash(vec2(stepNo,9.37));
  float direction=offset>.0?1.:-1.;
  vec2 start=vec2(-.024+.841*(hash(vec2(14.,stepNo))-.5)-.27*direction,.184+.169*hash(vec2(stepNo,17.)));
  vec2 travel=normalize(vec2(direction,-slope));
  vec2 rel=arc-start;
  float lengthwise=dot(rel,travel);
  float perp=abs(dot(rel,vec2(-travel.y,travel.x)));
  float remainder=t*2.35-lengthwise;
  float gap=abs(remainder);
  float width=min(.017,.00039+.49*fwidth(perp));
  float streak=(1.-smoothstep(0.,width,perp))*smoothstep(-.012,.003,remainder)*exp(-13.1*gap);
  float head=exp(-336.*length(vec2(gap,perp)));
  return (streak+head)*smoothstep(.0,.034,t)*(1.-smoothstep(.192,.347,t));
}
vec3 skyAtNight(vec3 ray,float angle,vec3 dusk,float mist){
  vec3 right=normalize(vec3(-sun.z,0.,sun.x));
  vec3 up=cross(right,sun);
  vec2 arc=vec2(atan(dot(ray,right),dot(ray.xz,sun.xz)),angle);
  // A continuous chart at the back seam, including the mirror pass.
  vec2 starUv=vec2(atan(ray.x,-ray.z)*.15915494,angle*.15915494);
  float height=smoothstep(.008,.188,ray.y);
  vec3 result=mix(vec3(.153,.215,.347),vec3(.018,.035,.126),smoothstep(.0,.347,ray.y));
  vec3 clouds=texture2D(ngWave,ray.xy*.4+ray.z*.224+vec2(time*.00074,.05)).rgb;
  float stream=abs(dot(ray,normalize(vec3(.73,.638,.19)))+clouds.y*.184);
  float dust=texture2D(ngWave,ray.xy*.976+ray.z*.744).g;
  float galaxy=exp(-7.41*stream)*max(.0,.63+clouds.r-dust*.84);
  result+=vec3(.162,.14,.212)*galaxy*height;
  float stars=starlight(starUv,327.,.922,.054)+.538*starlight(starUv.yx,512.,.816,.072);
  result+=stars*height*vec3(1.,.953,1.);
  if(ngNight.x>1.5&&ngNight.x<2.5) {
    // Give the second sheet a higher altitude. From a low tee the
    // horizon can be hidden behind the overpass or the basalt pillars.
    vec3 low=curtain(arc,time,wind.x,.091);
    vec3 high=curtain(arc+vec2(.21,-.194),time,-wind.y,1.971);
    vec3 glow=low*1.12+high*.91;
    result+=glow*smoothstep(.018,.121,ray.y)*(1.-smoothstep(.531,.968,ray.y));
  } else if(ngNight.x>2.5) {
    float wake=meteorTrail(arc,time*.382,1.)+meteorTrail(arc,time*.291+.474,-1.);
    result+=vec3(.732,.896,1.)*wake*smoothstep(.024,.135,ray.y);
  }
  float d=length(ray-sun);
  result+=vec3(.349,.475,.734)*ngNight.w*(.294*exp(-7.7*d)+.167*exp(-38.*d));
  float radius=.01932;
  float fw=clamp(fwidth(d),.00009,.0082);
  if(d<radius+.009){
    vec2 disc=vec2(dot(ray,right),dot(ray,up))/radius;
    float phase=ngNight.z*6.28318530718;
    vec3 light=vec3(sin(phase),.0,-cos(phase));
    vec3 normal=vec3(disc,sqrt(max(.0,1.-dot(disc,disc))));
    float lamp=smoothstep(-.064,.122,dot(light,normal));
    float grey=texture2D(ngWave,disc*.091+vec2(.372,.364)).g;
    float crater=texture2D(ngWave,disc*.113+.946).b;
    float maria=smoothstep(.376,.566,grey*.61+crater*.39);
    vec3 moon=mix(vec3(.113,.173,.241),vec3(.976,.971,.947),lamp)*(.667+.241*maria+.198*grey+.047*crater);
    result=mix(result,moon,1.-smoothstep(radius-fw,radius+fw,d));
  }
  result+=.048*(clouds.g-.37);
  // A low bank of snow or sea fog can veil the horizon while leaving
  // gaps overhead. Keep both celestial and reflected views identical.
  float bank=mix(.79,.194,smoothstep(.075,.385,ray.y));
  return mix(result,dusk*.8,bank*mist);
}
`
