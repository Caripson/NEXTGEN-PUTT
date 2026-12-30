import { loadingFrame } from '../loading'
import * as T from 'three'
import type { Detail } from '../types'
import type { Course } from '../../course/geometry'
import { aerialShader, focusShader, focusLimit } from './aerial'
import { shutterShader } from './shutter'
import { environments } from '../environments'

/**
 * All passes read this frame only. No temporal history to smear the ball, leak a
 * previous camera after a cut, or keep a ghost of the guide over a replay.
 * Depth is measured in metres with the actual asymmetric game projection.
 */
const screen = `
varying vec2 vUV;
void main(){
  vUV=position.xy*.5+.5;
  gl_Position=vec4(position.xy,0.,1.);
}`
const common = `
varying vec2 vUV;
uniform sampler2D frame, zBuffer;
uniform vec2 pixel;
uniform vec3 clip;
uniform vec4 frustum;
uniform vec3 sunlight;
uniform float daylight;
float luma(vec3 x){return dot(x,vec3(.2126,.7152,.0722));}
float metres(vec2 pt){
  return clip.x/max(.000001, clip.y-texture2D(zBuffer,pt).r*clip.z);
}
vec3 xyz(vec2 pt){
  return vec3((pt*2.-1.+frustum.zw)*frustum.xy,-1.)*metres(pt);
}
float dither(vec2 p) {
  return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));
}`

// Half resolution. Use the closer of the two differences on each axis at
// discontinuities. A rail should shade the felt without tilting its normal.
const gather =
  common +
  `
vec3 delta(vec3 centre, vec2 span){
  vec3 a=xyz(vUV+span)-centre;
  vec3 b=centre-xyz(vUV-span);
  return abs(a.z)<abs(b.z)?a:b;
}
float shelter(vec3 pos){
  float d=-pos.z;
  if (d>=60.)return 0.;
  vec3 dx=delta(pos,vec2(pixel.x*2.,0.));
  vec3 dy=delta(pos,vec2(0.,pixel.y*2.));
  vec3 n=normalize(cross(dx,dy)+vec3(0.,0.,1.e-12));
  float radius=mix(.22,1.58,smoothstep(2.,21.,d));
  float radiusPx=min(76.,.5*radius/(pixel.y*d*frustum.y));
  // Stable interleaved angles. The disk samples are closer together near
  // the contact edge, for shadows at the scale of a golf ball or a nail.
  float angle=6.283185*dither(gl_FragCoord.xy);
  vec2 disc=vec2(cos(angle),sin(angle));
  float shade=0.;
  for(int i=0;i<STEPS;i++){
    float q=(float(i)+.45)/float(STEPS);
    vec2 samplePt=vUV+pixel*round(disc*(1.46+radiusPx*q*q));
    vec3 other=xyz(samplePt)-pos;
    float len2=max(dot(other,other),.0000001);
    float weight=max(0.,1.-len2/(radius*radius));
    float cone=dot(n,other)*inversesqrt(len2);
    shade+=max(0.,cone-.087)*weight*weight;
    disc=mat2(-.73737,.67549,-.67549,-.73737)*disc;
  }
  return min(.64,shade*(2.42/float(STEPS)))*(1.-smoothstep(25.,60.,d));
}
void main(){
  vec3 p=xyz(vUV);
  vec3 light=texture2D(frame,vUV).rgb;
  float L=luma(light);
  float glare=smoothstep(.43,.92,L)+.27*smoothstep(.80,1.,max(light.r,max(light.g,light.b)));
  // A low sun can light the mist beyond a headland. Only unoccluded sky
  // contributes. Its position follows the real projection, including roll.
  float sun=length((vUV-sunlight.xy)*vec2(pixel.y/pixel.x,1.));
  float corona=sunlight.z*exp(-sun*19.)*step(125.,-p.z);
  vec3 bloom=light*(.48*glare)+vec3(1.,.684,.293)*corona;
  gl_FragColor=vec4(bloom,shelter(p));
}
`

// Spread bright sources on a small surface. The alpha remains a local
// average of occlusion, so the sky never picks up a broad dark silhouette.
const spread =
  common +
  aerialShader +
  `
uniform sampler2D gathered;
void main(){
  vec2 p=pixel*2.;
  vec4 a=texture2D(gathered,vUV);
  vec4 b=texture2D(gathered,vUV+p*vec2(-1.,1.))
        +texture2D(gathered,vUV+p*vec2(-1.,-1.))
        +texture2D(gathered,vUV+p*vec2(1.,1.))
        +texture2D(gathered,vUV+p*vec2(1.,-1.));
  vec3 broad=a.rgb*.076+b.rgb*.041;
  vec2 ray=vec2(.528,.849);
  for(int i=0;i<12;i++){
    float k=(float(i)+.5)/12.;
    broad+=texture2D(gathered,vUV+ray*p*(1.5+8.8*k*k)).rgb*(.091-.055*k);
    ray=mat2(-.73737,.67549,-.67549,-.73737)*ray;
  }
  gl_FragColor=vec4(broad+haze(xyz(vUV)),a.a*.36+b.a*.16);
}`

