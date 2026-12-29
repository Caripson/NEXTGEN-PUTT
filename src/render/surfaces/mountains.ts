/** NEXTGEN PUTT · Folded rock, windward snow and the tree line.
 * The terrain's key is constant across the mesh. No global condition can
 * turn Scottish heather into glacier snow or bleach a dark fjord wall. */
export const strata = `
uniform sampler2D ngErosion;
vec3 faults(vec3 p, vec3 w){
  return texture2D(ngErosion,p.zy).rgb*w.x+
         texture2D(ngErosion,p.xy).rgb*w.z+
         texture2D(ngErosion,p.xz).rgb*w.y;
}
`
export const mountains = `
  {
    float altitude=diffuseColor.r;
    float exposure=diffuseColor.g;
    float key=floor(diffuseColor.b*6.+.5);
    float distant=mod(key,2.);
    float scotland=step(3.5,key), arctic=1.-step(1.5,key);
    vec3 plane=normalize(cross(dFdx(p),dFdy(p)));
    float up=clamp(.693*dn.y+.307*abs(plane.y),0.,1.);

    // Turns and reverse breaks are continuous across all three planes.
    // Avoid a hard UV switch or the repeated vertical bands of a cliff map.
    vec3 warp=texture2D(ngWave,p.xz*.0117+p.y*vec2(.004,.0123)).rgb-.5;
    vec3 mass=p+vec3(warp.x*1.83,warp.y*1.41,warp.z*1.61);
    mass.y+=mass.x*.133-mass.z*.157;
    vec3 bed=faults(mass*vec3(.039,.042,.041),w);
    vec3 layer=faults((mass.zxy+3.1*bed.r)*vec3(.117,.136,.111),w.zxy);
    vec3 grit=texture2D(ngWave, p.xz*.1943+vec2(-.18,.231)*p.y).rgb-.5;
    float groove=bed.r-.5;
    float breakage=layer.r-.5;
    float shade=clamp(.88+1.79*groove+1.48*breakage+.86*(exposure-.5)+.68*grit.b,.17,1.73);
    vec2 pitch=bed.gb-.5;
    float windward=dot(dn,vec3(.78,.15,-.59));
    float ledge=up-.69*pitch.y+.36*layer.g-.18+.099*windward+.171*grit.r;
    float shelf=clamp(ledge,0.,1.);
    float cover=altitude*.496+.536*shelf-.367*(exposure-.5)
            -.136*groove+.288*breakage+.13*warp.g+.116*grit.g;
    float equilibrium=.697-.159*arctic-.057*distant+.308*scotland;
    float melt=clamp(.153*fwidth(cover),.018,.059);
    float snow=smoothstep(equilibrium-melt,equilibrium+melt,cover);
    snow*=smoothstep(.057,.253,altitude+.154*arctic+.14*warp.r);
    float line=smoothstep(.22,.435,altitude+.079*warp.r+.123*grit.b);
    vec3 granite=mix(vec3(.113,.125,.134),vec3(.315,.309,.282),.572+.393*warp.b+.21*windward);
    granite=mix(granite,vec3(.041,.062,.109)+vec3(.139,.169,.217)*exposure,arctic);
    vec3 rock=granite*shade;
    vec3 green=mix(vec3(.031,.061,.038),vec3(.116,.134,.067),clamp(.42+warp.r+grit.r,0.,1.));
    float heath=smoothstep(.43,.64,layer.r+.19*warp.b+.083*grit.r);
    vec3 peat=mix(vec3(.075,.066,.054),vec3(.238,.223,.071),heath);
    peat=mix(peat,vec3(.261,.104,.158),.69*smoothstep(.56,.71,bed.r+.23*grit.r+.13*grit.g));
    float field=smoothstep(.284,.777,ledge-.18*groove+.14*warp.r);
    rock=mix(rock,mix(green,peat,scotland)*(.68+.45*shade),field*(1.-arctic)*(1.-line*(1.-.84*scotland)));
    vec3 cap=mix(vec3(.541,.651,.781),vec3(.945,.965,.972),.243+.64*exposure+.306*warp.b);
    cap*=.806+.193*shade+.32*groove+.201*grit.r;
    vec3 surface=mix(rock,cap,snow);
    surface*=.57+.691*exposure;
    float keyFill=.66+.684*smoothstep(-.44, .7, windward+.163*pitch.x+.089*grit.g);
    surface*=mix(.67+.33*keyFill, keyFill, arctic);
    surface+=vec3(.035,.086,.133)*arctic*(.17+.572*shelf)*(.177+.823*snow);
    // Diffuse bounce from the sky reaches the distant walls first.
    vec3 haze=mix(vec3(.196,.245,.35),vec3(.071,.117,.223),arctic);
    diffuseColor.rgb=mix(surface,haze,distant*.178);
    diffuseColor.rgb*=.5+.5*smoothstep(-.86,-.52,p.y+.131*grit.x);
    relief=(.47*groove+.119*breakage+.047*grit.x)*(1.-.61*snow);
    sheen=.007+.033*snow;
  }
`

