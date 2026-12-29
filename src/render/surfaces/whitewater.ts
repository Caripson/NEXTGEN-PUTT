/** NEXTGEN PUTT · Created by Johan Caripson
 * Distance along the water is expressed in seconds of free fall. Each
 * ribbon therefore carries the same parcel of foam from crest to impact. */
export const riverVaryings = 'varying vec4 vNgFlow,vNgJet;\n'
export const riverInput = 'attribute vec4 flow,jet;uniform float ngClock;uniform vec2 ngGust;\n'
export const riverMotion = `
  vNgFlow=flow;
  vNgJet=jet;
  if(flow.w>0.){
    float u=clamp(flow.z,0.,1.);
    float t=flow.y-ngClock;
    float curl=sin(7.5*t+jet.y*29.+flow.x*3.1)+.46*sin(13.*t+jet.y*14.+flow.x*10.);
    // The finer strands break away further downwind. Wind displacement
    // starts from zero at the ledge and is bounded on very tall falls.
    float fall=u*u;
    vec2 wind=ngGust*jet.z*(.32+.41*fall)*min(3.,flow.y*flow.y);
    transformed.xz+=wind+jet.w*u*(.004+.008*u)*vec2(curl,cos(t*6.28+jet.y*17.));
  }else{
    float swell=max(0.,1.-1.4*flow.x*flow.x-3.8*flow.y*flow.y);
    transformed.y+=swell*.005*jet.w*sin(ngClock*7.4+flow.x*24.+flow.y*11.);
  }
`

export const whiteWater = `{
  vec2 sheet=vNgFlow.xy;
  float drop=clamp(vNgFlow.z,0.,1.);
  float strength=vNgFlow.w;
  float size=vNgJet.w;
  vec3 water=diffuseColor.rgb;
  if(strength<0.){
    // Receding aerated eddies sit around a narrow, permanently white boil.
    // The far side of the pool runs back towards the impact point.
    vec2 local=sheet;
    vec2 m=local*vec2(.445,.251)*size;
    float age=ngClock;
    vec2 current=vec2(.073,.163)*age;
    vec3 warp=texture2D(ngWave,m*.115-current*.19).rgb-.5;
    float r=length(local*vec2(.846,1.31)+warp.xy*.132);
    float d=length(vec2(max(0.,abs(local.x)-.382)*1.12,local.y)+warp.yz*.087);
    vec2 dir=local/max(length(local),.093);
    vec3 eddies=texture2D(ngWave,m*.42-dir*.084*age+warp.xy*.105).rgb;
    // The small ripples radiate from a swept line of impacts.
    float ring=sin(47.*d-age*6.1+warp.z*1.72);
    float line=smoothstep(.55,.95,ring)*smoothstep(.19,.42,d);
    float bubbles=smoothstep(.37,.84,.42*eddies.r+.58*eddies.g+warp.y*.21);
    float dense=1.-smoothstep(.11,.41,d+warp.y*.18);
    float churn=1.-smoothstep(.16,.76,d+.19*warp.x);
    float edge=1.-smoothstep(.72,.987,length(local)+.145*warp.x);
    float cap=min(1.,dense*.76+churn*bubbles+line*.39);
    float reflectivity=pow(1.-abs(dot(normalize(cameraPosition-p),dn)),3.);
    vec3 deep=mix(vec3(.021,.107,.116),water,.26+.36*reflectivity);
    diffuseColor.rgb=mix(deep,vec3(.864,.966,.985),cap);
    diffuseColor.a*=edge*clamp(.17+cap*.86+churn*.32+.31*line,0.,1.);
    totalEmissiveRadiance+=vec3(.31,.43,.475)*cap*(.39+.65*ngDay);
    relief=.017*eddies.r+.008*ring+.028*churn;
    sheen=.58+.34*line;
  }else{
    float u=sheet.x;
    float clock=sheet.y-ngClock;
    // Slowly rolling lobes carry the fast, narrow white streaks. Continuous
    // noise disrupts the edges so separate jets never read as straight lines.
    vec2 st=vec2(u,clock);
    vec3 fold=texture2D(ngWave,st*vec2(.187,.329)+vNgJet.y*.194).rgb-.5;
    vec2 ripple=vec2(fold.x*.114,fold.z*.038);
    vec3 strand=texture2D(ngWave,st*vec2(.753,.881)+ripple).rgb;
    vec3 froth=texture2D(ngWave,st*vec2(1.87,2.1)+strand.xy*.031+ripple).rgb;
    vec2 clumps=texture2D(ngWave,vec2(u*.88,clock*5.48)+fold.xy*.117).gr;
    float broken=smoothstep(.14,.81,drop);
    float shear=abs(vNgJet.x+.37*fold.y+.47*broken*(strand.b-.5));
    float edge=1.-smoothstep(.164+.144*(1.-broken),1.+.14*broken,shear);
    float clots=clumps.g-.5 + .31*(clumps.r-.5);
    float dense=clamp(.187+strength*.735+fold.r*1.38+.71*(strand.g-.49)+clots*broken*1.17,.0,1.);
    float fractal=fold.y*.47+strand.r*.56+froth.b*.44;
    float lip=1.-smoothstep(.0,.228,abs(vNgFlow.z-.079));
    float cloud=smoothstep(.3,.96,drop)*.192+smoothstep(.82,1.,drop)*.29;
    float white=smoothstep(.28,.981,fractal+cloud+.073*lip+clots*.268);
    float ribbons=1.-.85*broken*smoothstep(.331,.737,.75*shear+.331-fractal*.47+.348*clots);
    float ray=abs(dot(normalize(cameraPosition-p),dn));
    float glint=smoothstep(.77,1.,strand.b+.43*fold.z)*(.25+.75*(1.-ray));
    float cover=edge*dense*max(.11,ribbons);
    diffuseColor.a*=clamp(cover*(.45+.53*white+.28*cloud)+.094*edge*glint,.0,.962);
    diffuseColor.rgb=mix(water*vec3(.13,.351,.424),vec3(.948,.984,1.),white);
    diffuseColor.rgb*=clamp(.917+.47*(froth.x-.5)+.46*clots,.43,1.24);
    totalEmissiveRadiance+=(vec3(.009,.051,.056)+vec3(.29,.391,.418)*white+.51*glint)*(.44+.67*ngDay);
    relief=.014*strand.g+.006*froth.r+.027*fold.x;
    sheen=.54;
  }
}`