// Preserve high-frequency detail on the carpet. Blend along strong edges
// rather than blurring every pixel of the green, including the pin and cup.
const develop =
  common +
  `
uniform sampler2D gathered, diffuse;
vec3 sampleColour(vec2 v){return texture2D(frame,v).rgb;}
${focusShader}
${shutterShader}
vec3 edges(vec3 a) {
  vec2 stepX=vec2(pixel.x,0.),stepY=vec2(0.,pixel.y);
  float l=luma(sampleColour(vUV-stepX));
  float r=luma(sampleColour(vUV+stepX));
  float t=luma(sampleColour(vUV+stepY));
  float b=luma(sampleColour(vUV-stepY));
  float c=luma(a);
  float low=min(c,min(min(l,r),min(t,b)));
  float high=max(c,max(max(l,r),max(t,b)));
  float contrast=high-low;
  if (contrast<max(.025,high*.17))return a;
  vec2 tangent=vec2(b-t,r-l);
  tangent*=inversesqrt(max(.0004,dot(tangent,tangent)));
  vec2 halfStep=pixel*tangent*.61;
  vec3 edge=(sampleColour(vUV-halfStep)+sampleColour(vUV+halfStep))*.5;
  float weight=clamp(abs(l+r+t+b-4.*c)/max(.001,contrast)*.63,.32,.94);
  #ifdef FINE
    vec3 wide=(sampleColour(vUV-halfStep*2.35)+sampleColour(vUV+halfStep*2.35))*.5;
    float level=luma(wide);
    edge=mix(edge,wide,.35*step(low,level)*step(level,high));
  #endif
  return mix(a,edge,weight);
}
void main() {
  vec3 colour=edges(sampleColour(vUV));
  #ifdef EDGES_ONLY
    vec3 bloom=vec3(0.);
  #else
  vec4 a=texture2D(gathered,vUV);
  vec4 b=texture2D(diffuse,vUV);
  float range=metres(vUV);
  colour=movingColour(colour,range);
  colour=scenery(colour,range);
  float ao=mix(b.a,a.a,.22)*(1.-smoothstep(27.,62.,range));
  vec3 bloom=b.rgb;
  #ifdef FINE
    vec2 spread=pixel*10.;
    vec3 extra=texture2D(diffuse,vUV+spread).rgb+
               texture2D(diffuse,vUV-spread).rgb+
               texture2D(diffuse,vUV+vec2(spread.x,-spread.y)).rgb+
               texture2D(diffuse,vUV+vec2(-spread.x,spread.y)).rgb;
    bloom=mix(bloom,extra*.25,.45);
  #endif
  colour*=1.-ao*vec3(1.,.976,.921);
  #endif
  // A cool sky fills shadow. Leave neutral whites and the player's pigment
  // intact while warming the bounced light on the sunlit edges.
  float y=luma(colour);
  vec3 shade=mix(vec3(.868,.994,1.103),vec3(.959,1.008,1.075),daylight);
  colour*=mix(shade,vec3(1.054,1.02,.985),smoothstep(.012,.43,y));
  // A soft toe with a neutral point at mid-grey. Tighten daylight
  // contrast without losing the markings on dark city greens.
  float toe=mix(.83,.56,smoothstep(.08,.58,daylight));
  colour*=mix(toe,1.12,smoothstep(.0,.40,y));
  colour=mix(vec3(luma(colour)),colour,1.072);
  colour=max(colour,vec3(0.));
  colour+=bloom*mix(.36,.185,daylight)*(1.-.72*min(1.,y));
  // Compress only the shoulder. Highlights keep their colour on wood and sky.
  vec3 bright=max(vec3(.0),colour-vec3(.79));
  colour+=bright/(1.+bright*3.48)-bright;
  vec2 at=vUV*2.-1.;
  float optical=dot(at,at);
  colour*=1.-.095*smoothstep(.22,1.86,optical);
  colour+=vec3(.00048,.00068,.00102);
  gl_FragColor=vec4(max(colour,vec3(0.)),1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb+=.004*(dither(gl_FragCoord.xy)-.5);
}`