/** Water and dark varnish run down, independently of the gneiss bands.
 * The mesh supplies long seams, tree colonies and the mean local pigment. */
export const gneiss = `
    vec3 warp=texture2D(ngWave,p.xz*.043+vec2(.009,-.013)*p.y).rgb-.5;
    vec3 q=p+warp*vec3(.34,.52,.33);
    vec3 stone=faults(q*vec3(.077,.058,.094),w);
    vec3 speck=faults(q.zxy*.219+stone.r*.275,w.zxy);
    vec3 run=texture2D(ngWave,p.xz*.082+.023*warp.y+p.y*vec2(.001,.003)).rgb-.5;
    float pitch=clamp(dn.y,0.,1.);
    float ledge=pitch+.21*(stone.g-.5)+.158*(speck.g-.5);
    float dark=smoothstep(.04,.31,run.x+.38*run.z+.45*(stone.r-.5)-.14*ledge);
    float varve=.14*q.x-.216*q.z+.39*q.y+.391*warp.x+.173*stone.r;
    float mineral=(1.-smoothstep(.0,.018+fwidth(varve),abs(fract(varve)-.5)))*(.4+.53*speck.r);
    float fleck=grayOf(naturalRock(p*vec3(.73,.41,.69),w));
    float brightness=clamp(.946+1.76*(stone.r-.49)+1.61*(speck.r-.5)+1.093*(fleck-.555)+.96*run.y,.366,1.63);
    vec3 pigment=mix(vec3(.672,.755,.777),vec3(1.13,1.017,.939),.54+warp.r);
    vec3 wall=diffuseColor.rgb*pigment*(brightness+.18*mineral)*(1.-.465*dark);
    float plants=smoothstep(-.018,.019,diffuseColor.g-diffuseColor.r+.059*(ledge-.5)+.065*run.g+.044*(speck.r-.5));
    vec3 canopy=texture2D(ngLeaves,p.xz*.129+vec2(.072,.103)*p.y).rgb;
    float tide=1.-smoothstep(-.963,-.487,p.y+.266*run.z);
    diffuseColor.rgb=mix(wall,canopy*canopy*vec3(.428,.699,.374)*brightness,plants)*(1.-.597*tide);
    relief=.138*stone.r+.046*speck.r+.041*run.z-.068*dark+.079*plants*canopy.g;
    sheen=.012+.084*tide+.016*dark;
`

/** The ash-black cliffs are built from cooled lava flows. Mounds of
 * moss survive on the wetter horizontal shelves above the spray line. */
