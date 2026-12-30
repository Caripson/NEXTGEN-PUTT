/** Leaves, seed heads, low roof mist and cave drips. A single depth-tested
 * instanced draw replaces the weather field on otherwise clear tour holes.
 * Only the droplet and mist face the camera. The two sides of each blade
 * tumble in world space with the same wind that drives the flag. */
import { coverGLSL } from './cover'
import { sightline } from './shading'

const declarations = `
  uniform float seconds,pattern,bright;
  varying vec2 coord;
  varying vec4 pigment;
  varying float seedling;
`
export const driftVertex =
  declarations +
  `
    attribute vec4 seed;
    uniform vec3 centre,cup,ball,sun,drift;
    uniform vec2 gust,mean;
    uniform float exposure;
    ${coverGLSL}
    ${sightline}
    void main() {
      bool steam=pattern==4.,drop=pattern==5.,rush=pattern==7.;
      bool tuft=pattern==2.;
      float phase=seed.w*6.2831853;
      float rate=seconds*(.84+.42*seed.x);
      float spin=rate*(rush?4.3:2.44)+phase;
      vec2 flutter=vec2(sin(spin*.77),cos(spin*.61));
      float size=drift.z*(.628+seed.y*.521);
      vec2 steady=(mean*seconds+(gust-mean)*.26)*drift.y;
      vec2 xz=seed.xz*20.+steady;
      if(drop) xz+=.075*flutter;
      else xz+=flutter*(tuft?.31:.127)+vec2(.31*sin(rate*.916+phase),.18*cos(rate*.772+phase));
      // Wrap outside the visible disk and fade before the seam.
      xz=mod(xz-centre.xz+10.,20.)-10.+centre.xz;
      float floorY=topAt(xz);
      float ground=max(seaHeight,floorY);
      float high=drop?6.6:rush?3.15:7.6;
      float age=fract(seed.y+rate*drift.x/high);
      vec3 p=vec3(xz.x,0.,xz.y);
      // Drips accelerate, then die on the highest visible layer. Seeds
      // and falling leaves can pass below the tee of a hillside course.
      float base=centre.y-(rush?.92:1.75);
      float fade=1.;
      if(drop) {
        float head=max(centre.y+4.18,ground+3.1);
        p.y=mix(head,ground,age*age);
        fade=smoothstep(.03,.25,age)*(1.-smoothstep(.97,1.,age));
      }else if(steam){
        p.y=centre.y-1.6+age*2.9;
        fade=smoothstep(.04,.3,age)*(1.-smoothstep(.6,.95,age))*(1.-step(-32.,floorY));
      }else{
        float dh=mod(seed.y*high-rate*drift.x-base,high);
        p.y=base+dh+.091*flutter.x+.063*sin(spin*.29+phase);
        fade=smoothstep(.0,.32,dh)*(1.-smoothstep(high-.56,high,dh))*smoothstep(ground,ground+.22,p.y);
        fade*=highLeaves(p,centre);
      }
      float dist=length(p-cameraPosition);
      fade*=smoothstep(steam?4.1:1.77,steam?6.4:3.58,dist);
      fade*=1.-smoothstep(7.5,9.98,length(p.xz-centre.xz));
      fade*=exposure*sightline(p,ball)*sightline(p,cup);
      coord=position.xy;
      seedling=seed.x;
      if(fade<.005) {
        gl_Position=vec4(-2.,-2.,-2.,1.);pigment=vec4(0.);return;
      }
      vec4 view=viewMatrix*vec4(p,1.);
      if(steam){
        vec2 q=vec2(1.13,.263)*size;
        vec2 velocity=(mat3(viewMatrix)*vec3(gust.x,.0,gust.y)).xy;
        view.xy+=q*coord+velocity*.089*coord.x;
        pigment=vec4(mix(vec3(.172,.232,.36),vec3(.69,.75,.81),bright),fade*.131);
      }else if(drop){
        vec3 velocity=vec3(gust.x*.008,-drift.x*age*2.,gust.y*.008);
        vec2 smear=(mat3(viewMatrix)*velocity).xy;
        view.xy+=size*coord+smear*coord.y*.0038;
        pigment=vec4(.37,.742,.901,fade*.56);
      }else{
        float bank=1.09*sin(1.09*spin)+phase;
        float roll=spin*1.89+seed.x*11.;
        vec3 axis=normalize(vec3(cos(bank),.673*sin(roll),sin(bank)));
        vec3 side=normalize(cross(axis,vec3(0.,1.,0.)));
        vec3 blade=cross(side,axis)*sin(roll)+side*cos(roll);
        if(tuft) {
          blade=normalize(vec3(.29*flutter.x,1.,.26*flutter.y));
          axis=normalize(cross(vec3(.1,.0,1.),blade));
        }
        vec3 normal=normalize(cross(axis,blade));
        float width=rush?.251:tuft?.7:pattern==1.?.449:.781;
        vec3 tissue=size*(width*coord.x*axis+coord.y*blade);
        view.xyz+=mat3(viewMatrix)*tissue;
        float lit=.629+.495*abs(dot(normal,sun));
        vec3 tone=pattern==1.?mix(vec3(.485,.611,.182),vec3(.913,.738,.176),seed.z):
          tuft?vec3(.946,.881,.71):
          pattern==3.?mix(vec3(.932,.066,.213),vec3(1.,.381,.275),seed.x):
          pattern==6.?mix(vec3(.987,.177,.012),vec3(1.,.761,.086),seed.z):
          rush?mix(vec3(.546,.297,.344),vec3(.871,.666,.337),seed.x):
          mix(vec3(1.,.472,.083),vec3(1.,.875,.251),seed.x);
        pigment=vec4(tone*lit*(.35+.64*bright),fade*(tuft?.821:.941));
      }
      gl_Position=projectionMatrix*view;
    }`

export const driftFragment =
  declarations +
  `
    void main(){
      vec2 q=coord;
      float r=length(q);
      float a=1.;
      vec3 tint=pigment.rgb;
      if(pattern==4.) {
        float swirl=sin(q.x*4.+seedling*34.+seconds*.151)*cos(q.y*7.-q.x*3.+seedling*19.);
        a=pow(max(0.,1.-r+.063*swirl),1.69);
      }else if(pattern==5.) {
        a=(1.-smoothstep(.03,.948,abs(q.x)))*(1.-q.y*q.y);
        tint*=.79+.52*smoothstep(-.77,.76,q.y);
      }else if(pattern==2.) {
        vec2 h=q-vec2(0.,-.18);
        float fibre=abs(cos(8.*atan(h.y,h.x)));
        float silk=smoothstep(-.23,.331,q.y)*(1.-smoothstep(.28,.92,r));
        a=max(silk*(.36+.63*fibre),(1.-smoothstep(.04,.19,abs(q.x)))*(1.-smoothstep(-.21,.26,q.y)));
      }else{
        float u=q.x+.205*q.y*q.y*(seedling-.5);
        float l=1.-q.y*q.y;
        float edge=pattern==6.?.922*l*(.817+.267*cos(atan(q.y,u)*7.)):
          pattern==3.?.826*l*(1.+q.y*.341):
          pattern==8.?.638*l*(1.+q.y*.819):.833*l;
        a=1.-smoothstep(edge-.081,edge+.063,abs(u));
        float vein=(1.-smoothstep(.0,.117,abs(u)))*(1.-abs(q.y));
        tint*=.93+.131*u+.183*vein;
      }
      gl_FragColor=vec4(tint,pigment.a*a);
    }
`
