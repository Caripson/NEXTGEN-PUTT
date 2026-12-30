import * as T from 'three'
import { guideline, type Assist } from '../input/guide'
import { powerBands } from '../input/pull'
import type { Course } from '../course/geometry'
import type { Point } from '../course/model'
import { meterSegments, type MeterView } from './meter'

/** One instanced draw for the resting guide and its directional power marks.
 * Moving only the power input changes one uniform, never the geometry. */
export function aimMarks() {
  const data = new T.InstancedBufferAttribute(new Float32Array(72 * 3), 3)
  const segments = new T.InstancedBufferAttribute(new Float32Array(72 * 3), 3)
  const geo = new T.PlaneGeometry(2, 2)
  geo.setAttribute('mark', data)
  geo.setAttribute('segment', segments)
  const uniforms = {
    units: { value: -1 },
    breath: { value: 0.44 },
    snow: { value: 0 },
    pixel: { value: 0 },
    soft: { value: new T.Color(powerBands[0].colour) },
    medium: { value: new T.Color(powerBands[1].colour) },
    hard: { value: new T.Color(powerBands[2].colour) },
  }
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec3 mark;
      attribute vec3 segment;
      uniform float units;
      uniform float pixel;
      uniform float snow;
      varying vec2 local;
      varying vec3 info;
      varying vec2 lit;
      void main(){
        local=position.xy;
        info=mark;
        vec4 mv=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        lit=vec2(-1.,0.);
        if(units<0.){
          float radius=max(mark.x,-mv.z*.0026)*(1.+.21*snow);
          float tilt=abs(viewMatrix[1].z);
          mv.xy+=vec2(1.,mix(.68,1.,tilt))*local*radius;
        }else{
          float fill=clamp(units-segment.z,0.,1.);
          float head=smoothstep(.0,.32,fill)*(1.-smoothstep(.85,1.35,units-segment.z));
          lit=vec2(fill,head);
          vec2 crossway=vec2(segment.y,-segment.x);
          vec2 size=mix(vec2(.41),vec2(1.95-.64*mark.y,1.05),sqrt(fill));
          size+=head*vec2(.13,.10);
          if(mark.z>1.5)size=vec2(1.29);
          mv.xy+=(crossway*local.x*size.x+segment.xy*local.y*size.y)*mark.x*(-mv.z*pixel);
          // Keep the bottom of the small billboards out of the turf.
          // Their centres remain on the same rays and rails can occlude them.
          mv.xyz*=1.-min(.015,mark.x*pixel);
        }
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      varying vec2 local;
      varying vec3 info;
      varying vec2 lit;
      uniform float breath;
      uniform float snow;
      uniform vec3 soft;
      uniform vec3 medium;
      uniform vec3 hard;
      void main(){
        float meter=step(-.5,lit.x);
        float fill=max(0.,lit.x);
        vec2 p=abs(local);
        float d=length(local);
        if(meter>.5 && info.z<1.5){
          // Signed distance to two joined arms, with softly rounded ends.
          // Positive local Y always points along the actual projected path.
          vec2 arm=vec2(.72,-.78);
          vec2 a=vec2(p.x,local.y-.37);
          float vee=length(a-arm*clamp(dot(a,arm)/dot(arm,arm),0.,1.));
          d=mix(d,vee*2.7,smoothstep(.04,.55,fill));
        }
        float edge=min(.39,fwidth(d)*.74);
        float fade=meter>.5 ? mix(.18,.93,min(1.,fill*1.6)) : info.y*breath;
        // A wider, darker rim keeps the white centre distinct from fresh snow.
        fade=mix(fade,min(1.,fade*(meter>.5?1.64:1.9)),snow);
        if(info.z>1.5) fade=max(fade,.8);
        float opacity=(1.-smoothstep(.85-edge,.85+edge,d))*fade;
        vec3 hue=mix(vec3(.78,1.,.89),vec3(1.,.61,.14),step(.5,info.z));
        if(meter>.5){
          vec3 tone=info.y<=${powerBands[0].to}?soft:(info.y<=${powerBands[1].to}?medium:hard);
          hue=mix(hue,tone,smoothstep(.0,.5,fill));
          hue=mix(hue,vec3(1.),lit.y*.16);
        }
        float inner=.62-.135*snow;
        float body=1.-smoothstep(inner-edge,inner+edge,d);
        vec3 c=mix(vec3(.008,.025,.048),hue,body);
        if(info.z>1.5){
          float hole=1.-smoothstep(.33-edge,.33+edge,d);
          c=mix(c,vec3(.006,.156,.23),hole);
        }
        gl_FragColor=vec4(c,opacity*mix(.56+.44*body,1.,snow));
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.InstancedMesh(geo, mat, data.count)
  mesh.frustumCulled = false
  const transform = new T.Matrix4(),
    projection = new T.Matrix4(),
    viewMatrix = new T.Matrix4()
  let key = '',
    previous: Course | undefined
  function update(
    c: Course,
    b: Point,
    yaw: number,
    assist: Assist,
    meter?: MeterView & { power: number },
    seconds = 0,
    snow = 0,
  ) {
    uniforms.snow.value = snow
    uniforms.breath.value = 0.44 + 0.075 * Math.sin(seconds * 2.1)
    mesh.visible = assist !== 'off'
    if (!mesh.visible) return
    const next = [b.x, b.y, b.z, assist, yaw, meter?.height, meter?.grip].join('/')
    const moved =
      meter &&
      (!viewMatrix.equals(meter.camera.matrixWorldInverse) ||
        !projection.equals(meter.camera.projectionMatrix))
    if (next !== key || c !== previous || moved) {
      key = next
      previous = c
      const path = guideline(c, b, yaw, assist)
      if (meter) {
        viewMatrix.copy(meter.camera.matrixWorldInverse)
        projection.copy(meter.camera.projectionMatrix)
        uniforms.pixel.value = 2 / (meter.height * projection.elements[5])
        const dots = meterSegments(b, path, meter)
        mesh.count = dots.length
        dots.forEach(({ p, x, y, radius, bounce, after }, i) => {
          data.setXYZ(i, radius, (i + 0.5) / dots.length, bounce ? 2 : after ? 1 : 0)
          segments.setXYZ(i, x, y, i)
          mesh.setMatrixAt(i, transform.makeTranslation(p.x, p.y, p.z))
        })
        segments.needsUpdate = true
      } else {
        const { marks, bounce } = path
        mesh.count = 0
        marks.forEach((p, i) => {
          const bank = i === bounce
          if (!bank && i % 3 !== 1) return
          const end = marks.length - i
          const radius = bank ? 0.061 : 0.021
          const slot = mesh.count++
          data.setXYZ(
            slot,
            radius,
            bank ? 1 : Math.min(1, 0.32 + end * 0.095),
            bank ? 2 : bounce >= 0 && i > bounce ? 1 : 0,
          )
          mesh.setMatrixAt(slot, transform.makeTranslation(p.x, p.y, p.z))
        })
      }
      mesh.instanceMatrix.needsUpdate = data.needsUpdate = true
    }
    uniforms.units.value = meter ? meter.power * mesh.count : -1
  }
  return { mesh, update }
}
