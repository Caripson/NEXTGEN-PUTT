/** NEXTGEN PUTT · Johan Caripson
 * The field uses unwrapped metres. Wrapping after extrapolation in the
 * display shader avoids streaks across the world when a particle recycles.
 * There is no mutable time integrator. Replay seeks, wind and slow motion
 * all refer to the same clock, including after a graphics level change. */
export const flightKernel = `
struct Field {
  data: vec4f, // seconds, mode, particle count, gust strength
  wind: vec4f, // mean wind, gust vector
}
struct Particle {
  position: vec4f, // x, height, z, luminous cross section
  velocity: vec4f, // metres/second, vertical acceleration
}
@group(0) @binding(0) var<uniform> field: Field;
@group(0) @binding(1) var<storage,read> seeds:array<vec4f>;
@group(0) @binding(2) var<storage,read_write> outflow:array<Particle>;

@compute @workgroup_size(64)
fn advance(@builtin(global_invocation_id) id: vec3u) {
  let i=id.x;
  if(i>=u32(field.data.z)){return;}
  let s=seeds[i];
  let t=field.data.x;
  let mode=u32(field.data.y);
  let rain=mode==1u;
  let snow=mode==2u;
  let dust=mode==5u;
  let salt=mode==6u;
  let phase=6.2831853*s.w;
  let mean=field.wind.xy;
  let gust=field.wind.zw;
  let resistance=select(select(select(.146,.22,dust),.29,snow),.41,rain);
  let wind=response(resistance, mean, gust, t);
  let d=select(select(select(.58,.47,dust),.37,snow),.036,rain);
  let angles=vec2f(1.173*t+phase,.949*t+phase*.826);
  let wave=vec2f(sin(angles.x),cos(angles.y));
  let slope=vec2f(1.173*cos(angles.x),-.949*sin(angles.y));
  var xz=s.xz*20.+wind+wave*d;
  var vxz=mean*resistance+slope*d;
  // Eddies of two sizes travel with the wind. Their curl produces an
  // incompressible horizontal flow instead of independent random jitter.
  var vortex=vec2f(0.);
  var turn=vec2f(0.);
  for(var k=0;k<3;k++){
    let f=f32(k)+1.;
    let frequency=.325*f*f;
    let rate=vec2f(.36,-.48)*f;
    let angle=s.xz*20.*frequency+vec2f(phase*.23,s.y*4.)+rate*t;
    let u=sin(angle);
    let v=cos(angle);
    vortex+=vec2f(u.x*v.y,-v.x*u.y)/(f*f);
    turn+=vec2f(rate.x*v.x*v.y-rate.y*u.x*u.y,rate.x*u.x*u.y-rate.y*v.x*v.y)/(f*f);
  }
  let turbulence=select(.13,.006,rain)*(.74+min(1.4,field.data.w*.13));
  xz+=turbulence*vortex;
  vxz+=turbulence*turn;
  let fall=select(.73,10.3,rain)*(.82+.31*s.x);
  var y=s.y*9.-t*fall;
  var vy=-fall;
  var accel=0.;
  var radiance=.87+.13*cos(phase*3.+t*1.46);
  if(dust){
    let h=.17+s.y*s.y*3.1;
    y=h+.142*wave.x+.085*sin(angles.y*1.71);
    vy=.142*slope.x+.138*cos(angles.y*1.71);
    radiance*=.56+.44*sin(phase*2.+t*.88);
  }
  if(salt){
    // Wind tears drops off a crest. Each droplet rises then falls with
    // gravity. Its phase is relative to the waves, never to the camera.
    let period=1.55+s.w*1.4;
    let age=fract(t/period+s.y)*period;
    let speed=2.7+3.46*s.x;
    let launch=vec2f(cos(phase),sin(phase))*(.3+s.z*.6)+gust*.305;
    let base=s.xz*20.+mean*.08*t;
    xz=base+launch*age+vortex*.036;
    vxz=mean*.08+launch+turn*.036;
    y=.04+age*(speed-4.905*age);
    vy=speed-9.81*age;
    accel=-9.81;
    radiance*=.71+.29*cos(dot(base,vec2f(.77,.53))+t*1.38);
  }
  outflow[i].position=vec4f(xz.x,y,xz.y,radiance);
  outflow[i].velocity=vec4f(vxz.x,vy,vxz.y,accel);
}
fn response(drag:f32,mean:vec2f,gust:vec2f,clock:f32)->vec2f{
 return drag*(mean*clock+(gust-mean)*.28);
}
`
