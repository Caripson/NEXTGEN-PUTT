/** The photograph is cross-polarised. Keep its long growth rings in local
 * board space while the surface reflection moves with the player's eye.
 * The two species have very different median luminance and pore contrast. */
export const woodMap = `
uniform sampler2D ngTimber;
uniform float ngCedar;
float growth(vec2 st) {
  vec3 fibres=texture2D(ngTimber,st).rgb;
  float signal=dot(fibres,vec3(.265,.641,.094));
  return clamp((signal-mix(.403,.263,ngCedar))*mix(4.1,5.9,ngCedar),-.8,1.);
}
`

export const rail = `
  // Sample continuously around the rolled nosing. Wider earlywood soaks
  // up stain. Dense latewood stands slightly proud of the surface.
  vec2 coords=vec2(vNgLocal.z,vNgLocal.y+.89*vNgLocal.x);
  float annual=growth(coords*vec2(.78,1.67));
  float pore=growth(coords*vec2(1.48,3.54)+vec2(.277,.613));
  vec3 weather=texture2D(ngWave,coords*vec2(.34,1.72)).rgb;
  float face=smoothstep(.04,.91,dn.y);
  float varnish=smoothstep(.22,.73,weather.g+.23*annual-.11*pore);
  float dampness=max(rainFilm,ngMoisture)*(.36+.64*face);
  float streak=.89*annual+.32*pore+.35*(weather.b-.5);
  vec3 dye=mix(vec3(.94,.73,.60),vec3(1.17,1.13,1.08),smoothstep(-.39,.48,streak));
  dye*=mix(vec3(1.),vec3(1.42,.84,.64),ngCedar);
  diffuseColor.rgb*=dye*max(.16,1.01+streak)*(1.-.17*dampness);
  // Sun bleaching and minute wear peak on the exposed roundovers.
  float wear=smoothstep(.28,.65,weather.b+.29*pore)*4.*face*(1.-face);
  diffuseColor.rgb*=1.+wear*vec3(.39,.61,.8);
  relief=(.00028+.00031*face)*streak+.00044*weather.r;
  sheen=(.12+.66*dampness)*(.46+.96*varnish)*(1.-.48*wear);
  #ifdef NG_POLISHED
    float beads=texture2D(ngWave,coords*vec2(4.81,5.63)).b;
    float droplets=smoothstep(.67,.89,beads)*face*dampness;
    droplets*=1.-smoothstep(.004,.012,length(fwidth(coords)));
    relief+=.00117*droplets;
    sheen+=.38*droplets;
  #endif
`

export const joinery = `
  vec2 timberUV=uv;
  #ifdef NG_INSTANCE
    timberUV=vNgLocal.xy;
  #endif
  float annual=growth(timberUV*vec2(.71,1.48));
  float wear=texture2D(ngWave,timberUV*vec2(.64,1.84)).g;
  float dampness=ngMoisture*smoothstep(.16,.71,wear+.18*annual);
  diffuseColor.rgb*=max(.15,1.+.87*annual+.53*(wear-.51))*(1.-.17*dampness);
  diffuseColor.rgb*=mix(vec3(1.),vec3(1.32,.93,.78),ngCedar);
  relief=.00057*annual+.00082*wear;
  sheen=.11+.41*dampness;
`

// A very thin clear layer over the stain, with its own, gentler normal.
// Its sun streak follows the curved lip and disappears beneath a shadow.
export const lacquer = `
  vec3 finishNormal=normalize(mix(wn,dn,.48));
  vec3 reflectedSun=reflect(-viewDir,finishNormal);
  float lip=max(0.,dot(finishNormal,vec3(0.,1.,0.)));
  float edge=4.*lip*(1.-lip);
  float front=max(0.,dot(finishNormal,viewDir));
  float glint=pow(max(0.,dot(reflectedSun,ngSun)),94.);
  float skyLight=smoothstep(.0,.54,ngDay);
  float fresnel=.026+.974*pow(1.-front,5.);
  float film=ngCedar*(.41+.62*sheen);
  // Warm indirect light returned by the surrounding wood and canopy.
  outgoingLight+=diffuseColor.rgb*vec3(.42,.28,.22)*film*skyLight;
  outgoingLight+=vec3(1.,.51,.19)*film*skyLight*(.127*fresnel+.108*edge);
  outgoingLight+=vec3(1.,.74,.44)*skyLight*exposure*sunlight*edge*sheen*.32;
  outgoingLight+=vec3(1.,.83,.56)*sheen*sunlight*exposure*glint*(.61+film);
`
