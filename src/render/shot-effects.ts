/** NEXTGEN PUTT · Created by Johan Caripson
 * A two-triangle strip per segment and a single instanced fountain. Both are
 * depth-tested against the bridge, cup and rails. No scene capture or timer.
 */
import * as T from 'three'
import { R } from '../course/geometry'
import type { Point } from '../course/model'
import { afterglow, tail, trailTicks, type Motion } from '../replay/flight'
import { colors } from '../rules/styles'

function ribbon() {
  const size = trailTicks + 2
  const coordinates = new Float32Array(size * 6)
  const fades = new Float32Array(size * 4)
  const positions = new T.BufferAttribute(coordinates, 3).setUsage(T.DynamicDrawUsage)
  const alpha = new T.BufferAttribute(fades, 2).setUsage(T.DynamicDrawUsage)
  const indices = []
  for (let i = 0; i < size - 1; i++) {
    const j = i * 2
    indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3)
  }
  const geo = new T.BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position', positions)
  geo.setAttribute('edgeLife', alpha)
  const paint = new T.Color()
  const mat = new T.ShaderMaterial({
    uniforms: { paint: { value: paint } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
      attribute vec2 edgeLife;
      varying vec2 uvLife;
      void main() {
        uvLife=edgeLife;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform vec3 paint;
      varying vec2 uvLife;
      void main(){
        float d=abs(uvLife.x);
        float body=1.-smoothstep(.06,1.,d);
        float life=uvLife.y;
        vec3 hue=mix(paint,vec3(1.,.98,.85),life*.26*body);
        gl_FragColor=vec4(hue,.59*body*life*life);
        #include <colorspace_fragment>
      }`,
  })
  mat.forceSinglePass = true
  const mesh = new T.Mesh(geo, mat)
  mesh.frustumCulled = false
  mesh.renderOrder = 5
  const points = Array.from({ length: size }, () => new T.Vector3())
  const lives = new Float32Array(size)
  let count = 0
  const write = (x: number, y: number, z: number, life: number) => {
    lives[count] = life
    points[count++].set(x, y, z)
  }
  const axis = new T.Vector3(),
    normal = new T.Vector3(),
    old = new T.Vector3(),
    eye = new T.Vector3()
  function update(
    motion: Motion | undefined,
    head: Point,
    camera: T.PerspectiveCamera,
    colour: string,
    height: number,
  ) {
    count = 0
    mesh.visible = false
    if (!motion) return
    tail(motion, head, write)
    if (count < 2) return
    old.setFromMatrixColumn(camera.matrixWorld, 0)
    const pixel = 2 / (height * camera.projectionMatrix.elements[5])
    for (let i = 0; i < count; i++) {
      const centre = points[i]
      axis.subVectors(points[Math.max(0, i - 1)], points[Math.min(count - 1, i + 1)])
      eye.subVectors(camera.position, centre)
      normal.crossVectors(axis, eye)
      if (normal.lengthSq() < 1e-10) normal.copy(old)
      else normal.normalize()
      // Keep the ribbon from twisting through itself at a sharp bank.
      if (old.dot(normal) < 0) normal.negate()
      old.copy(normal)
      const life = lives[i]
      const radius = Math.max(R * 0.77, pixel * eye.length() * 1.75) * (0.18 + 0.82 * life)
      normal.multiplyScalar(radius)
      positions.setXYZ(i * 2, centre.x - normal.x, centre.y - normal.y, centre.z - normal.z)
      positions.setXYZ(i * 2 + 1, centre.x + normal.x, centre.y + normal.y, centre.z + normal.z)
      alpha.setXY(i * 2, -1, life)
      alpha.setXY(i * 2 + 1, 1, life)
    }
    paint.set(colour === colors[0] ? '#65ffe0' : colour === colors[7] ? '#61bfff' : colour)
    positions.needsUpdate = alpha.needsUpdate = true
    geo.setDrawRange(0, (count - 1) * 6)
    mesh.visible = true
  }
  return { mesh, update }
}

function fountain() {
  const quad = new T.PlaneGeometry(2, 2)
  const geo = new T.InstancedBufferGeometry()
  geo.setAttribute('position', quad.getAttribute('position'))
  geo.setIndex(quad.index)
  const count = 115
  const tickets = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4)
  // Evenly distributed directions. Two different sequences vary the speed
  // and start time independently, identically on every visit to the clip.
  for (let i = 0; i < count; i++)
    tickets.setXYZW(i, i, i * 2.39996323, (i * 0.754877666) % 1, (i * 0.56984029) % 1)
  geo.setAttribute('ticket', tickets)
  geo.instanceCount = count
  const uniforms = { time: { value: 0 }, pixel: { value: 0 } }
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float time;
      uniform float pixel;
      attribute vec4 ticket;
      varying vec2 q;
      varying vec3 hue;
      varying float strength;
      varying float kind;
      void main(){
        q=position.xy;
        float id=ticket.x;
        float a=ticket.y;
        float u=ticket.z;
        float v=ticket.w;
        vec2 ray=vec2(cos(a),sin(a));
        vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);
        float px=-mv.z*pixel;
        // White-gold heart, mint light and a few coral stars.
        hue=mix(vec3(.10,1.,.7),vec3(1.,.67,.16),step(.48,v));
        if(v>.86)hue=vec3(1.,.20,.145);
        strength=1.;
        kind=0.;
        if(id<.5) {
          kind=2.;
          hue=vec3(.39,1.,.79);
          mv.xy+=q*max(px*12.,.22+.33*time);
          strength=(1.-smoothstep(.05,.52,time))*.63;
        }else if(id<7.) {
          kind=1.;
          float t=max(0.,time-u*.067);
          float h=(id<1.5 ? 1.65 : .74+v*.63)*(1.-exp(-12.*t));
          float x=.5+.5*q.y;
          float width=id<1.5?.14:.024+.01*v;
          float drift=id<1.5?0.:.062+.09*u*x*x;
          vec3 pos=vec3(ray.x*drift,h*x,ray.y*drift);
          mv=modelViewMatrix*vec4(pos,1.);
          mv.x+=q.x*(1.-x*.64)*max(px*1.25,width);
          strength=.88*smoothstep(0.,.03,t)*(1.-smoothstep(.12,.58,t));
          if(id<1.5) hue=vec3(.5,1.,.73);
        }else if(id<7.5){
          kind=3.;
          float tg=clamp(time*1.77,0.,1.);
          float rad=.149+.34*tg*(2.-tg);
          mv=modelViewMatrix*vec4(q.x*rad,0.,q.y*rad,1.);
          strength=.76*(1.-tg)*(1.-tg);
          hue=vec3(.31,1.,.72);
        }else{
          float t=max(0.,time-.018-v*.151);
          vec3 velocity=vec3(ray.x*(.47+v*1.31),1.93+u*2.33,ray.y*(.47+v*1.31));
          vec3 pos=velocity*t;
          pos.y-=5.9*t*t;
          mv=modelViewMatrix*vec4(pos,1.);
          vec3 tangent=velocity-vec3(0.,11.8*t,0.);
          vec2 speed=(modelViewMatrix*vec4(tangent,0.)).xy;
          vec2 dir=normalize(speed+vec2(.0001));
          vec2 crossway=vec2(dir.y,-dir.x);
          float r=max(px*1.45,.005+v*.008);
          if(mod(id,7.)<.5) {
            kind=4.;
            mv.xy+=q*max(px*3.2,.027+.01*u);
          }else mv.xy+=q.x*crossway*r+q.y*dir*(r+length(speed)*(.003+u*.014));
          strength=smoothstep(.0,.08,t)*(1.-smoothstep(.32,.68+u*.14,t))*smoothstep(-.01,.07,pos.y);
        }
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      varying vec2 q;
      varying vec3 hue;
      varying float kind;
      varying float strength;
      void main() {
        float d=length(q);
        float body=1.-smoothstep(.32,1.,d);
        float core=1.-smoothstep(.03,.67,d);
        if(kind>3.5) {
          vec2 uv=abs(q);
          float spokes=(1.-smoothstep(.0,.22,min(uv.x,uv.y)))*(1.-smoothstep(.0,.97,d));
          body=max(spokes,1.-smoothstep(.05,.4,d));
          core=1.-smoothstep(.03,.24,d);
        }else if(kind>2.5){
          body=1.-smoothstep(.013,.065,abs(.88-d));
          core=body*.61;
        }else if(kind>1.5) {
          body=pow(max(0.,1.-d),2.);
        }else if(kind>.5) {
          float h=.5+.5*q.y;
          float s=abs(q.x);
          core=1.-smoothstep(.01,.18,s);
          body=(.5*(1.-smoothstep(0.,.95,s))+core*.47)*(1.-smoothstep(.0,1.,h));
        }
        gl_FragColor=vec4(mix(hue,vec3(1.,1.,.9),core*.83),body*strength);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.frustumCulled = false
  mesh.renderOrder = 6
  function update(time: number | undefined, cup: Point, camera: T.PerspectiveCamera, height: number) {
    mesh.visible = time !== undefined && time >= 0 && time < afterglow
    if (!mesh.visible) return
    mesh.position.set(cup.x, cup.y + 0.012, cup.z)
    uniforms.time.value = time!
    uniforms.pixel.value = 2 / (height * camera.projectionMatrix.elements[5])
  }
  return { mesh, update }
}

export function shotEffects() {
  const trail = ribbon(),
    spark = fountain()
  const group = new T.Group()
  group.add(trail.mesh, spark.mesh)
  group.visible = false
  function update(
    motion: Motion | undefined,
    head: Point,
    cup: Point,
    camera: T.PerspectiveCamera,
    colour: string,
    height: number,
  ) {
    trail.update(motion, head, camera, colour, height)
    spark.update(motion?.cup, cup, camera, height)
    group.visible = trail.mesh.visible || spark.mesh.visible
  }
  return { group, update }
}
