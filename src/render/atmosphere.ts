import * as T from 'three'
import { CUP, CUP_DEPTH, WATER, type Course } from '../course/geometry'
import { clamp, type Place } from '../course/model'
import { WORLD_LAYER, type SceneTime } from './types'
import { disposeTree, markLayer } from './art'

/** One shared solar elevation drives the sky, sea, fog, key light and lanterns. */
const palettes: Record<Place, [number, number, number, number, number]> = {
  krabi: [0x3587a7, 0xffcb88, 0x087681, 0x42c8bb, 0.47],
  tylosand: [0x428bc4, 0xffe6c6, 0x317da1, 0x95d6ce, -0.52],
  stockholm: [0x4c8fc1, 0xffe0b0, 0x16465b, 0x68b4c6, 0.68],
  vik: [0x445667, 0xbcc9c9, 0x173644, 0x759ca2, -0.4],
  kinderdijk: [0x467eae, 0xffebc7, 0x315e5c, 0x8db79a, 0.4],
  madeira: [0x1465a5, 0xffdfb1, 0x06447d, 0x36c8d3, 0.72],
  wadi: [0x497ba2, 0xffc686, 0xba5e38, 0xe59968, -0.28],
  kyoto: [0x558d99, 0xffe4b7, 0x204638, 0x48a987, -0.36],
  singapore: [0x333673, 0xf78e81, 0x143056, 0x3371ac, 0.63],
}
const rgb = (hex: number) => new T.Color(hex).convertLinearToSRGB()
const noise = `
float hash(vec2 p){
  vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float noise2(vec2 uv){
  vec2 i=floor(uv), f=fract(uv);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float cloud(vec2 p){
  return .54*noise2(p)+.265*noise2(2.07*p)+.13*noise2(4.31*p)+.065*noise2(8.7*p);
}
`
const skyFragment = `
uniform vec3 sun, zenith, horizon;
uniform float time, day, storm;
varying vec3 dir;
${noise}
void main(){
  vec3 rd=normalize(dir);
  float h=max(0.,rd.y);
  float d=distance(rd,sun);
  vec3 rim=mix(vec3(.91,.34,.41),horizon,smoothstep(0.,.61,day));
  vec3 high=mix(vec3(.046,.060,.23),zenith,smoothstep(.02,.73,day));
  vec3 mid=mix(vec3(.35,.22,.53),vec3(.99,.52,.39),smoothstep(.0,.54,day));
  mid=mix(mid,zenith,smoothstep(.48,.92,day)*.81+storm*.16);
  vec3 col=mix(rim,mid,smoothstep(0.,.245,h));
  col=mix(col,high,smoothstep(.075,.59,h));
  vec2 p=rd.xz/(h+.035);
  vec2 uv=p*vec2(.51,.89)+vec2(.0016*time,7.);
  float a=cloud(uv);
  float b=cloud(uv*vec2(1.7,3.8)+a);
  float cover=smoothstep(.535-storm*.14,.69-storm*.14,a*.74+b*.26);
  cover*=smoothstep(.016,.14,h);
  vec3 lit=mix(vec3(.88,.37,.45),vec3(1.,.945,.84),day);
  vec3 shade=mix(vec3(.18,.12,.33),vec3(.56,.68,.77),day);
  vec3 puff=mix(lit,shade,smoothstep(.47,.80,a));
  col=mix(col,puff,cover*.88);
  col+=smoothstep(.55,.75,b)*.085*(1.-cover)*smoothstep(.0,.16,h);
  float strength=smoothstep(.03,.24,day)*(1.-storm*.83);
  col+=vec3(1.,.67,.26)*(.36*exp(-8.4*d)+.19*exp(-1.92*d))*strength;
  col=mix(col,vec3(1.,1.,.87),strength*(1.-smoothstep(.047,.050,d)));
  col+=vec3(1.,.87,.59)*exp(-28.*d)*strength;
  vec2 skyPix=floor(rd.xy*410.);
  col+=(1.-smoothstep(.09,.34,day))*step(.997,hash(skyPix))*.85*smoothstep(.1,.45,h);
  col+=.008*(hash(gl_FragCoord.xy)-.5);
  gl_FragColor=vec4(pow(clamp(col,0.,1.),vec3(2.2)),1.);
  #include <colorspace_fragment>
}
`
const oceanFragment = `
uniform float time,day,reflecting,desert;
#ifdef LOW_CUP
uniform vec2 pocket;
#endif
uniform vec3 sun,deep,shallow,horizon;
uniform vec2 wind;
uniform sampler2D reflection;
varying vec3 world;
varying vec4 projectPos;
${noise}
void main(){
  #ifdef LOW_CUP
    if(distance(world.xz,pocket)<${CUP}) discard;
  #endif
  vec3 eye=cameraPosition-world;
  float dist=length(eye);
  eye=normalize(eye);
  vec2 p=world.xz+wind*.021*time;
  float amp=1.+.13*length(wind);
  float wave=noise2(p*vec2(.89,3.68)+time*vec2(.18,-.43));
  float wave2=noise2(p*vec2(1.39,7.63)+time*vec2(-.21,.55)+wave);
  float chop=(wave+.47*wave2-.73)*amp;
  vec3 normal=normalize(vec3((wave2-.5)*.136*amp,1.,chop*.24));
  vec3 ray=reflect(-eye,normal);
  float fres=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
  vec3 base=mix(deep,shallow,.17+.67*noise2(world.xz*.19)+chop*.2);
  base*=.43+.75*day;
  vec3 reflected=mix(horizon,vec3(.19,.28,.52),abs(ray.y))*(.44+.64*day);
  if(reflecting>.5){
    vec2 screen=projectPos.xy/projectPos.w*.5+.5;
    vec2 uv=vec2(screen.x,1.-screen.y)+vec2((wave2-.5)*.015,chop*.061);
    reflected=pow(max(texture2D(reflection,clamp(uv,.002,.998)).rgb,vec3(0.)),vec3(.4545));
  }
  vec3 color=mix(base,reflected,.27+.58*fres);
  float split=distance(normalize(ray.xz+.0001),normalize(sun.xz));
  float glint=exp(-19.*split)*pow(max(0.,1.-abs(ray.y-sun.y)*1.48),2.);
  float shine=smoothstep(.04,.31,day);
  color+=vec3(1.,.60,.24)*glint*shine*(.82+smoothstep(.47,.67,wave2));
  color+=vec3(1.,.92,.68)*shine*pow(max(0.,dot(ray,sun)),780.)*1.72;
  color+=smoothstep(.754,.86,wave2*.58+.42*wave)*vec3(.42,.51,.47)*amp*.43;
  color=mix(color,horizon*(.44+.68*day),smoothstep(42.,148.,dist)*.75);
  if(desert>.5){
    float dune=sin(1.4*world.z+noise2(world.xz*.42)*6.);
    color=mix(deep,shallow,.48+.27*noise2(world.xz*.27)+.14*dune+.1*hash(world.xz*82.));
  }
  gl_FragColor=vec4(pow(clamp(color,0.,1.),vec3(2.2)),1.);
  #include <colorspace_fragment>
}
`
export class Atmosphere {
  group = new T.Group()
  hemi = new T.HemisphereLight()
  key = new T.DirectionalLight()
  fog = new T.FogExp2(0xffcc99)
  private sky: T.Mesh<T.SphereGeometry, T.ShaderMaterial>
  private water: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>
  private uniforms
  private rt = new T.WebGLRenderTarget(512, 288, { depthBuffer: true })
  private mirror = new T.PerspectiveCamera()
  private frame = 0
  private place: Place
  private angle: number
  constructor(c: Course) {
    this.place = c.hole.conditions.place
    const [zenith, horizon, deep, shallow, angle] = palettes[this.place]
    this.angle = angle
    this.uniforms = {
      sun: { value: new T.Vector3() },
      zenith: { value: rgb(zenith) },
      horizon: { value: rgb(horizon) },
      deep: { value: rgb(deep) },
      shallow: { value: rgb(shallow) },
      storm: { value: this.place === 'vik' ? 1 : 0 },
      time: { value: 0 },
      day: { value: 0.6 },
      wind: { value: new T.Vector2() },
      pocket: { value: new T.Vector2() },
      reflection: { value: this.rt.texture },
      reflecting: { value: 0 },
      desert: { value: this.place === 'wadi' ? 1 : 0 },
    }
    this.sky = new T.Mesh(
      new T.SphereGeometry(195, 28, 18),
      new T.ShaderMaterial({
        uniforms: this.uniforms,
        side: T.BackSide,
        depthWrite: false,
        vertexShader: `varying vec3 dir;
        void main(){
          dir=position;
          vec4 pos=projectionMatrix*modelViewMatrix*vec4(position,1.);
          gl_Position=pos.xyww;
        }`,
        fragmentShader: skyFragment,
      }),
    )
    // Draw the opaque course first. Depth rejection then saves the procedural
    // water and cloud shading on covered pixels, including in the reflection.
    this.sky.renderOrder = 80
    markLayer(this.sky, WORLD_LAYER)
    this.water = new T.Mesh(
      new T.PlaneGeometry(340, 340),
      new T.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: `varying vec3 world;varying vec4 projectPos;
      void main(){
        vec4 wp=modelMatrix*vec4(position,1.);
        world=wp.xyz;
        projectPos=projectionMatrix*viewMatrix*wp;
        gl_Position=projectPos;
      }`,
        fragmentShader: oceanFragment,
      }),
    )
    this.setCup(c)
    this.water.renderOrder = 70
    this.water.rotation.x = -Math.PI / 2
    this.water.position.y = WATER
    this.key.castShadow = true
    const cam = this.key.shadow.camera
    Object.assign(cam, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 87 })
    cam.updateProjectionMatrix()
    this.key.shadow.bias = -0.00028
    this.key.shadow.normalBias = 0.018
    this.key.shadow.mapSize.set(1024, 1024)
    this.key.layers.enableAll()
    this.hemi.layers.enableAll()
    this.group.add(this.sky, this.water, this.hemi, this.key, this.key.target)
  }
  // A low green may have its cup bottom below the sea plane. Only compile a
  // cutout for that case, keeping early depth rejection on ordinary courses.
  setCup(c: Course) {
    const low = c.cup.y - CUP_DEPTH <= WATER && c.hole.parts.some((p) => p.kind === 'cup')
    const m = this.water.material
    this.uniforms.pocket.value.set(c.cup.x, c.cup.z)
    if (low !== Boolean(m.defines.LOW_CUP)) {
      if (low) m.defines.LOW_CUP = 1
      else delete m.defines.LOW_CUP
      m.needsUpdate = true
    }
  }
  update(time: SceneTime, cam: T.PerspectiveCamera, focus: T.Vector3) {
    // Keep sea-level haze on the horizon. A camera lifted to inspect a small
    // green should still be able to distinguish rail, turf and sand from above.
    const altitude = Math.max(1, cam.position.y - focus.y)
    this.fog.density = Math.min(this.place === 'vik' ? 0.024 : 0.011, 0.225 / altitude)
    const u = this.uniforms
    u.time.value = time.reduced ? 0 : time.seconds
    u.wind.value.set(time.wind.x, time.wind.z)
    const day = (u.day.value = time.daylight)
    // Frame the same sunset on narrow screens. Lighting and reflections share this vector.
    const azimuth = this.place === 'krabi' ? this.angle * clamp(cam.aspect * 0.69, 0.28, 1) : this.angle
    const sun = u.sun.value.set(azimuth, day * day * 0.42 - 0.039, -1).normalize()
    this.sky.position.copy(cam.position)
    this.water.position.x = cam.position.x
    this.water.position.z = cam.position.z
    // World-space sampling keeps waves the same size as the survey expands.
    this.water.scale.setScalar(
      Math.max(1, (cam.position.distanceTo(focus) * Math.max(cam.aspect, 1)) / 85),
    )
    this.hemi.color.set(0xc0caff).lerp(new T.Color(0xfff6e8), day)
    this.hemi.groundColor.set(0x756184).lerp(new T.Color(0xd3a276), day)
    this.hemi.intensity = 1.48 + day * 0.71
    this.key.color
      .set(0xdbafff)
      .lerp(new T.Color(0xffcf91), clamp(day * 2, 0, 1))
      .lerp(new T.Color(0xfff2d5), day ** 2)
    this.key.intensity = (1.03 + day * 2.39) * (this.place === 'vik' ? 0.61 : 1)
    this.key.target.position.set(Math.round(focus.x), 0, Math.round(focus.z))
    this.key.position.copy(this.key.target.position).addScaledVector(sun, 31)
    this.key.position.y += 16 + day * 6
    this.fog.color
      .set(0x694e80)
      .lerp(new T.Color(0xffbd8c), clamp(day * 1.75, 0, 1))
      .lerp(new T.Color(0xbdd7dd), day ** 2)
    if (this.place === 'vik') this.fog.color.set(0xa6b8bf)
  }
  reflect(
    renderer: T.WebGLRenderer,
    scene: T.Scene,
    cam: T.PerspectiveCamera,
    detail: SceneTime['detail'],
  ) {
    const active = this.place !== 'wadi' && detail !== 'low' && cam.position.y < 16
    this.uniforms.reflecting.value = active ? 1 : 0
    if (!active || this.frame++ % (detail === 'high' ? 2 : 4)) return
    const view = this.mirror
    view.copy(cam)
    view.layers.set(WORLD_LAYER)
    view.position.y = 2 * WATER - cam.position.y
    const dir = cam.getWorldDirection(new T.Vector3())
    dir.y *= -1
    view.lookAt(dir.add(view.position))
    if (view.view?.enabled) {
      view.view.offsetY *= -1
      view.updateProjectionMatrix()
    }
    const size = detail === 'high' ? 640 : 320
    this.rt.setSize(size, Math.round(size / cam.aspect))
    this.sky.position.copy(view.position)
    const last = renderer.getRenderTarget()
    const shadows = renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate = false
    renderer.setRenderTarget(this.rt)
    renderer.render(scene, view)
    renderer.setRenderTarget(last)
    renderer.shadowMap.autoUpdate = shadows
    this.sky.position.copy(cam.position)
  }
  backdrop(show: boolean) {
    this.sky.visible = show
    this.water.visible = show
  }
  dispose() {
    this.rt.dispose()
    disposeTree(this.group)
  }
}
