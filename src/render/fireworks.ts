/** NEXTGEN PUTT · Created by Johan Caripson
 * A deterministic shell, a time-delayed tail and a field of fading embers
 * share a single instanced draw. No per-frame particle allocation or physics.
 */
import * as T from 'three'
import { type Point, point } from '../course/model'
import { afterglow, shells } from '../replay/flight'
import type { CupOrbit } from './cup-orbit'

import { shows, burstVelocity, type Display } from './particles/festival'
// Indices into a four-colour venue palette, reseated without GPU uploads.
const pearl = 3,
  gold = 2,
  pink = 1,
  ice = 0
const star = 0,
  ember = 1,
  glow = 2,
  ring = 3,
  diamond = 4,
  flare = 5
function stars() {
  const birth: number[] = [],
    speed: number[] = [],
    shape: number[] = [],
    tints: number[] = [],
    tail: number[] = []
  const centre = point(),
    still = point()
  let seed = 19071965
  function toss() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  function dot(
    p: Point,
    time: number,
    v: Point,
    drag: number,
    gravity: number,
    r: number,
    life: number,
    type: number,
    ink: number,
    alpha: number,
    delay = 0,
    angle = 0,
    speedScale = 0,
  ) {
    birth.push(p.x, p.y, p.z, time)
    speed.push(v.x, v.y, v.z, drag)
    shape.push(r, life, gravity, type)
    tints.push(ink, angle, speedScale, alpha)
    tail.push(delay, toss())
  }
  // Two grazing waves of light spill over the lip before the rising stars.
  dot(centre, 0, still, 0, 0, 0.91, 0.67, ring, pearl, 0.9)
  dot(centre, 0.12, still, 0, 0, 0.69, 0.78, ring, ice, 0.65)
  dot(centre, 0, still, 0, 0, 0.48, 0.42, glow, pearl, 0.99)
  for (let i = 0; i < 94; i++) {
    const a = 2.39996323 * i,
      f = 0.44 + toss() * 1.59
    const v = point(f * Math.cos(a), 1.53 + 2.17 * toss(), f * Math.sin(a))
    const time = toss() * 0.34
    const life = 0.45 + toss() * 0.45
    dot(
      centre,
      time,
      v,
      1.44,
      6,
      0.019 + 0.022 * toss(),
      life,
      i % 8 === 0 ? diamond : star,
      i % 3 ? pearl : gold,
      1,
    )
    dot(centre, time, v, 1.44, 6, 0.017, life * 0.78, ember, gold, 0.78, 0.033)
  }
  for (const [k, s] of shells.entries()) {
    const top = point(s.x, s.y, s.z),
      rise = s.burst - s.launch
    const launch = point(top.x / rise, top.y / rise + 1.6 * rise, top.z / rise)
    const tint = [ice, pink, gold][k]
    dot(centre, s.launch, launch, 0, 3.2, 0.154, rise, diamond, pearl, 1)
    dot(centre, s.launch, launch, 0, 3.2, 0.23, rise, glow, tint, 0.8)
    for (let i = 0; i < 24; i++) {
      const n = i / 24
      const v = point(
        launch.x + (toss() - 0.5) * 0.23 * n,
        launch.y,
        launch.z + (toss() - 0.5) * 0.23 * n,
      )
      dot(
        centre,
        s.launch,
        v,
        0,
        3.2,
        0.074 - 0.048 * n,
        rise,
        ember,
        i % 3 ? pearl : tint,
        1 - n * 0.68,
        0.014 * i,
      )
    }
    const crown = k === 2
    dot(top, s.burst, still, 0, 0, crown ? 0.82 : 0.61, 0.38, glow, tint, 0.94)
    dot(top, s.burst, still, 0, 0, crown ? 0.72 : 0.52, 0.24, flare, pearl, 0.93)
    dot(centre, s.burst, still, 0, 0, 1.19, 0.47, ring, tint, 0.56)
    // The highest shell opens into a larger double chrysanthemum. Its
    // heavier gold comets turn over and shed a shower of hanging sparks.
    const count = crown ? 147 : 78
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996323 + k * 1.6
      const u = ((i + 0.5) / count) * 2 - 1,
        r = Math.sqrt(1 - u * u)
      const core = i % 4 === 0
      const power = (core ? 0.56 : 1) * (crown ? 3.77 : 3.03) * (0.84 + 0.27 * toss())
      const v = point(r * Math.cos(a) * power, u * power + 0.49, r * Math.sin(a) * power * 0.82)
      const begin = s.burst + toss() * 0.028
      const drag = crown ? 2.36 : 2.79,
        gravity = crown ? 2.54 : 2.05
      const life = (crown ? 0.79 : 0.69) + toss() * (crown ? 0.55 : 0.35)
      const colour = core ? pearl : i % 5 === 0 ? (crown ? pink : gold) : tint
      const size = (crown ? 0.049 : 0.044) * (0.8 + toss() * 0.58)
      const shimmer = i % 10 === 0
      dot(
        top,
        begin,
        v,
        drag,
        gravity,
        size * (shimmer ? 1.6 : 1),
        life,
        shimmer ? diamond : star,
        colour,
        1,
        0,
        a,
        power,
      )
      const length = core ? 3 : crown ? 9 : 6
      for (let j = 1; j <= length; j++) {
        const f = j / length
        const lag = (crown ? 0.221 : 0.143) * f * (0.85 + 0.22 * toss())
        dot(
          top,
          begin,
          v,
          drag,
          gravity,
          size * (0.85 - 0.44 * f),
          life * (1 - 0.18 * f),
          ember,
          j > 3 ? gold : colour,
          0.91 - 0.65 * f,
          lag,
          a,
          power,
        )
      }
    }
  }
  const quad = new T.PlaneGeometry(2, 2)
  const geo = new T.InstancedBufferGeometry()
  geo.setAttribute('position', quad.getAttribute('position'))
  geo.setIndex(quad.index)
  const inst = (name: string, source: number[], itemSize = 4) =>
    geo.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(source), itemSize))
  inst('birth', birth)
  inst('velocity', speed)
  inst('shape', shape)
  inst('ink', tints)
  inst('wake', tail, 2)
  geo.instanceCount = birth.length / 4
  return geo
}

