/** World-space drops for a flooded patch or open water. Each impact stays
 * fixed through camera motion. The two grids use different headings and
 * periods, and a cell picks a new centre only after its last wave dies. */
export const rainRings = `
  uniform float ngRainRings;
  vec3 dropSeed(vec2 cell, float cycle){
    vec3 q=fract(vec3(cell,cycle)*vec3(.1031,.11369,.13787));
    q+=dot(q,q.yzx+31.71);
    return fract((q.xxy+q.yzz)*q.zyx);
  }
  // xy is the slope of the wave front, z the crest and w the contact flash.
  vec4 dropWave(vec2 cell, float clock, float pixel){
    vec2 grid=floor(cell);
    vec3 phase=dropSeed(grid,19.);
    float beat=clock*(.74+.44*phase.x)+phase.y;
    vec3 key=dropSeed(grid,floor(beat)+7.);
    float t=fract(beat);
    vec2 delta=fract(cell)-(.34+.32*key.xy);
    float radius=length(delta);
    float front=(.012+.397*t)*(.81+.19*key.z);
    vec2 dir=delta/max(.012,radius);
    float bend=dir.x*(3.*dir.y*dir.y-dir.x*dir.x);
    float lag=front-radius+.0027*bend*smoothstep(.03,.16,front);
    // Both crests fit inside the cell. Soften sub-pixel waves before
    // they can sparkle or crawl when the player aims across the pond.
    float envelope=(.48+.52*key.z)*smoothstep(0.,.04,t)*(1.-smoothstep(.22,.80,t));
    float width=.0085+.65*pixel;
    vec2 band=vec2(lag,lag-.056)/width;
    vec2 lobes=exp(-band*band);
    float crest=lobes.x+.48*lobes.y*smoothstep(.058,.136,front);
    float dip=(lag-.027)/width;
    float trough=exp(-dip*dip)*smoothstep(.0,.064,front);
    float flash=(1.-smoothstep(.0,.045,radius))*(1.-smoothstep(.035,.124,t));
    return vec4(dir*(crest-trough),crest-.51*trough,flash)*envelope;
  }
  vec4 rainOnWater(vec2 p,float clock,float pixel){
    mat2 turn=mat2(.8,.6,-.6,.8);
    vec4 a=dropWave(p*1.76,clock,1.76*pixel);
    vec4 b=dropWave(turn*p*2.39+vec2(4.7,2.3),clock*1.18,2.39*pixel);
    b.xy=b.xy*turn;
    return (a+.76*b)*(1.-smoothstep(.006,.026,pixel));
  }
`
