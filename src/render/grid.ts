import { Mesh, PlaneGeometry, ShaderMaterial } from 'three'
import type { Point } from '../course/model'

/** One transparent pass over the plan. Project real metre coordinates on y=0,
 * the same plane as the original guides. Derivatives keep strokes about a CSS
 * pixel wide at any angle and soften minor lines at extreme zoom levels. */
export function planGrid() {
  const spacing = { value: 1 }
  const scale = { value: 1 }
  const panel = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      uniforms: { spacing, scale },
      vertexShader: `
    varying vec2 metres;
    void main() {
      vec4 world = modelMatrix * vec4(position,1.);
      metres = world.xz;
      gl_Position = projectionMatrix * viewMatrix * world;
    }`,
      fragmentShader: `
    varying vec2 metres;
    uniform float spacing, scale;
    float ink(vec2 dist) {
      vec2 a=clamp(0.5+0.5*scale-dist,0.,min(1.,scale));
      return a.x+a.y-a.x*a.y;
    }
    void main(){
      vec2 dx=dFdx(metres),dy=dFdy(metres);
      vec2 pitch=max(sqrt(dx*dx+dy*dy),vec2(0.00001));
      vec2 unit=metres/spacing;
      vec2 major=metres/max(spacing,1.);
      float small=ink(abs(fract(unit+.5)-.5)*spacing/pitch);
      float large=ink(abs(fract(major+.5)-.5)*max(spacing,1.)/pitch);
      float axis=ink(abs(metres)/pitch);
      float fade=smoothstep(1.7,4.0,spacing/max(pitch.x,pitch.y));
      float alpha=max(small*.039,large*.125)*fade;
      gl_FragColor=vec4(mix(vec3(.690,.910,1.),vec3(.392,.867,.843),axis),max(alpha,axis*.302));
    }`,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    }),
  )
  panel.rotation.x = -Math.PI / 2
  panel.renderOrder = 10000
  panel.frustumCulled = false
  function place(focus: Point, distance: number, aspect: number, pixelRatio: number) {
    const span = 2 * Math.min(170, distance * Math.max(aspect, 1))
    spacing.value = distance < 12 ? 0.25 : distance < 30 ? 0.5 : distance < 50 ? 1 : 2
    scale.value = pixelRatio
    panel.position.set(focus.x, 0, focus.z)
    panel.scale.set(span, span, 1)
  }
  return { panel, place }
}
