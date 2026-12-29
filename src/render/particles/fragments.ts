import * as T from 'three'
import { contactCapacity, displace } from './contact'
import type { Course } from '../../course/geometry'
import type { Motion } from '../../replay/flight'

/** One depth-tested batch only on contact with a loose or wet surface.
 * A subpixel bead loses coverage as it shrinks. It must not turn into
 * a second luminous trail in the overhead view. */
export function fragments() {
  const geo = new T.InstancedBufferGeometry()
  const quad = new T.PlaneGeometry(2, 2)
  geo.setAttribute('position', quad.getAttribute('position'))
  geo.setIndex(quad.index)
  const points = new T.InstancedBufferAttribute(new Float32Array(contactCapacity * 4), 4).setUsage(
    T.DynamicDrawUsage,
  )
  const specs = new T.InstancedBufferAttribute(new Float32Array(contactCapacity * 4), 4).setUsage(
    T.DynamicDrawUsage,
  )
  geo.setAttribute('origin', points)
  geo.setAttribute('params', specs)
  const uniforms = { pixel: { value: 0 }, day: { value: 1 } }
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float pixel,day;
      attribute vec4 origin,params;
      varying vec2 uvGrain;
      varying vec4 pigment;
      varying float wet;
      void main(){
        vec4 mv=modelViewMatrix*vec4(origin.xyz,1.);
        uvGrain=position.xy;
        float seed=params.z;
        float grass=step(.5,params.w)*(1.-step(1.5,params.w));
        wet=step(1.5,params.w);
        float angle=seed*6.283185+2.6*origin.w;
        vec2 axis=mix(vec2(cos(angle),sin(angle)),vec2(0.,1.),wet);
        vec2 span=vec2(1.+.7*grass+.4*wet*abs(origin.w),1.-.57*grass);
        float extent=max(-mv.z*pixel*.92,params.x);
        vec2 uv=position.xy*extent*span;
        mv.xy+=axis*uv.x+vec2(-axis.y,axis.x)*uv.y;
        vec3 hue=mix(vec3(.78,.483,.199),vec3(.113,.31,.043),grass);
        hue=mix(hue,vec3(.663,.841,1.),wet);
        float light=mix(.18,1.,day)*(.54+seed*.96);
        pigment=vec4(hue*light,params.y*min(1.,params.x/extent));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      varying vec2 uvGrain;
      varying vec4 pigment;
      varying float wet;
      void main(){
        float r=length(uvGrain);
        float edge=1.-smoothstep(.38,1.,r);
        float light=1.-smoothstep(0.,.61,length(uvGrain-vec2(.21,-.19)));
        gl_FragColor=vec4(pigment.rgb+wet*light*.71,pigment.a*edge);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.visible = false
  mesh.frustumCulled = false
  mesh.renderOrder = 4
  let count = 0
  const visit: Parameters<typeof displace>[2] = (kind, x, y, z, vy, r, opacity, seed) => {
    points.setXYZW(count, x, y, z, vy)
    specs.setXYZW(count, r, opacity, seed, kind === 'sand' ? 0 : kind === 'rough' ? 1 : 2)
    count++
  }
  function update(
    motion: Motion | undefined,
    course: Course | undefined,
    day: number,
    camera: T.PerspectiveCamera,
    height: number,
  ) {
    mesh.visible = false
    count = 0
    if (!motion || !course) return
    displace(course, motion, visit)
    if (!count) return
    for (const attr of [points, specs]) {
      attr.clearUpdateRanges()
      attr.addUpdateRange(0, count * 4)
      attr.needsUpdate = true
    }
    uniforms.pixel.value = 2 / (height * camera.projectionMatrix.elements[5])
    uniforms.day.value = day
    geo.instanceCount = count
    mesh.visible = true
  }
  return { mesh, update }
}
