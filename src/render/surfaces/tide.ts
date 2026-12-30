import * as T from 'three'
import { WATER, type Course } from '../../course/geometry'
import { WORLD_LAYER, MIRROR_LAYER } from '../types'

/** In a reflection, the water itself is the near clipping plane. Removing
 * submerged scenery before rasterisation keeps foundations out of the sky.
 * Return the exact view-projection used to draw the cached reflection. */
export function reflectCamera(
  view: T.PerspectiveCamera,
  eye: T.PerspectiveCamera,
  project: T.Matrix4,
  level = WATER,
  clearance = -0.015,
) {
  view.copy(eye)
  view.layers.set(WORLD_LAYER)
  view.layers.enable(MIRROR_LAYER)
  view.position.y = 2 * level - eye.position.y
  const forward = eye.getWorldDirection(new T.Vector3())
  forward.y *= -1
  view.lookAt(forward.add(view.position))
  if (view.view?.enabled) {
    const v = view.view
    v.offsetY = v.fullHeight - v.height - v.offsetY
    view.updateProjectionMatrix()
  }
  view.updateMatrixWorld()
  const plane = new T.Plane(new T.Vector3(0, 1, 0), -level - clearance).applyMatrix4(
    view.matrixWorldInverse,
  )
  const clip = new T.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
  const far = new T.Vector4(Math.sign(clip.x), Math.sign(clip.y), 1, 1).applyMatrix4(
    view.projectionMatrixInverse,
  )
  const factor = clip.dot(far)
  if (factor <= 0.00001) return false
  clip.multiplyScalar(2 / factor)
  const matrix = view.projectionMatrix.elements
  matrix[2] = clip.x
  matrix[6] = clip.y
  matrix[10] = clip.z + 1
  matrix[14] = clip.w
  view.projectionMatrixInverse.copy(view.projectionMatrix).invert()
  project.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse)
  return true
}

/** Cram the sample points near the eye where the change of slope is visible.
 * World coordinates and time define the entire field, independent of the mesh. */
export function waterSheet(dry: boolean) {
  const geo = new T.PlaneGeometry(340, 340, dry ? 1 : 80, dry ? 1 : 80)
  const p = geo.getAttribute('position')
  const distance = (x: number) => x * (7.2 + x * x * 162.8)
  for (let i = 0; i < p.count; i++) p.setXY(i, distance(p.getX(i) / 170), distance(p.getY(i) / 170))
  return geo
}

/** No visual swell on a custom laneway at the waterline, even in a storm. */
export function waveRoom(c: Course) {
  let clearance = 1
  for (const f of c.faces) clearance = Math.min(clearance, f.a.y - WATER, f.b.y - WATER, f.c.y - WATER)
  return T.MathUtils.clamp((clearance - 0.014) / 0.05, 0, 1)
}

export const oceanVertex = `
uniform float time,desert,storm,cavern,room,shelter;
uniform vec2 wind;
uniform mat4 reflectionProject;
varying vec3 world;
varying vec4 projectPos;
varying vec2 tilt;
void main(){
  vec4 wp=modelMatrix*vec4(position,1.);
  vec2 p=wp.xz;
  float weight=1.-smoothstep(8.,29.,length(p-cameraPosition.xz));
  float amp=weight*(1.-desert)*room*(1.-cavern*.68)*(.63+storm*.48+.048*min(8.,length(wind)));
  amp*=1.-.73*shelter*(1.-.5*storm);
  vec3 phase=vec3(dot(p,vec2(.55,1.58)),dot(p,vec2(1.47,-1.34)),dot(p,vec2(-.76,3.81)));
  phase+=vec3(.98,-1.392,1.76)*time;
  vec3 coefficient=amp*vec3(.016,.008,.0052);
  wp.y+=dot(coefficient,sin(phase));
  vec3 slope=coefficient*cos(phase);
  tilt=-vec2(dot(slope,vec3(.55,1.47,-.76)),dot(slope,vec3(1.58,-1.34,3.81)));
  world=wp.xyz;
  projectPos=reflectionProject*wp;
  gl_Position=projectionMatrix*viewMatrix*wp;
}`
