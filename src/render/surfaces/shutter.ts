import * as T from 'three'
import type { Detail } from '../types'
import { Exposure, shutterTime } from './exposure'

/** Geometry velocity at the current camera. Only the marked subject moves
 * during the exposure. Camera yaw and a cut to the cup produce no streak,
 * and the ball, HUD, deck and aiming line never write this mask. */
const movingLayer = 7
const vertexShader = `
uniform mat4 lastModel;
uniform sampler2D previousInstances;
uniform bool articulated;
varying vec4 before, current;
void main(){
  vec4 a=vec4(position,1.), b=a;
  #ifdef USE_INSTANCING
    b=instanceMatrix*b;
    a=b;
    if(articulated){
      mat4 old=mat4(
        texelFetch(previousInstances,ivec2(0,gl_InstanceID),0),
        texelFetch(previousInstances,ivec2(1,gl_InstanceID),0),
        texelFetch(previousInstances,ivec2(2,gl_InstanceID),0),
        texelFetch(previousInstances,ivec2(3,gl_InstanceID),0));
      a=old*vec4(position,1.);
    }
  #endif
  before=projectionMatrix*viewMatrix*lastModel*a;
  current=projectionMatrix*modelViewMatrix*b;
  gl_Position=current;
}`
const fragmentShader = `
uniform vec2 size;
uniform sampler2D depth;
uniform float exposure;
uniform vec3 clip;
varying vec4 before,current;
float eye(float z){return clip.x/max(.000001,clip.y-z*clip.z);}
void main(){
  if(before.w<=.01)discard;
  vec2 uv=gl_FragCoord.xy/size;
  float front=eye(texture2D(depth,uv).r);
  // A rail or the ball can occlude the moving subject. Each mask
  // fragment must agree with the original depth to within a few mm.
  if(abs(eye(gl_FragCoord.z)-front)>.003+.0013*front)discard;
  vec2 v=(current.xy/current.w-before.xy/before.w)*.5*exposure;
  float speed=length(v*vec2(size.x/size.y,1.));
  if(speed*size.y<.34)discard;
  // Signed vector in units of .012 screen heights. Bound the shutter
  // even when a fast arm passes immediately in front of the camera.
  vec2 distance=v/max(speed,.012);
  gl_FragColor=vec4(.5+.5*distance,1.,1.);
}`
export const shutterShader = `
uniform sampler2D motion;
uniform bool exposing;
vec3 movingColour(vec3 source,float depth){
  if(!exposing)return source;
  vec3 velocity=texture2D(motion,vUV).rgb;
  if(velocity.b<.12)return source;
  vec2 shift=(2.*velocity.rg/max(.001,velocity.b)-1.)*.012;
  float reach=length(shift/pixel);
  if(reach<.63)return source;
  vec3 sum=source*1.6;
  float weight=1.6;
  #ifdef FINE
    const int taps=5;
  #else
    const int taps=3;
  #endif
  for(int j=1;j<=taps;j++){
    float t=float(j)/float(taps);
    for(int dir=-1;dir<=1;dir+=2){
      vec2 uv=vUV+shift*(float(dir)*.56*t);
      float z=metres(uv);
      // Do not fetch a foreground ball, fence or leaf from across an edge.
      float k=(1.-t*.52)*smoothstep(depth-.06-.013*depth,depth-.008,z);
      sum+=sampleColour(uv)*k;
      weight+=k;
    }
  }
  return mix(source,sum/weight,.93*velocity.b*smoothstep(.63,2.1,reach));
}`

type Pose = {
  matrix: T.Matrix4
  instances?: T.DataTexture
  version: number
}
function remember(mesh: T.Mesh, pose: Pose) {
  pose.matrix.copy(mesh.matrixWorld)
  if (
    mesh instanceof T.InstancedMesh &&
    mesh.instanceMatrix.usage === T.DynamicDrawUsage &&
    mesh.count > 0 &&
    mesh.instanceMatrix.count <= 2048
  ) {
    const instance = mesh.instanceMatrix
    if (pose.version === instance.version) return
    if (!pose.instances) {
      pose.instances = new T.DataTexture(
        new Float32Array(instance.array.length),
        4,
        instance.count,
        T.RGBAFormat,
        T.FloatType,
      )
    }
    const data = pose.instances.image.data as Float32Array
    data.set(instance.array)
    pose.instances.needsUpdate = true
    pose.version = instance.version
  }
}

/** Ignore a discontinuity such as a vehicle wrapping to the other end
 * of its route. Static matrices cost no draw. */
export function displaced(current: T.Matrix4, previous: T.Matrix4, elapsed: number) {
  if (elapsed <= 0 || elapsed > 0.18) return false
  const a = current.elements,
    b = previous.elements
  const travel = (a[12] - b[12]) ** 2 + (a[13] - b[13]) ** 2 + (a[14] - b[14]) ** 2
  if (travel > (0.26 + elapsed * 36) ** 2) return false
  for (let i = 0; i < 12; i++) if (Math.abs(a[i] - b[i]) > elapsed * 0.02) return true
  return travel > elapsed * elapsed * 0.004
}

