import { petalVertex } from '../objects/petal'
import { coverGLSL } from './cover'

/** Geometry, depth, shading and sightline protection are identical for
 * both particle engines. The lightweight path needs only a static seed. */
export const weatherVertex = (petals: boolean) => `
    attribute vec4 seed;
    #ifndef NG_PETALS
    attribute vec4 flight;
    attribute vec4 velocity;
    uniform float lag;
    #endif
    uniform vec3 centre,ball,cup,sun;
    uniform vec2 gust,mean;
    uniform float seconds,effect,bright,exposure,floorLevel;
    varying vec2 coord;
    varying vec4 pigment;
    varying float impact;
    ${coverGLSL}
    float sightline(vec3 p, vec3 subject){
      vec3 ray=subject-cameraPosition;
      float u=clamp(dot(p-cameraPosition,ray)/max(.0001,dot(ray,ray)),0.,1.);
      return smoothstep(.19,.57,length(p-cameraPosition-u*ray));
    }
    ${petals ? petalVertex : ''}
    void main(){
      bool rain=effect<1.5, snow=effect>1.5&&effect<2.5;
      bool petal=effect>2.5&&effect<3.5, glow=effect>3.5&&effect<4.5;
      bool dust=effect>4.5&&effect<5.5, salt=effect>5.5;
      bool cloudlet=dust&&seed.w>.884;
      float clock=seconds;
      float phase=seed.w*6.283185;
      float size=.62+seed.w*.76;
      float height;
      vec2 anchor;
      vec3 vel=vec3(0.);
      float intensity=1.;
      #ifndef NG_PETALS
      if(lag>=0.){
        vec3 pulse=flight.xyz+velocity.xyz*lag;
        height=pulse.y+.5*velocity.w*lag*lag;
        anchor=pulse.xz;
        intensity=flight.w;
        vel=velocity.xyz;
        vel.y+=velocity.w*lag;
      }else
      #endif
      {
        float speed=rain?10.3:snow?.73:petal?.466:.0;
        float fall=speed*(.82+.31*seed.x);
        float drift=rain?.41:snow?.29:petal?.26:dust?.22:.035;
        float swirl=sin(clock*1.173+phase);
        vec2 flutter=vec2(swirl,cos(.949*clock+phase*.826));
        vec2 bend=drift*(mean*clock+(gust-mean)*.28);
        anchor=seed.xz*20.+bend+flutter*(rain?.036:petal?.81:dust?.47:.37);
        height=seed.y*9.-clock*fall;
        vel=vec3(drift*gust.x,-fall,drift*gust.y);
        if(glow)height=.39+seed.y*1.77+swirl*.32;
        if(dust){
          height=.17+seed.y*seed.y*3.1+.142*swirl+.085*sin((.949*clock+phase*.826)*1.71);
          intensity=.56+.44*sin(phase*2.+clock*.88);
        }
        if(salt){
          float period=1.55+seed.w*1.4;
          float age=fract(clock/period+seed.y)*period;
          float launchSpeed=2.7+3.46*seed.x;
          vec2 dir=vec2(cos(phase),sin(phase))*(.3+seed.z*.6)+gust*.305;
          anchor=seed.xz*20.+mean*.08*clock+dir*age;
          height=.04+age*(launchSpeed-4.905*age);
          vel=vec3(dir.x,launchSpeed-9.81*age,dir.y);
        }
      }
      vec3 p;
      p.xz=mod(anchor-centre.xz+10.,20.)-10.+centre.xz;
      float top=topAt(p.xz);
      float ground=max(seaHeight,top);
      if(salt) {
        p.y=seaHeight+height;
        // The pier shelters its own footprint, also on the lower lane.
        intensity*=(1.-step(-32.,top))*smoothstep(.0,.45,height);
      }else if(dust||glow){
        // Keep the field in world space. A camera following a jumping
        // ball must never pull the suspended dust up with it.
        p.y=(dust?floorLevel:centre.y)+height*(cloudlet?.38:1.);
        intensity*=smoothstep(ground,ground+.23,p.y);
      }else{
        p.y=mod(height-centre.y+2.,9.)-2.+centre.y;
        intensity*=smoothstep(-2.,-1.42,p.y-centre.y)*(1.-smoothstep(5.85,7.,p.y-centre.y));
        // A drop briefly breaks up on the surface it actually strikes.
        // Never paint precipitation below the highest bridge or tunnel.
        if(!rain)intensity*=smoothstep(ground,ground+.15,p.y);
      }
      impact=0.;
      if(rain){
        float depth=ground-p.y;
        if(depth>0.){
          impact=clamp(depth/.815,0.,1.);
          intensity*=1.-impact*impact;
          p.y=ground+.009+.031*sin(3.14159*impact);
        }
      }
      float dist=length(p-cameraPosition);
      float edge=1.-smoothstep(7.7,9.98,length(p.xz-centre.xz));
      float nearFade=smoothstep(petal?1.48:.78,petal?3.29:2.4,dist);
      float opacity=nearFade*edge*intensity*exposure;
      opacity*=sightline(p,ball)*sightline(p,cup);
      if(opacity<.003){
        coord=vec2(0.);pigment=vec4(0.);gl_Position=vec4(-2.,-2.,-2.,1.);return;
      }
      vec4 view=viewMatrix*vec4(p,1.);
      coord=position.xy;
      #ifdef NG_PETALS
       blossom(view,pigment,phase,size,opacity);
      #else
      float scale=max(1.,.207*dist);
      vec3 eye=(p-cameraPosition)/max(.001,dist);
      float backlit=pow(max(0.,dot(eye,sun)),6.);
      float light=.48+.51*bright+.29*backlit;
      vec3 daylight=mix(vec3(.48,.62,.94),vec3(1.,.96,.89),bright);
      if(rain){
        if(impact>.0){
          view.xy+=coord*vec2(.055,.027)*(.53+.81*impact)*size;
          pigment=vec4(.76,.889,1.,.61*opacity*light);
        }else{
          vec3 drop=mat3(viewMatrix)*vel*.009;
          vec2 dir=drop.xy/max(.0001,length(drop.xy));
          view.xy+=drop.xy*coord.y*size+vec2(dir.y,-dir.x)*.0046*scale*coord.x;
          pigment=vec4(.79,.909,1.,.61*opacity*light);
        }
      }else if(snow){
        float flake=(.0085+.021*seed.x)*size;
        view.xy+=coord*flake;
        view.xy+=(mat3(viewMatrix)*vel).xy*coord.y*.006;
        pigment=vec4(mix(vec3(.64,.77,1.),vec3(.95,.98,1.),bright),.87*opacity);
      }else if(dust){
        vec2 drift=(mat3(viewMatrix)*vel).xy;
        float fleck=.0095+.0115*seed.y+.005*backlit;
        vec2 radius=cloudlet?vec2(.435,.15):vec2(fleck*scale);
        view.xy+=coord*size*radius+drift*coord.x*(cloudlet?.114:.006);
        float glint=.5+.5*cos(phase*6.+1.47*clock);
        float gleam=.318+.479*backlit+.196*glint*glint;
        vec3 amber=mix(vec3(.943,.636,.307),vec3(1.29,1.126,.767),backlit);
        // Faint airborne veils drift between sharper individual grains.
        pigment=vec4(daylight*amber,(cloudlet?.136:gleam)*opacity*light);
      }else if(salt){
        // A soft veil of atomised water between the sharper beads.
        float mist=step(.84,seed.w);
        float radius=mix(.008+.013*seed.y,.27,mist);
        view.xy+=coord*size*radius*scale;
        view.xy+=(mat3(viewMatrix)*vel).xy*coord.y*.005;
        float wavelet=sin(dot(p.xz,vec2(.89,.51))+clock*1.52);
        float crest=.57+.43*wavelet;
        vec3 sunTip=mix(vec3(.667,.859,1.),daylight*1.24,.39+.54*backlit);
        pigment=vec4(sunTip,opacity*mix(.78,.203,mist)*light*crest);
      }else{
        view.xy+=coord*size*.177;
        float pulse=max(0.,sin(clock*2.15+phase*4.))*max(.36,cos(clock*.59+phase));
        pigment=vec4(.92,1.,.49,opacity*(.22+.942*pulse));
      }
      #endif
      gl_Position=projectionMatrix*view;
    }`

export const weatherFragment = `
    uniform float effect;
    varying vec2 coord;
    varying vec4 pigment;
    varying float impact;
    void main(){
      float r=length(coord);
      float alpha;
      if(effect<1.5){
        if(impact>0.){
          float radius=.26+.5*impact;
          float spray=1.-smoothstep(.015,.23,abs(r-radius));
          alpha=spray*(.42+.58*abs(sin(coord.x*7.+coord.y*4.)));
        }else alpha=(1.-abs(coord.x))*(1.-coord.y*coord.y);
      }
      else if(effect<2.5)alpha=1.-smoothstep(.26,1.,r);
      else if(effect<3.5)alpha=1.;
      else if(effect<4.5)alpha=.416*pow(max(0.,1.-r),2.6)+.82*(1.-smoothstep(.051,.155,r));
      else alpha=exp(-3.9*r*r)*(1.-smoothstep(.75,1.,r));
      gl_FragColor=vec4(pigment.rgb,alpha*pigment.a);
    }`
