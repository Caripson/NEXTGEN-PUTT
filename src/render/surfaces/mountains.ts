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
