import * as T from 'three'
import { DEG, seeded, type Conditions, type Point, type Weather } from '../course/model'
import { WATER_LAYER, type SceneTime } from './types'
import { petalShape, petalVertex } from './objects/petal'
import { disposeTree } from './art'

const styles = {
  rain: [1, 2840],
  snow: [2, 1344],
  petals: [3, 526],
  fireflies: [4, 224],
} as const

/** One draw for all falling particles. Each instance has a fixed world-space
 * seed and its position is a pure function of recorded time and wind. Wrap
 * around the view in world units so orbiting does not move the weather. */
function particles(petals: boolean) {
  const max = petals ? styles.petals[1] : styles.rain[1]
  const seeds = new Float32Array(max * 4),
    rand = seeded(1914)
  for (let i = 0; i < seeds.length; i++) seeds[i] = rand()
  const g = new T.InstancedBufferGeometry()
  if (petals) petalShape(g)
  else {
    g.setIndex([0, 1, 2, 2, 3, 0])
    g.setAttribute(
      'position',
      new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
    )
  }
  g.setAttribute('seed', new T.InstancedBufferAttribute(seeds, 4))
  const uniforms = {
    seconds: { value: 0 },
    gust: { value: new T.Vector2() },
    mean: { value: new T.Vector2() },
    centre: { value: new T.Vector3() },
    ball: { value: new T.Vector3() },
    cup: { value: new T.Vector3() },
    sun: { value: new T.Vector3() },
    effect: { value: 0 },
    bright: { value: 1 },
  }
  const mat = new T.ShaderMaterial({
    uniforms,
    defines: petals ? { NG_PETALS: 1 } : {},
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
    side: T.DoubleSide,
    vertexShader: `attribute vec4 seed;
    uniform vec3 centre,ball,cup,sun;
    uniform vec2 gust,mean;
    uniform float seconds,effect,bright;
    varying vec2 coord;
    varying vec4 pigment;
    // Keep the entire segment from lens to ball and cup clear, including a
    // short camera chasing the ball. A smooth edge avoids popping on a pan.
    float sightline(vec3 p, vec3 subject){
      vec3 ray=subject-cameraPosition;
      float u=clamp(dot(p-cameraPosition,ray)/max(.0001,dot(ray,ray)),0.,1.);
      return smoothstep(.19,.57,length(p-cameraPosition-u*ray));
    }
    ${petals ? petalVertex : ''}
    void main(){
      bool rain=effect<1.5, snow=effect>1.5&&effect<2.5, petal=effect>2.5&&effect<3.5;
      float clock=seconds;
      float phase=seed.w*6.283185;
      float speed=rain?10.3:snow?.73:petal?.466:.0;
      float fall=clock*speed*(.82+.31*seed.x);
      float drift=rain?.41:snow?.29:petal?.26:.035;
      float swirl=sin(clock*1.173+phase);
      vec2 flutter=vec2(swirl,cos(.949*clock+phase*.826));
      vec2 bend=drift*(mean*clock+(gust-mean)*.28);
      vec2 anchor=seed.xz*20.+bend+flutter*(rain?.036:petal?.81:.37);
      vec3 p;
      p.xz=mod(anchor-centre.xz+10.,20.)-10.+centre.xz;
      float y=mod(seed.y*9.-fall-centre.y+1.,9.)-1.;
      if(effect>3.5)y=.39+seed.y*1.77+swirl*.32;
      p.y=centre.y+y;
      vec4 view=viewMatrix*vec4(p,1.);
      float dist=length(p-cameraPosition);
      float nearFade=smoothstep(petal?1.48:.78,petal?3.29:2.4,dist);
      nearFade*=sightline(p,ball)*sightline(p,cup);
      float edge=1.-smoothstep(8.,10.,length(p.xz-centre.xz));
      float opacity=nearFade*edge*smoothstep(-1.,-.66,y)*(1.-smoothstep(6.7,7.99,y));
      coord=position.xy;
      float size=.62+seed.w*.76;
      #ifdef NG_PETALS
       blossom(view,pigment,phase,size,opacity);
      #else
      float scale=max(1.,.218*dist);
      if(rain){
       vec2 current=gust*.0089;
       vec3 drop=mat3(viewMatrix)*vec3(current.x,-.094,current.y);
       vec2 dir=drop.xy/max(.0001,length(drop.xy));
       view.xy+=drop.xy*coord.y*size+vec2(dir.y,-dir.x)*.0046*scale*coord.x;
       pigment=vec4(.79,.909,1.,.475*opacity);
      }else if(snow){
       view.xy+=coord*(.014+.034*seed.x)*size;
       pigment=vec4(.95,.98,1.,.852*opacity);
      }else{
       view.xy+=coord*size*.177;
       float pulse=max(0.,sin(clock*2.15+phase*4.))*max(.36,cos(clock*.59+phase));
       pigment=vec4(.92,1.,.49,opacity*(.22+.942*pulse));
      }
      #endif
      gl_Position=projectionMatrix*view;
    }`,
    fragmentShader: `
    uniform float effect;
    varying vec2 coord;
    varying vec4 pigment;
    void main(){
      float r=length(coord);
      float alpha;
      if(effect<1.5)alpha=(1.-abs(coord.x))*(1.-coord.y*coord.y);
      else if(effect<2.5)alpha=1.-smoothstep(.36,1.,r);
      else if(effect<3.5)alpha=1.;
      else alpha=.416*pow(max(0.,1.-r),2.6)+.82*(1.-smoothstep(.051,.155,r));
      gl_FragColor=vec4(pigment.rgb,alpha*pigment.a);
    }`,
  })
  const obj = new T.Mesh(g, mat)
  obj.frustumCulled = false
  obj.renderOrder = 4
  obj.layers.set(WATER_LAYER)
  return { obj, uniforms }
}

