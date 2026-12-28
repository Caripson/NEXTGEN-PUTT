import * as T from 'three'
import { guideline, type Assist } from '../input/guide'
import type { Course } from '../course/geometry'
import type { Point } from '../course/model'

/** One instanced draw. Each point sits on the simulated path and passes
 * the ordinary depth test. Soft edges keep small dots stable as the camera
 * pans. A ring marks the estimated point of first contact in bank mode. */
export function aimMarks() {
  const data = new T.InstancedBufferAttribute(new Float32Array(72 * 3), 3)
  const geo = new T.PlaneGeometry(2, 2)
  geo.setAttribute('mark', data)
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec3 mark;
      varying vec2 local;
      varying vec3 info;
      void main(){
        local=position.xy;
        info=mark;
        vec4 mv=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        float radius=max(mark.x,-mv.z*.00294);
        float tilt=abs(viewMatrix[1].z);
        mv.xy+=vec2(1.,mix(.68,1.,tilt))*local*radius;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      varying vec2 local;
      varying vec3 info;
      void main(){
        float d=length(local);
        float edge=min(.39,fwidth(d)*.74);
        float opacity=(1.-smoothstep(.85-edge,.85+edge,d))*info.y;
        vec3 hue=mix(vec3(1.,.959,.836),vec3(1.,.61,.14),step(.5,info.z));
        float body=1.-smoothstep(.62-edge,.62+edge,d);
        vec3 c=mix(vec3(.008,.025,.048),hue,body);
        if(info.z>1.5){
          float hole=1.-smoothstep(.33-edge,.33+edge,d);
          c=mix(c,vec3(.006,.156,.23),hole);
        }
        gl_FragColor=vec4(c,opacity*(.56+.44*body));
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.InstancedMesh(geo, mat, data.count)
  mesh.frustumCulled = false
  const transform = new T.Matrix4()
  let key = '',
    previous: Course | undefined
  function update(c: Course, b: Point, yaw: number, assist: Assist) {
    mesh.visible = assist !== 'off'
    if (!mesh.visible) return
    const next = [b.x, b.y, b.z, assist, yaw].join('/')
    if (next === key && c === previous) return
    key = next
    previous = c
    const { marks, bounce } = guideline(c, b, yaw, assist)
    mesh.count = marks.length
    marks.forEach((p, i) => {
      const bank = i === bounce
      const end = marks.length - i
      const radius = bank ? 0.066 : i % 4 === 0 ? 0.025 : 0.0188
      data.setXYZ(
        i,
        radius,
        bank ? 1 : Math.min(0.96, 0.27 + end * 0.126),
        bank ? 2 : bounce >= 0 && i > bounce ? 1 : 0,
      )
      mesh.setMatrixAt(i, transform.makeTranslation(p.x, p.y, p.z))
    })
    mesh.instanceMatrix.needsUpdate = data.needsUpdate = true
  }
  return { mesh, update }
}