export function fireworks() {
  const uniforms = {
    palette: { value: shows.krabi.lights },
    formation: { value: shows.krabi.form },
    clock: { value: 0 },
    pixel: { value: 0 },
    sizeFactor: { value: 1 },
  }
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
      uniform float clock;
      uniform float pixel;
      uniform float sizeFactor;
      uniform vec3 palette[4],formation;
      attribute vec4 birth;
      attribute vec4 velocity;
      attribute vec4 shape;
      attribute vec4 ink;
      attribute vec2 wake;
      varying vec2 q;
      varying vec4 tint;
      varying vec2 stage;
      void main(){
        float t=clock-birth.w-wake.x;
        float age=t/shape.y;
        float kind=shape.w;
        stage=vec2(kind,age);
        q=position.xy;
        tint=vec4(palette[int(ink.x)],ink.w);
        if(age<0.||age>=1.){
          gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
        float drag=velocity.w;
        float gravity=shape.z;
        vec3 origin=velocity.xyz;
        ${burstVelocity}
        float fade=exp(-drag*t);
        float flight=drag>.001?(1.-fade)/drag:t;
        vec3 p=birth.xyz+origin*flight;
        p.y-=.5*gravity*t*t;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        float px=-mv.z*pixel;
        float r=shape.x*sizeFactor;
        if(kind>2.5&&kind<3.5) {
          float radius=.163+(shape.x-.163)*age*(2.-age);
          mv=modelViewMatrix*vec4(q.x*radius,.0,q.y*radius,1.);
          tint.a*=pow(1.-age,1.35);
        }else if(kind>1.5&&kind<2.5 || kind>4.5){
          mv.xy+=q*r*(.64+.79*age);
          tint.a*=1.-smoothstep(.0,1.,age);
        }else{
          vec3 dt=origin*fade-vec3(0.,gravity*t,0.);
          vec3 vel=(modelViewMatrix*vec4(dt,0.)).xyz;
          vec2 dir=vel.xy-mv.xy*vel.z/min(-.01,mv.z);
          float extent=length(dir);
          dir=(extent>.001)?dir/extent:vec2(0.,1.);
          float wink=mix(1.,.66+.34*sin(wake.y*42.+t*(12.+wake.y*20.)),smoothstep(.21,.76,age));
          r=max(px*(kind>3.5?3.9:kind<.5?2.45:1.55),r*(1.-age*.37))*wink;
          if(kind>3.5) mv.xy+=q*r;
          else {
            float streak=min(r*2.7,extent*(kind<.5?.012:.006));
            mv.xy+=vec2(dir.y,-dir.x)*r*q.x+dir*q.y*(r+streak);
          }
          tint.a*=smoothstep(-.018,.036,p.y)*smoothstep(0.,.04,age)*(1.-smoothstep(.55,1.,age));
        }
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      varying vec2 q;
      varying vec4 tint;
      varying vec2 stage;
      void main(){
        float d=length(q);
        float kind=stage.x;
        float age=stage.y;
        float body=1.-smoothstep(.07,.96,d);
        float core=1.-smoothstep(.03,.46,d);
        if(kind>3.5) {
          vec2 uv=abs(q);
          float width=kind>4.5?.057:.145;
          float spokes=(1.-smoothstep(.0,width,min(uv.x,uv.y)))*(1.-smoothstep(.02,.99,d));
          body=max(spokes,body*body);
          core=1.-smoothstep(.03,.34,d);
        }else if(kind>2.5){
          float rim=abs(d-.915);
          body=.54*(1.-smoothstep(.003,.051,rim))+.36*(1.-smoothstep(.015,.42,rim));
          core=1.-smoothstep(.003,.026,rim);
        }else if(kind>1.5) {
          body=pow(max(0.,1.-d),2.6);
          core=1.-smoothstep(.024,.36,d);
        }else if(kind>.5) {
          core*=.48;
        }
        vec3 c=mix(tint.rgb,vec3(1.,.98,.83),core*(.93-.21*age));
        gl_FragColor=vec4(c,min(1.,(body*body*.62+core*.44+.23*body)*tint.a));
        #include <colorspace_fragment>
      }`,
  })
  mat.forceSinglePass = true
  const mesh = new T.Mesh(stars(), mat)
  mesh.frustumCulled = false
  mesh.renderOrder = 6
  function update(
    time: number | undefined,
    cup: Point,
    camera: T.PerspectiveCamera,
    height: number,
    orbit?: CupOrbit,
    show: Display = shows.krabi,
  ) {
    mesh.visible = time !== undefined && time >= 0 && time < afterglow
    if (!mesh.visible) return
    mesh.position.set(cup.x, cup.y + 0.012, cup.z)
    mesh.rotation.y = orbit?.fireAngle ?? 0
    const scale = orbit?.scale ?? 1
    mesh.scale.setScalar(scale)
    uniforms.palette.value = show.lights
    uniforms.formation.value = show.form
    uniforms.sizeFactor.value = scale
    uniforms.clock.value = time!
    uniforms.pixel.value = 2 / (height * camera.projectionMatrix.elements[5])
  }
  return { mesh, update }
}