/** Particle storage is only allocated in a setting that uses it. */
export class WeatherField {
  private field?: ReturnType<typeof particles>
  private style?: keyof typeof styles
  private amount = 1
  constructor(private parent: T.Group) {}
  set(env: Conditions) {
    const weather: Weather = env.weather ?? 'clear'
    // The light shower in Kyoto and the Studio petal effect share one
    // field. Deliberate weather choices replace the ambient effect.
    const automatic =
      (weather === 'clear' || weather === 'mist') && env.place === 'kyoto' && env.vegetation > 0
    const name = automatic ? 'petals' : weather
    this.amount = automatic ? Math.min(1, env.vegetation * 0.41) : 1
    const empty = name === 'clear' || name === 'mist'
    const petals = name === 'petals'
    if (this.field && (empty || petals !== (this.style === 'petals'))) {
      disposeTree(this.field.obj)
      this.field = undefined
      this.style = undefined
    }
    if (empty) return
    if (!this.field) {
      this.field = particles(petals)
      this.parent.add(this.field.obj)
    }
    this.style = name
    const { obj, uniforms } = this.field
    uniforms.mean.value.set(
      Math.sin(env.bearing * DEG) * env.wind,
      -Math.cos(env.bearing * DEG) * env.wind,
    )
    uniforms.effect.value = styles[name][0]
    obj.material.blending = name === 'fireflies' ? T.AdditiveBlending : T.NormalBlending
  }
  update(t: SceneTime, focus: T.Vector3, ball: Point, cup: Point, sun: T.Vector3) {
    if (!this.field || !this.style) return
    const { obj, uniforms } = this.field
    obj.visible = !t.plan && !t.survey && !t.reduced
    if (!obj.visible) return
    uniforms.seconds.value = t.seconds
    uniforms.centre.value.copy(focus)
    uniforms.ball.value.copy(ball)
    uniforms.cup.value.copy(cup)
    uniforms.sun.value.copy(sun)
    uniforms.gust.value.set(t.wind.x, t.wind.z)
    uniforms.bright.value = t.daylight
    obj.geometry.instanceCount = Math.floor(
      this.amount *
        styles[this.style][1] *
        (t.detail === 'high' ? 1 : t.detail === 'medium' ? 0.72 : 0.422),
    )
  }
}
