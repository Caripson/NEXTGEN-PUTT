/** The reveal is in pane coordinates. The curtain sits just behind the
 * glazing and the far wall shifts further as the player walks past. Keep
 * the reflected sky in world space even for a rotated or mirrored cabin. */
export const glazing = `
  vec3 incoming=normalize(p-cameraPosition);
  float rake=clamp(abs(dot(incoming,dn)),.01,1.);
  vec2 pane=vNgFacet.xy;
  float variant=fract(vNgFacet.z);
  vec2 slope=vec2(dot(incoming,cross(dn,vec3(0.,1.,0.))),incoming.y)/max(.29,rake);
  vec2 inside=pane+slope*.12;
  vec2 wall=pane+slope*.52;
  float timber=texture2D(ngTeak,wall.yx*vec2(.73,.81)).g;
  float upright=smoothstep(.03,.055,abs(fract(wall.x*1.41+variant)-.5));
  float shelf=smoothstep(.019,.046,abs(wall.y+.28));
  float cabin=smoothstep(.18,.4,diffuseColor.r-diffuseColor.b);
  vec3 room=vec3(.039,.022,.012)*(.37+timber)*upright*shelf;
  float fold=cos(inside.x*59.+.76*sin(5.*inside.y)+1.4*variant);
  float gather=.316+.063*sin(5.*inside.y+variant*6.)+.067*variant;
  float fabric=smoothstep(gather,gather+.027,abs(inside.x));
  float light=(.69+.22*fold+.093*sin(inside.x*32.));
  float innerShade=1.-.77*smoothstep(.4,.61,max(abs(inside.x),abs(inside.y)));
  vec3 drape=mix(vec3(.24,.175,.109),vec3(.118,.152,.168),variant)*light;
  vec3 interior=mix(room,drape,fabric)*innerShade;
  // A soft glow in the room remains visible through the sheer fabric.
  float bulb=1./(1.+6.*length(wall-vec2(variant-.5,-.21)));
  vec3 lamp=vec3(1.,.431,.138)*(.52+.92*bulb)*mix(.7,1.43,cabin);
  lamp*=mix(.67+bulb,light,fabric)*(.74+.34*variant);

  // Slightly bowed panes break up reflected cloud and shoreline contours.
  vec3 weather=texture2D(ngWave,uv*.45).rgb;
  vec2 warp=.019*(weather.gb-.5)+.011*pane;
  vec3 warped=normalize(dn+warp.x*cross(dn,vec3(0.,1.,0.))+vec3(0.,warp.y,0.));
  vec3 reflectedRay=reflect(incoming,warped);
  float bearing=atan(reflectedRay.z,reflectedRay.x+.00001);
  vec3 clouds=ngSkyDisplay(ngRadiance(reflectedRay,ngDisc,.63));
  float crown=texture2D(ngWave,vec2(bearing*1.37,.54+reflectedRay.y*.26)).r;
  float leaf=texture2D(ngLeaves,vec2(bearing*2.7+.033*p.x,reflectedRay.y*2.75)).g;
  float line=.029+.285*(crown-.43)+.119*(leaf-.41);
  float visibleSky=smoothstep(line-.012,line+.009,reflectedRay.y);
  vec3 shore=vec3(.026,.068,.047)*(.24+1.86*leaf);
  vec3 reflected=mix(shore,clouds*clouds,visibleSky);
  reflected+=vec3(.82,.61,.41)*pow(max(0.,dot(reflectedRay,ngDisc)),180.);
  float fresnel=.178+.68*pow(1.-rake,3.8);
  float edge=max(abs(pane.x),abs(pane.y));
  float occlusion=1.-.69*smoothstep(.432,.506,edge);
  float silver=smoothstep(.46,.484,edge)*(1.-smoothstep(.484,.5,edge));
  diffuseColor.rgb*=.083;
  totalEmissiveRadiance+=occlusion*(
    (.064+1.187*ngDay)*fresnel*reflected+(1.-fresnel)*ngDay*interior+
    lamp*(1.-smoothstep(.124,.709,ngDay))*ngLights+.056*silver*ngDay);
  sheen=.091;
`