export const headwall = `
    vec3 warp=texture2D(ngWave,p.xz*.053+vec2(.013,.023)*p.y).rgb-.5;
    vec3 q=p+warp*vec3(.39,.46,.54);
    vec3 bed=faults(q*vec3(.062,.04,.067),w);
    vec3 crack=faults((q+bed.r*.815)*vec3(.209,.187,.241),w);
    vec3 chips=faults(p.zxy*vec3(.39,.481,.611),w.zxy)-.5;
    vec3 facet=normalize(cross(dFdx(p),dFdy(p)));
    float ledge=.74*dn.y+.26*facet.y+.42*(crack.g-.5);
    float strip=q.y+.041*q.x-.117*q.z+.76*bed.r;
    float layer=sin(strip*1.791)+.417*sin(strip*4.493+.412*crack.r);
    float darkness=.737+1.696*(bed.r-.5)+1.672*(crack.r-.5)+.812*chips.g+.171*layer;
    vec3 basalt=diffuseColor.rgb*vec3(.381,.437,.502)*clamp(darkness,.177,1.56);
    float damp=1.-smoothstep(-.86,.571,p.y+.277*warp.g+.174*chips.x);
    float stain=smoothstep(.469,.746,ledge+.205*warp.r-.107*layer+.76*chips.r+.493*(bed.r-.5));
    vec3 lichen=mix(vec3(.047,.081,.039),vec3(.257,.271,.102),.57+.39*chips.g+warp.r*.496);
    diffuseColor.rgb=mix(basalt,lichen*clamp(.895+2.01*(crack.r-.5)+chips.r,.258,1.46),stain*(1.-damp));
    diffuseColor.rgb*=1.-.49*damp;
    relief=.31*bed.r+.17*crack.r+.036*layer+.046*chips.x+.049*stain;
    sheen=.017+.094*damp+.024*stain;
`

/** Iron-rich cross-bedding and ribs sheltered by the harder caprock. */
export const mesa = `
    vec3 ripple=texture2D(ngWave,p.xz*.024+vec2(.013,-.009)*p.y).rgb-.5;
    vec3 q=p+vec3(ripple.x*.314,ripple.y*.217,ripple.z*.319);
    vec3 bed=faults(q*vec3(.053,.038,.057),w);
    vec3 joint=faults(q*vec3(.129,.191,.164),w);
    float split=.065*q.z+.033*q.x+.15*sin(.232*q.x+.192*q.z);
    float y=q.y+split+.241*bed.r;
    vec3 grain=naturalRock(vec3(q.x,y,q.z)*vec3(.127,.16,.115),w);
    vec3 fabric=naturalRock(q*vec3(.384,.45,.432),w);
    float low=grayOf(grain),grit=grayOf(fabric);
    float cap=sin(y*2.37+.314*joint.r)+.386*sin(y*5.961+.264*ripple.b);
    float ridge=smoothstep(-.434,.56,cap+.391*joint.r-.21);
    float cleft=1.-smoothstep(.043,.092+fwidth(y),abs(fract(y*.849)-.5)+.089*(grit-.5));
    float ledge=smoothstep(-.012,.714,dn.y+.194*(grit-.5));
    float varnish=smoothstep(.104,.32,ripple.r+.639*(bed.r-.5)+.44*(joint.r-.5)-.28*ledge);
    float rough=clamp(.93+1.26*(low-.54)+.785*(grit-.528)+1.34*(bed.r-.481)+.88*(joint.r-.5)-.22*cleft,.156,1.637);
    vec3 pigment=mix(vec3(1.146,1.112,.971),vec3(.917,.723,.578),ridge);
    pigment=mix(pigment,vec3(.451,.443,.532),.639*varnish);
    vec3 salt=vec3(1.01,1.17,1.126);
    diffuseColor.rgb*=mix(pigment,salt,ledge*.732)*rough;
    diffuseColor.rgb*=.81+.364*smoothstep(-.219,.651,dot(ngSun,dn));
    relief=.19*bed.r+.093*joint.r+.077*low+.063*grit-.02*cleft+.036*ridge;
    sheen=.012;
`
