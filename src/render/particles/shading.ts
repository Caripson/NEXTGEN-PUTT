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
    uniform vec2 sampleGust;
    #endif
    uniform vec3 centre,ball,cup,sun;
    uniform vec2 gust,mean;
    uniform bool eddies;
    uniform float seconds,effect,bright,exposure,floorLevel;
    varying vec2 coord;
    varying vec4 pigment;
    varying float impact;
    ${coverGLSL}
    uniform highp sampler2D ngAirLamps;
    uniform vec4 ngAirGrid;
    uniform float ngAirGain;
    // Diffuse light scattered by droplets and flakes. Only the four
    // strongest lights in this grid cell are sampled. No extra light
    // pass or projected sprite follows the screen.
    vec3 inLight(vec3 p){
      ivec2 tile=ivec2(floor((p.xz-ngAirGrid.xy)*ngAirGrid.zw));
      if(any(lessThan(tile,ivec2(0)))||any(greaterThanEqual(tile,ivec2(64))))return vec3(0.);
      int k=(tile.y*64+tile.x)*2;
      vec4 ids=texelFetch(ngAirLamps,ivec2(k%256,k/256+3),0);
      vec3 hue=vec3(0.);
      for(int n=0;n<4;n++){
        int id=int(ids[n])-1;
        if(id<0)break;
        vec4 lamp=texelFetch(ngAirLamps,ivec2(id,0),0);
        vec3 v=p-lamp.xyz;
        vec4 power=texelFetch(ngAirLamps,ivec2(id,2),0);
        if(power.w>.5){
          vec4 axis=texelFetch(ngAirLamps,ivec2(id,1),0);
          float t=dot(axis.xyz,v);
          if(t<=0.||t>axis.w+lamp.w*.32)continue;
          float width=lamp.w*clamp(t/max(axis.w,.01),.02,1.);
          hue+=power.rgb*(1.-smoothstep(.01,width+.02,length(v-axis.xyz*t)))*.32;
        }else{
          float q=length(v)/lamp.w;
          float window=power.w<-.5 && power.w> -1.5 ? smoothstep(.0,.66,.837-bright):1.;
          hue+=power.rgb*window*(1.-smoothstep(.36,1.,q))/(.41+4.4*q*q);
        }
      }
      return min(hue*ngAirGain,vec3(2.));
    }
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
        // Correct for the wind since this batch left the compute shader.
        // Never feed display lag back into the clock or a later batch.
        vec2 changedWind=gust-sampleGust;
        if(salt){
          float period=1.55+seed.w*1.4;
          float age=fract(clock/period+seed.y)*period;
          float speed=2.7+3.46*seed.x;
          if(speed-vel.y>9.81*(age+.5*period)){
            // New crest in the interval. Reset the ballistic part, but
            // keep the continuously moving base and eddies from the GPU.
            vec2 oldDir=vec2(cos(phase),sin(phase))*(.3+seed.z*.6)+sampleGust*.305;
            anchor-=oldDir*period;
            height=.04+age*(speed-4.905*age);
            vel.y=speed-9.81*age;
          }
          anchor+=changedWind*(.305*age);
          vel.xz+=changedWind*.305;
        }else{
          float drift=rain?.41:snow?.29:.22;
          anchor+=changedWind*(.28*drift);
          if(!rain) {
            // Recover the rotating part of the computed displacement.
            // Flutter changes slowly within the readback interval. Account
            // for its curvature without repeating the three curl octaves.
            vec2 rate=vec2(1.173,.949);
            vec2 angles=rate*clock+vec2(phase,phase*.826);
            vec2 wave=vec2(sin(angles.x),cos(angles.y));
            vec2 slope=rate*vec2(cos(angles.x),-sin(angles.y));
            vec2 spring=-rate*rate;
            float amplitude=snow?.37:.47;
            anchor+=.5*lag*lag*spring*amplitude*(wave-(2./3.)*lag*slope);
            vel.xz+=lag*spring*amplitude*(wave-.5*lag*slope);
            vec2 centreLine=seed.xz*20.+drift*(mean*clock+(gust-mean)*.28);
            float strength=(.74+min(1.4,length(gust)*.13))/(.74+min(1.4,length(sampleGust)*.13));
            anchor+=(strength-1.)*(anchor-centreLine-amplitude*wave);
            vel.xz+=(strength-1.)*(vel.xz-drift*mean-amplitude*slope);
            if(dust) {
              float frequency=rate.y*1.71;
              float curve=.142*spring.x*wave.x-.085*frequency*frequency*sin(angles.y*1.71);
              height+=.5*lag*lag*curve;
              vel.y+=lag*curve;
            }
          }
        }
      }else
      #endif
      {
        float speed=rain?10.3:snow?.73:petal?.466:.0;
        float fall=speed*(.82+.31*seed.x);
        float drift=rain?.41:snow?.29:petal?.26:dust?.22:.035;
        vec2 angles=vec2(1.173*clock+phase,.949*clock+phase*.826);
        float swirl=sin(angles.x);
        vec2 flutter=vec2(swirl,cos(angles.y));
        vec2 bend=drift*(mean*clock+(gust-mean)*.28);
        float amplitude=rain?.036:petal?.81:dust?.47:.37;
        anchor=seed.xz*20.+bend+flutter*amplitude;
        height=seed.y*9.-clock*fall;
        vel=vec3(drift*gust.x,-fall,drift*gust.y);
        vec2 vortex=vec2(0.),turn=vec2(0.);
        // Same curl, wind response and radiance as flightKernel for
        // single-device hardware. Low keeps just the base drift.
        if(eddies){
          for(int k=1;k<=3;k++){
            float f=float(k);
            vec2 rate=vec2(.36,-.48)*f;
            vec2 a=seed.xz*20.*(.325*f*f)+vec2(phase*.23,seed.y*4.)+rate*clock;
            vec2 u=sin(a),v=cos(a);
            vortex+=vec2(u.x*v.y,-v.x*u.y)/(f*f);
            turn+=vec2(rate.x*v.x*v.y-rate.y*u.x*u.y,rate.x*u.x*u.y-rate.y*v.x*v.y)/(f*f);
          }
          float turbulence=(rain?.006:.13)*(.74+min(1.4,length(gust)*.13));
          anchor+=turbulence*vortex;
          vec2 slope=vec2(1.173*cos(angles.x),-.949*sin(angles.y));
          vel.xz=mean*drift+amplitude*slope+turbulence*turn;
          intensity=.87+.13*cos(phase*3.+clock*1.46);
        }
        if(glow)height=.39+seed.y*1.77+swirl*.32;
        if(dust){
          height=.17+seed.y*seed.y*3.1+.142*swirl+.085*sin((.949*clock+phase*.826)*1.71);
          if(eddies)vel.y=.142*1.173*cos(angles.x)+.138*cos(angles.y*1.71);
          intensity*=.56+.44*sin(phase*2.+clock*.88);
        }
        if(salt){
          float period=1.55+seed.w*1.4;
          float age=fract(clock/period+seed.y)*period;
          float launchSpeed=2.7+3.46*seed.x;
          vec2 dir=vec2(cos(phase),sin(phase))*(.3+seed.z*.6)+gust*.305;
          vec2 base=seed.xz*20.+mean*.08*clock;
          anchor=base+dir*age+vortex*.036;
          height=.04+age*(launchSpeed-4.905*age);
          vel=vec3(dir.x,launchSpeed-9.81*age,dir.y);
          if(eddies){
            vel.xz+=mean*.08+turn*.036;
            intensity*=.71+.29*cos(dot(base,vec2(.77,.53))+clock*1.38);
          }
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
          p.y=ground+.002+.018*sin(3.14159*impact);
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
          view.xy+=coord*vec2(.034,.021)*(.57+.69*impact)*size;
          // Turn each crown a little so the broken tips never tile the lane.
          coord.x*=seed.x>.5?-1.:1.;
          coord.x+=coord.y*(seed.w-.5)*.49;
          pigment=vec4(.78,.899,1.,.49*opacity*light);
        }else{
          vec3 drop=mat3(viewMatrix)*vel*(.0052+.0037*seed.z);
          vec2 dir=drop.xy/max(.0001,length(drop.xy));
          view.xy+=drop.xy*coord.y*size+vec2(dir.y,-dir.x)*.0046*scale*coord.x;
          pigment=vec4(.79,.909,1.,(.29+.32*seed.w)*opacity*light);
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
      if(ngAirGain>.001 && !glow && !petal){
        vec3 spill=inLight(p)*(.26+.69*(1.-bright));
        float energy=max(spill.r,max(spill.g,spill.b));
        pigment.rgb=pigment.rgb*(1.-.263*energy)+spill;
        pigment.a=min(.95,pigment.a*(1.+.62*energy));
      }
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
          // Only a few climbing beads catch the light. The expanding
          // surface ring itself belongs to the material underneath.
          vec2 q=coord/(.51+impact*.61);
          float a=length(q-vec2(-.61,.22));
          float b=length(q-vec2(.46,.51));
          float c=length(q-vec2(.29,-.33));
          float d=length(q-vec2(-.29,.71));
          float beads=min(min(a,b),min(c,d));
          float splash=(1.-smoothstep(.0,.32,beads));
          float base=exp(-6.*r*r)*max(0.,1.-impact*1.67);
          alpha=min(1.,.68*base+splash);
        }else alpha=(1.-abs(coord.x))*(1.-coord.y*coord.y);
      }
      else if(effect<2.5)alpha=1.-smoothstep(.26,1.,r);
      else if(effect<3.5)alpha=1.;
      else if(effect<4.5)alpha=.416*pow(max(0.,1.-r),2.6)+.82*(1.-smoothstep(.051,.155,r));
      else alpha=exp(-3.9*r*r)*(1.-smoothstep(.75,1.,r));
      gl_FragColor=vec4(pigment.rgb,alpha*pigment.a);
    }`