function textureTarget() {
  return new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
}
export class Lens {
  private frame = new T.WebGLRenderTarget(1, 1, {
    colorSpace: T.SRGBColorSpace,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  })
  private light = textureTarget()
  private haze = textureTarget()
  private camera = new T.Camera()
  private px = new T.Vector2()
  private data = {
    frame: { value: this.frame.texture },
    zBuffer: { value: this.frame.depthTexture },
    gathered: { value: this.light.texture },
    diffuse: { value: this.haze.texture },
    pixel: { value: this.px },
    clip: { value: new T.Vector3() },
    frustum: { value: new T.Vector4() },
    sunlight: { value: new T.Vector3() },
    daylight: { value: 1 },
    motion: { value: null as T.Texture | null },
    exposing: { value: false },
    sharp: { value: 999 },
    viewToLight: { value: new T.Matrix4() },
    viewToWorld: { value: new T.Matrix4() },
    drift: { value: new T.Vector4() },
    solar: { value: new T.Vector3() },
    air: { value: new T.Vector4() },
    shadowAtlas: { value: null as T.Texture | null },
  }
  private shader = (fragmentShader: string) =>
    new T.ShaderMaterial({
      uniforms: this.data,
      vertexShader: screen,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
    })
  private shade = this.shader(gather)
  private blur = this.shader(spread)
  private finish = this.shader(develop)
  private triangle = new T.Mesh(new T.BufferGeometry(), this.shade)
  private quality?: Detail
  private dimensions = new T.Vector2()
  private lastTarget: T.WebGLRenderTarget | null = null
  enabled = true
  // The framebuffer selects a different output shader for every material.
  // Choose it with the graphics settings, never while adapting the raster
  // scale during play. Switching at a particular DPR can stall a whole putt.
  direct = false
  constructor() {
    this.triangle.geometry.setAttribute(
      'position',
      new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
    )
    this.triangle.frustumCulled = false
  }
  /** Compile for the same linear render target as begin(). Restore the
   * target synchronously, before waiting for a parallel compilation. */
  async prepare(
    r: T.WebGLRenderer,
    scene: T.Scene,
    camera: T.PerspectiveCamera,
    report: (fraction: number) => void,
    cancelled: () => boolean,
  ) {
    const gl = r.getContext()
    const parallel = gl.getExtension('KHR_parallel_shader_compile')
    // Keep driver submissions short. In particular, two players can be
    // compiling their first views at the same time. Use the actual scene
    // for lights/fog, without reparenting any of its objects.
    const models: T.Object3D[] = []
    scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Points || o instanceof T.Line || o instanceof T.Sprite)
        models.push(o)
    })
    const batch = new T.Group()
    const limit = 16
    const until = performance.now() + 12000
    const pending = new Set<WebGLProgram>()
    for (let i = 0; i < models.length; i += limit) {
      if (cancelled() || gl.isContextLost()) return
      const previous = r.getRenderTarget()
      const first = r.info.programs?.length ?? 0
      try {
        if (this.enabled && !this.direct) r.setRenderTarget(this.frame)
        batch.children = models.slice(i, i + limit)
        r.compile(batch, camera, scene)
      } finally {
        r.setRenderTarget(previous)
      }
      gl.flush()
      const last = i + limit >= models.length
      if (parallel) {
        // Poll only newly submitted programs. Three's compileAsync has
        // no timeout. A stalled status flag must never hold up a level.
        for (const p of r.info.programs?.slice(first) ?? []) pending.add(p.program as WebGLProgram)
        const deadline = last ? until : Math.min(until, performance.now() + 240)
        while (pending.size && performance.now() < deadline) {
          if (cancelled() || gl.isContextLost()) return
          for (const program of pending)
            if (gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) pending.delete(program)
          if (pending.size) await loadingFrame()
        }
      }
      if (cancelled() || gl.isContextLost()) return
      report(Math.min(1, (i + limit) / models.length))
      if (!last) await loadingFrame()
    }
  }
  begin(
    r: T.WebGLRenderer,
    camera: T.PerspectiveCamera,
    detail: Detail,
    light: T.Vector3,
    day: number,
    automatic = false,
  ) {
    // On Low one inexpensive pass still resolves edge coverage on hardware.
    if (!this.enabled || this.direct) return false
    const { x: width, y: height } = r.getDrawingBufferSize(this.dimensions)
    if (width < 2 || height < 2) return false
    // Reserve supersampling at 1x for explicit High. In Auto a small
    // return to native scale must not suddenly double the pixel count.
    const extra =
      !automatic && detail === 'high' && r.getPixelRatio() === 1
        ? Math.max(1, Math.min(1.5, Math.sqrt(2_360_000 / (width * height))))
        : 1
    const w = Math.round(width * extra),
      h = Math.round(height * extra)
    if (detail !== this.quality) {
      const high = detail === 'high'
      this.shade.defines = { STEPS: high ? 16 : 9 }
      this.blur.defines = { AIR_STEPS: high ? 22 : 10, SUN_STEPS: high ? 16 : 7 }
      this.blur.needsUpdate = true
      this.finish.defines = high ? { FINE: 1 } : detail === 'low' ? { EDGES_ONLY: 1 } : {}
      this.shade.needsUpdate = this.finish.needsUpdate = true
      this.quality = detail
    }
    const changed = this.frame.width !== w || this.frame.height !== h
    this.frame.setSize(w, h)
    this.light.setSize(Math.ceil(w / 2), Math.ceil(h / 2))
    this.haze.setSize(Math.ceil(w / 4), Math.ceil(h / 4))
    this.px.set(1 / w, 1 / h)
    const { near, far } = camera
    const m = camera.projectionMatrix.elements
    this.data.frustum.value.set(1 / m[0], 1 / m[5], m[8], m[9])
    this.data.clip.value.set(near * far, far, far - near)
    const sun = this.data.sunlight.value
    sun.copy(light).transformDirection(camera.matrixWorldInverse)
    const front = sun.z < -0.29
    if (front) {
      sun.applyMatrix4(camera.projectionMatrix)
      sun.x = sun.x * 0.5 + 0.5
      sun.y = sun.y * 0.5 + 0.5
    } else sun.set(0, 0, 0)
    sun.z = front ? T.MathUtils.smoothstep(day, 0.14, 0.42) : 0
    this.data.daylight.value = day
    this.lastTarget = r.getRenderTarget()
    r.setRenderTarget(this.frame)
    if (changed) {
      const gl = r.getContext()
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        r.setRenderTarget(this.lastTarget)
        this.enabled = false
        return false
      }
    }
    return true
  }
  end(
    r: T.WebGLRenderer,
    camera: T.PerspectiveCamera,
    c: Course,
    key: T.DirectionalLight,
    close: boolean,
    conditions = c.hole.conditions,
    motion: T.Texture | null = null,
    shafts = true,
    seconds = 0,
  ) {
    this.data.motion.value = motion
    this.data.exposing.value = !!motion
    const { viewToLight, solar, air, sharp, shadowAtlas } = this.data
    const { weather, place } = conditions
    const lit = this.quality !== 'low'
    sharp.value = lit && close ? focusLimit(c, camera) : 999
    shadowAtlas.value = shafts && lit && close && key.shadow.map ? key.shadow.map.texture : null
    if (shadowAtlas.value) {
      viewToLight.value.multiplyMatrices(key.shadow.matrix, camera.matrixWorld)
      solar.value
        .copy(key.position)
        .sub(key.target.position)
        .transformDirection(camera.matrixWorldInverse)
      this.data.viewToWorld.value.copy(camera.matrixWorld)
      const wind = conditions.wind * seconds * 0.05
      const dust = weather === 'dust' || (!weather && ['giza', 'wadi', 'bagan'].includes(place))
      this.data.drift.value.set(
        Math.sin(conditions.bearing * T.MathUtils.DEG2RAD) * wind,
        -Math.cos(conditions.bearing * T.MathUtils.DEG2RAD) * wind,
        Math.min(c.tee.y, c.cup.y),
        dust ? 0.249 : 0.166,
      )
      const moisture =
        weather === 'dust'
          ? 1.26
          : weather === 'spray'
            ? 0.84
            : weather === 'mist'
              ? 1.1
              : weather === 'rain' || weather === 'snow'
                ? 0.1
                : environments[place].climate.shafts
      const strength = moisture * T.MathUtils.smoothstep(this.data.daylight.value, 0.13, 0.43)
      if (place === 'cenote' || place === 'waitomo') air.value.set(0.216, 0.826, 0.947, strength)
      else if (dust) air.value.set(1, 0.644, 0.33, strength)
      else if (weather === 'spray') air.value.set(0.82, 0.931, 1, strength)
      else if (place === 'kyoto' || place === 'krabi') air.value.set(1, 0.555, 0.221, strength)
      else air.value.set(1, 0.823, 0.564, strength)
    } else air.value.w = 0

    const draw = (mat: T.ShaderMaterial, dest: T.WebGLRenderTarget | null) => {
      this.triangle.material = mat
      r.setRenderTarget(dest)
      r.render(this.triangle, this.camera)
    }
    try {
      if (lit) {
        draw(this.shade, this.light)
        draw(this.blur, this.haze)
      }
      draw(this.finish, this.lastTarget)
    } finally {
      if (r.getRenderTarget() !== this.lastTarget) r.setRenderTarget(this.lastTarget)
    }
  }
  dispose() {
    this.triangle.geometry.dispose()
    for (const obj of [this.shade, this.finish, this.blur, this.frame, this.haze, this.light])
      obj.dispose()
  }
}
