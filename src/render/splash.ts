/** A small crown at the surface and ballistic spray with a forward bias.
 * The water shader supplies the receding ripples. The two share a clock. */
import * as T from 'three'
import type { WaterEntry } from '../replay/immersion'

export function splash() {
  const count = 114
  const quad = new T.PlaneGeometry(2, 2)
  const geo = new T.InstancedBufferGeometry()
  geo.setAttribute('position', quad.getAttribute('position'))
  geo.setIndex(quad.index)
  const tickets = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4)
  for (let i = 0; i < count; i++)
    tickets.setXYZW(i, i, 2.39996323 * i, (i * 0.754877666) % 1, (i * 0.56984029) % 1)
  geo.setAttribute('ticket', tickets)
  geo.instanceCount = count
  const uniforms = {
    age: { value: 0 },
    pixel: { value: 0 },
    force: { value: 0 },
    dry: { value: 0 },
    dust: { value: new T.Color() },
    travel: { value: new T.Vector2() },
    incline: { value: new T.Vector2() },
  }
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float age,pixel,force,dry;
      uniform vec2 travel,incline;
      attribute vec4 ticket;
      varying vec2 uvDrop;
      varying float mist;
      varying float alpha;
      void main(){
        uvDrop=position.xy;
        float u=ticket.z, v=ticket.w;
        float phase=ticket.y+(u-.5)*.51;
        vec2 ray=vec2(cos(phase),sin(phase));
        float crown=1.-step(21.,ticket.x);
        // A short ballistic fan of grit followed by suspended fines.
        mist=dry>.5?step(67.,ticket.x):crown;
        float delay=(.034+.087*u)*v*(1.-crown*.6);
        float t=age-delay;
        // The glancing arc points downrange. A vertical drop flares out
        // almost symmetrically. The sheets break up sooner than the beads.
        float vy=(.77+force*1.49)*(.42+.88*u)*(1.-.39*crown);
        vec2 vel=ray*(.28+v*.78)*(.52+force)+travel*(.041+.089*u);
        vec2 p=ray*.034+vel*t;
        // A smaller returning column follows the outward sheet.
        if(ticket.x>=82.&&dry<.5) {
          t-=.086;
          vel=vel*.31+travel*.016;
          p=ray*.012+vel*t;
          vy*=.84;
        }
        float h=vy*t-4.905*t*t;
        vec3 speed=vec3(vel.x,vy-9.81*t,vel.y);
        if(dry>.5){
          if(mist>.5){
            h=(.083+.49*u)*t*(.6+.41*force);
            p=vel*(1.-exp(-4.*max(t,0.)))*.13+travel*.022*t;
            speed=vec3(0.,1.,0.);
          }else{
            float up=(.34+1.12*force)*(.44+.78*u);
            h=up*t-4.905*t*t;
            p=vel*t*.63;
            speed=vec3(vel.x,up-9.81*t,vel.y);
          }
        }
        vec3 pos=vec3(p.x,h+dot(p,incline),p.y);
        vec4 mv=modelViewMatrix*vec4(pos,1.);
        vec3 dv=(modelViewMatrix*vec4(speed,0.)).xyz;
        vec2 flow=dv.xy-mv.xy*dv.z/min(-.012,mv.z);
        float len=length(flow);
        vec2 d=len>.001?flow/len:vec2(0.,1.);
        float r=max(-mv.z*pixel*1.13,(.003+v*v*.007)*(.83+.34*force));
        float stretch=min(.029,len*.006);
        if(crown>.5) {
          r=.028+.019*v;
          stretch=.051;
        }
        if(dry>.5) {
          r=mist>.5?.037+max(0.,t)*(.19+.11*u):max(-mv.z*pixel*.72,.002+.003*v);
          stretch=mist>.5?0.:min(.005,len*.003);
        }
        mv.xy+=vec2(d.y,-d.x)*position.x*r+d*position.y*(r+stretch);
        alpha=smoothstep(.0,.018,t)*smoothstep(-.012,.03,h)*(.66+v*.34);
        if(crown>.5)alpha*=.76*(1.-smoothstep(.078,.34,t));
        if(dry>.5&&mist>.5)alpha*=.29*(1.-smoothstep(.085,.62,t));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      uniform float dry;
      uniform vec3 dust;
      varying vec2 uvDrop;
      varying float mist;
      varying float alpha;
      void main(){
        vec2 q=uvDrop;
        float d=length(q);
        float head=1.-smoothstep(.02,.62,length(q-vec2(-.15,.22)));
        float rim=1.-smoothstep(.02,.28,abs(d-.72));
        vec3 hue=mix(vec3(.21,.56,.67),vec3(.86,.99,1.),min(1.,head+.67*rim+.39*mist));
        float body=mix(1.-smoothstep(.32,1.,d),pow(max(0.,1.-d),1.3),mist);
        if(dry>.5)hue=dust*(.68+.54*head+.21*mist);
        gl_FragColor=vec4(hue,body*alpha);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.frustumCulled = false
  mesh.renderOrder = 6
  function update(entry: WaterEntry | undefined, camera: T.PerspectiveCamera, height: number) {
    mesh.visible = !!entry?.active && entry.t < 0.85
    if (!entry || !mesh.visible) return
    const { origin, t, vx, vz, force, dx, dz, dry } = entry
    mesh.position.set(origin.x, origin.y + 0.01, origin.z)
    uniforms.age.value = t
    uniforms.travel.value.set(vx, vz)
    uniforms.incline.value.set(dx, dz)
    uniforms.pixel.value = 2 / (height * camera.projectionMatrix.elements[5])
    uniforms.force.value = force
    uniforms.dry.value = dry ? 1 : 0
    if (dry)
      uniforms.dust.value.set(
        entry.soil === 'moss'
          ? '#898257'
          : entry.place === 'vik' || entry.soil === 'rock'
            ? '#626565'
            : entry.place === 'wadi'
              ? '#d38558'
              : '#eec891',
      )
  }
  return { mesh, update }
}