export class ObjectShutter {
  private exposure = new Exposure()
  private objects = new Map<T.Mesh, Pose>()
  private buffer = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  private colour = new T.Color()
  private active: T.Mesh[] = []
  private fresh = true
  private previous?: number
  private uniforms = {
    lastModel: { value: new T.Matrix4() },
    previousInstances: { value: null as T.DataTexture | null },
    articulated: { value: false },
    size: { value: new T.Vector2() },
    depth: { value: null as T.Texture | null },
    clip: { value: new T.Vector3() },
    exposure: { value: 0 },
  }
  private shader = new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: this.uniforms,
    side: T.DoubleSide,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  })
  constructor() {
    this.shader.onBeforeRender = (_r, _s, _c, _g, object) => {
      const pose = this.objects.get(object as T.Mesh)
      if (!pose) return
      this.uniforms.lastModel.value.copy(pose.matrix)
      this.uniforms.articulated.value = !!pose.instances
      this.uniforms.previousInstances.value = pose.instances ?? null
      this.shader.uniformsNeedUpdate = true
    }
  }
  get moving() {
    return this.active.length
  }
  get candidates() {
    return this.objects.size
  }
  bind(...roots: T.Object3D[]) {
    this.clear()
    // Resolve groups only when a track or landscape is installed. Shared
    // geometry stays owned by the source mesh. No duplicate scene tree.
    for (const root of roots)
      root.traverse((group) => {
        if (!group.userData.shutter && !group.userData.drifting) return
        group.traverse((mesh) => {
          if (mesh instanceof T.Mesh && !this.objects.has(mesh) && !mesh.material.transparent)
            this.objects.set(mesh, { matrix: new T.Matrix4(), version: -1 })
        })
      })
  }
  reset() {
    this.fresh = true
    this.active.length = 0
    this.previous = undefined
  }
  private clear() {
    this.reset()
    for (const pose of this.objects.values()) pose.instances?.dispose()
    this.objects.clear()
    this.uniforms.previousInstances.value = null
  }
  draw(
    renderer: T.WebGLRenderer,
    scene: T.Scene,
    camera: T.PerspectiveCamera,
    frame: T.WebGLRenderTarget,
    detail: Detail,
    seconds: number,
  ) {
    const dt = seconds - (this.previous ?? seconds)
    this.previous = seconds
    this.active.length = 0
    if (detail === 'low' || !this.objects.size) return null
    if (!this.fresh && dt > 0 && dt <= 0.18) {
      this.exposure.begin(camera, frame, dt)
      for (const [mesh, pose] of this.objects) {
        if (!mesh.visible || !camera.layers.test(mesh.layers)) continue
        const local =
          mesh instanceof T.InstancedMesh &&
          pose.instances &&
          mesh.instanceMatrix.version !== pose.version
        if (
          (local || displaced(mesh.matrixWorld, pose.matrix, dt)) &&
          this.exposure.covers(mesh, pose.matrix, pose.instances)
        )
          this.active.push(mesh)
      }
    }
    this.fresh = false
    const moved = this.active.length > 0
    if (moved) this.render(renderer, scene, camera, frame, detail, dt)
    for (const [mesh, pose] of this.objects) remember(mesh, pose)
    return moved ? this.buffer.texture : null
  }
  private render(
    renderer: T.WebGLRenderer,
    scene: T.Scene,
    camera: T.PerspectiveCamera,
    frame: T.WebGLRenderTarget,
    detail: Detail,
    dt: number,
  ) {
    const k = detail === 'high' ? 1 : 0.69
    const width = Math.ceil(frame.width * k),
      height = Math.ceil(frame.height * k)
    this.buffer.setSize(width, height)
    this.uniforms.size.value.set(width, height)
    this.uniforms.depth.value = frame.depthTexture
    this.uniforms.exposure.value = shutterTime / dt
    const { near, far } = camera
    this.uniforms.clip.value.set(near * far, far, far - near)
    const previous = renderer.getRenderTarget()
    const mask = camera.layers.mask,
      material = scene.overrideMaterial,
      background = scene.background
    const update = scene.matrixWorldAutoUpdate,
      shadows = renderer.shadowMap.autoUpdate
    const alpha = renderer.getClearAlpha()
    renderer.getClearColor(this.colour)
    try {
      renderer.shadowMap.autoUpdate = false
      scene.matrixWorldAutoUpdate = false
      scene.background = null
      scene.overrideMaterial = this.shader
      for (const mesh of this.active) mesh.layers.enable(movingLayer)
      camera.layers.set(movingLayer)
      renderer.setRenderTarget(this.buffer)
      renderer.setClearColor(0, 0)
      renderer.render(scene, camera)
    } finally {
      for (const mesh of this.active) mesh.layers.disable(movingLayer)
      camera.layers.mask = mask
      scene.background = background
      scene.overrideMaterial = material
      scene.matrixWorldAutoUpdate = update
      renderer.shadowMap.autoUpdate = shadows
      renderer.setClearColor(this.colour, alpha)
      renderer.setRenderTarget(previous)
    }
  }
  release() {
    this.clear()
    this.buffer.dispose()
    this.shader.dispose()
  }
}
