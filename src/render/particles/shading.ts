import { petalVertex } from '../objects/petal'
import { coverGLSL } from './cover'

export const sightline = `
    float sightline(vec3 p, vec3 subject){
      vec3 ray=subject-cameraPosition;
      float u=clamp(dot(p-cameraPosition,ray)/max(.0001,dot(ray,ray)),0.,1.);
      return smoothstep(.19,.57,length(p-cameraPosition-u*ray));
    }
    // The camera-relative field drifts over the distant landscape.
    // Close to play, world-space leaves own the last metres to the
    // ground. Fade the high layer well before it can vanish at our feet.
    float highLeaves(vec3 p, vec3 focus){
      float away=smoothstep(4.5,8.5,length(p.xz-focus.xz));
      return mix(smoothstep(.57,2.13,p.y-focus.y),1.,away);
    }
`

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
    uniform float seconds,effect,bright,exposure,floorLevel,pattern,canopy;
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
    ${sightline}
    ${petals ? petalVertex : ''}
    void main(){
      bool rain=effect<1.5, snow=effect>1.5&&effect<2.5;
      bool petal=effect>2.5&&effect<3.5, glow=effect>3.5&&effect<4.5;
      bool dust=effect>4.5&&effect<5.5, salt=effect>5.5;
      bool redSand=pattern==1.,dune=pattern==2.,smoke=pattern==3.;
      bool swash=pattern==4.,surf=pattern==5.,lagoon=pattern==6.;
      // A few marram seeds ride the breeze inland. In the lagoon
      // palm litter turns more slowly over the boards. Reserve different
      // grains without a second draw. A Studio weather override wins.
      bool litter=(swash||lagoon) && seed.w<(swash?.158:.084)*canopy;
      bool cloudlet=dust&&seed.w>(smoke?.744:redSand?.829:dune?.907:.884);
      bool spindrift=surf && seed.w>=.703;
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
      // These regional transforms are applied after propagation on both
      // engines, including when a fresh compute sample replaces a stale one.
      if(smoke){
        float age=fract(seed.y*2.+clock*(.086+.043*seed.z));
        height=.09+age*(1.68+1.12*seed.x)+.129*height;
        anchor+=.319*vec2(sin(clock*.71+phase),cos(clock*.59+phase))*age;
        intensity*=smoothstep(.0,.21,age)*(1.-smoothstep(.58,1.,age));
      }
      if(redSand||dune){
        float lift=redSand?.37:.64;
        float liftWave=sin(dot(anchor,vec2(.416,.253))-clock*(redSand?1.27:.66));
        intensity*=.62+.38*liftWave;
        height=height*lift+(.091+.079*liftWave);
      }
      if(glow&&pattern==9.){
        float wander=clock*(.311+seed.x*.134)+phase;
        anchor+=.64*vec2(sin(wander),sin(wander*1.72+phase));
        height+=.26*sin(wander*2.7);
      }
      if(salt){
        float lift=lagoon?.383:swash?.612:surf?1.37:1.;
        height*=lift;
        vel.y*=lift;
      }
      if(spindrift){
        // Airborne brine stays aloft after the ballistic drops have fallen.
        // Decouple height and lifetime from the seed's world X coordinate.
        float r=fract(seed.y*13.486+seed.w*6.43+seed.z*17.27);
        float span=2.21+1.93*r;
        float age=fract(seed.y+clock/span);
        vec2 source=seed.xz*20.;
        float eddy=clock*1.35+dot(source,vec2(.73,.92))+phase;
        vec2 curl=vec2(sin(eddy),cos(eddy*.713+phase));
        float sail=.29+.21*seed.z;
        anchor=source+mean*age*span*sail+(gust-mean)*(.136*age)+curl*(.173+.27*age);
        float rise=sin(3.141593*age);
        height=.136+rise*(.676+1.264*r)+.146*curl.y+.28*age;
        vel=vec3(gust.x*sail,.64*cos(3.141593*age),gust.y*sail);
        intensity=smoothstep(.02,.24,age)*(1.-smoothstep(.59,.98,age));
        intensity*=.62+.38*sin(eddy*.52+phase);
        size=(.52+.71*age)*(.78+.46*seed.y);
      }
      if(litter){
        vec2 shift=vec2(1.61*sin(clock*.81+seed.z*21.), cos(clock*.98+seed.x*48.));
        anchor=seed.xz*20.+shift*.32+(mean*clock+.31*(gust-mean))*(swash?.571:.196);
        height=mod(seed.y*5.31-clock*(.79+.41*seed.x)*(swash?.204:.513),5.31);
        intensity=smoothstep(.04,.421,height)*(1.-smoothstep(4.66,5.31,height));
      }
      vec3 p;
      p.xz=mod(anchor-centre.xz+10.,20.)-10.+centre.xz;
      float top=topAt(p.xz);
      float ground=max(seaHeight,top);
      if(litter){
        p.y=floorLevel-.462+height+.134*sin(seed.y*13.+clock);
        intensity*=smoothstep(ground,ground+.23,p.y);
      }else if(salt) {
        p.y=seaHeight+height;
        // The pier shelters its own footprint, also on the lower lane.
        if(spindrift){
          // A moving tuft can clear a low pier. A soft contact prevents
          // an abrupt rectangular cut as its centre crosses the edge.
          float cover=step(-32.,topAt(p.xz+vec2(.37,.19)))+
            step(-32.,topAt(p.xz-vec2(.37,.19)))+
            step(-32.,topAt(p.xz+vec2(.12,-.36)))+
            step(-32.,topAt(p.xz-vec2(.12,-.36)));
          intensity*=smoothstep(.01,.36,height)*(1.-.221*cover);
          intensity*=mix(.39,1.,smoothstep(.0,.63,p.y-ground));
        }else intensity*=(1.-step(-32.,top))*smoothstep(.0,lagoon?.24:.45,height);
      }else if(dust||glow){
        // Keep the field in world space. A camera following a jumping
        // ball must never pull the suspended dust up with it.
        p.y=(dust?floorLevel:centre.y)+height*(cloudlet&&!smoke?.38:1.);
        if(dust)intensity*=mix(1.,cloudlet?.18:.61,step(-32.,top));
        intensity*=smoothstep(ground,ground+.23,p.y);
      }else{
        p.y=mod(height-centre.y+2.,9.)-2.+centre.y;
        intensity*=smoothstep(-2.,-1.42,p.y-centre.y)*(1.-smoothstep(5.85,7.,p.y-centre.y));
        // A drop briefly breaks up on the surface it actually strikes.
        // Never paint precipitation below the highest bridge or tunnel.
        if(!rain)intensity*=smoothstep(ground,ground+.15,p.y);
      }
      if(petal||litter) intensity*=highLeaves(p,centre);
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
      // Far particles must shrink into the haze, not form a cluster
      // of fixed-size glints around a remote camera target.
      float opacity=nearFade*edge*intensity*exposure*(1.-smoothstep(12.,20.,dist));
      opacity*=sightline(p,ball)*sightline(p,cup);
      if(opacity<.003){
        coord=vec2(0.);pigment=vec4(0.);gl_Position=vec4(-2.,-2.,-2.,1.);return;
      }
      vec4 view=viewMatrix*vec4(p,1.);
      coord=position.xy;
      #ifdef NG_PETALS
       blossom(view,pigment,phase,size,opacity);
      #else
      float scale=clamp(.142*dist,1.,1.54);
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
          vec3 tint=pattern==8.?mix(vec3(.34,.614,.97),vec3(.901,.579,.849),seed.y*seed.y):vec3(.79,.909,1.);
          pigment=vec4(tint,(.29+.32*seed.w)*opacity*light);
        }
      }else if(snow){
        float flake=(.0069+.017*seed.x)*size;
        float tilt=clock*(.7+seed.w*2.)+phase;
        float thin=pattern==7.? .517+.461*abs(cos(tilt)):1.;
        view.xy+=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*(coord*vec2(1.,thin))*flake;
        view.xy+=(mat3(viewMatrix)*vel).xy*coord.y*.006;
        pigment=vec4(mix(vec3(.64,.77,1.),vec3(.95,.98,1.),bright),.87*opacity);
      }else if(dust){
        vec2 drift=(mat3(viewMatrix)*vel).xy;
        float fleck=(.0057+.0084*seed.y+.0009*backlit)*(redSand?.786:smoke?.652:.964);
        vec2 cloud=smoke?vec2(.219,.554):redSand?vec2(.579,.097):dune?vec2(.391,.186):vec2(.473,.146);
        vec2 radius=cloudlet?cloud:vec2(fleck*scale);
        view.xy+=coord*size*radius+drift*coord.x*(cloudlet?(smoke?.054:.159):dune?.011:.003);
        float glint=.5+.5*cos(phase*6.+1.47*clock);
        float gleam=.173+.12*backlit+.104*glint*glint;
        vec3 ochre=redSand?vec3(.867,.327,.126):smoke?vec3(.671,.433,.283):vec3(.901,.593,.276);
        vec3 amber=mix(ochre,smoke?vec3(.929,.767,.563):vec3(1.,.748,.411),backlit*.581);
        // Faint airborne veils drift between sharper individual grains.
        pigment=vec4(daylight*amber,(cloudlet?(redSand?.196:smoke?.109:.146):gleam)*opacity*light);
      }else if(litter){
        impact=-1.;
        float dir=clock*(1.34+.42*seed.x)+seed.y*91.;
        float tilt=sin(.784*dir+seed.z*3.1);
        vec2 leaf=vec2((swash?.011:.019)*(.64+.36*tilt),swash?.036:.041);
        vec2 q=coord*leaf*(.517+.56*seed.y);
        view.xy+=mat2(cos(dir),sin(dir),-sin(dir),cos(dir))*q;
        vec3 hue=swash?vec3(.997,.85,.564):mix(vec3(.267,.472,.069),vec3(.947,.621,.193),seed.x);
        pigment=vec4(hue*(.88+.113*tilt),opacity*smoothstep(1.65,2.64,dist));
      }else if(salt){
        // A soft veil of atomised water between the sharper beads.
        float mist=step(lagoon?.776:swash?.937:surf?.703:.84,seed.w);
        float bead=(.005+.009*seed.y)*(surf?1.181:swash?.872:lagoon?.717:1.);
        float radius=mix(bead,surf?.54:lagoon?.246:.217,mist);
        vec2 breeze=(mat3(viewMatrix)*vec3(gust.x,.0,gust.y)).xy;
        float speed=length(breeze);
        float swirl=sin(clock*.938+seed.x*29.+seed.z*13.);
        float turn=atan(breeze.y,breeze.x+.0001)+.247*swirl;
        float stretch=1.+min(1.21,.074*speed);
        vec2 scaleAir=vec2(stretch,(.89+.31*seed.y)/sqrt(stretch));
        vec2 cloud=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*(scaleAir*coord);
        view.xy+=mix(coord,cloud,mist)*size*radius*scale;
        if(spindrift)impact=2.+swirl+seed.y*3.;
        view.xy+=(mat3(viewMatrix)*vel).xy*coord.y*.005;
        float wavelet=sin(dot(p.xz,vec2(.89,.51))+clock*1.52);
        float crest=swash?.086+.914*smoothstep(-.156,.781,wavelet):.57+.43*wavelet;
        vec3 sky=surf?vec3(.473,.69,.79):vec3(.627,.821,.881);
        vec3 sunTip=mix(sky,lagoon?vec3(.996,.811,.53):daylight*1.08,.281+.572*backlit);
        pigment=vec4(sunTip,opacity*mix(.569,lagoon?.107:surf?.127:.153,mist)*light*crest);
      }else{
        view.xy+=coord*size*(pattern==9.?.136:.177);
        float pulse=max(0.,sin(clock*2.15+phase*4.))*max(.36,cos(clock*.59+phase));
        if(pattern==9.) {
          float second=pow(max(0.,sin(clock*3.1+phase)),8.);
          pigment=vec4(mix(vec3(.397,1.,.762),vec3(.977,1.,.394),seed.y),opacity*(.057+.94*pulse+.39*second));
        }else pigment=vec4(.92,1.,.49,opacity*(.22+.942*pulse));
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
    uniform float effect,pattern;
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
      else if(effect<2.5){
        // A soft translucent edge, with the six folds resolved only
        // when there are enough pixels for them. Avoid twinkling stars.
        float detail=1.-smoothstep(.095,.28,fwidth(r));
        float folds=pattern==7.? .076*detail*cos(6.*atan(coord.y,coord.x)):0.;
        alpha=(1.-smoothstep(.116,.91+folds,r))*(.96-.19*r);
      }
      else if(effect<3.5)alpha=1.;
      else if(effect<4.5)alpha=.416*pow(max(0.,1.-r),2.6)+.82*(1.-smoothstep(.051,.155,r));
      else if(impact<0.){
        float width=.896*(1.-coord.y*coord.y);
        float offset=coord.x+.109*coord.y*coord.y;
        alpha=1.-smoothstep(width-.158,width+.104,abs(offset));
        alpha*=.91+.084*sign(offset);
      }else if(effect>5.5 && pattern==5. && impact>0.){
        // Feather all four sides after distorting the cloud. The interior
        // can billow out without ever exposing the edge of its quad.
        float billow=sin(coord.x*5.8+impact)*cos(3.*coord.y+impact*1.6);
        float fibre=sin(7.*coord.y+3.7*coord.x+impact*3.);
        vec2 puff=coord+vec2(.093*fibre,.169*billow);
        alpha=exp(-3.74*dot(puff,puff))*(.86+.14*fibre)*(1.-smoothstep(.65,.997,r));
      }else alpha=exp(-3.9*r*r)*(1.-smoothstep(.75,1.,r));
      gl_FragColor=vec4(pigment.rgb,alpha*pigment.a);
    }`
