import * as T from 'three'
import { WATER, type Course } from '../../course/geometry'
import type { Materials } from './library'
import { reflectCamera } from './tide'

/** One auxiliary mirror per hole, even for an imported course with many
 * painted pools and decks. Prefer water over timber, then the largest flat
 * reflecting area. Uneven ground fades to its material's own sky response. */
export function reflectingSurface(c: Course) {
  const wet = c.hole.conditions.weather === 'rain'
  const weights = new Map<number, number>()
  const add = (y: number, weight: number) => {
    const plane = Math.round(y * 100) / 100
    weights.set(plane, (weights.get(plane) ?? 0) + weight)
  }
  let pool = false
  for (const p of c.hole.parts)
    if (p.kind === 'water') {
      const support = c.coatings.get(p.id)
      if (p.drape && !support) continue
      pool = true
      add(support?.y ?? p.y, (p.width ?? 2) * (p.length ?? 2) * 18)
    }
  for (const { a, b, c: third, roof, surface } of c.faces) {
    if (roof || (!wet && surface !== 'wood')) continue
    if (Math.max(Math.abs(b.y - a.y), Math.abs(third.y - a.y)) > 0.04) continue
    const area = Math.abs((b.x - a.x) * (third.z - a.z) - (b.z - a.z) * (third.x - a.x)) * 0.5
    add(a.y, area * (surface === 'wood' ? 1 : 0.27))
  }
  let level: number | undefined
  let best = 0
  for (const [y, area] of weights)
    if (area > best) {
      level = y
      best = area
    }
  return { level, pool, wet }
}

/** An image and the exact view-projection that produced it. The game can
 * reuse it as the camera moves, without locking the reflection to the screen.
 * This is a linear colour buffer, independent of the final grading pass. */
export class PlanarReflection {
  private view = new T.PerspectiveCamera()
  private eye = new T.Vector3()
  private turn = new T.Quaternion()
  private target = new T.WebGLRenderTarget(1, 1, { depthBuffer: true })
  readonly project = new T.Matrix4()
  private valid = false
  private level = 0
  get map() {
    return this.target.texture
  }
  clear() {
    this.valid = false
  }
  render(
    renderer: T.WebGLRenderer,
    scene: T.Scene,
    camera: T.PerspectiveCamera,
    sky: T.Object3D,
    size: number,
    refresh: boolean,
    level = WATER,
    clearance = -0.015,
  ) {
    if (!size || camera.position.y <= level + 0.032 || camera.position.y >= level + 16) {
      this.clear()
      return false
    }
    const w = Math.max(1, Math.round(size * Math.min(1, camera.aspect)))
    const h = Math.max(1, Math.round(size * Math.min(1, 1 / camera.aspect)))
    const target = this.target
    if (
      !refresh &&
      this.valid &&
      target.width === w &&
      target.height === h &&
      this.level === level &&
      this.eye.distanceToSquared(camera.position) < 0.49 &&
      Math.abs(camera.quaternion.dot(this.turn)) > 0.9988
    )
      return true
    if (!reflectCamera(this.view, camera, this.project, level, clearance)) {
      this.clear()
      return false
    }
    this.eye.copy(camera.position)
    this.turn.copy(camera.quaternion)
    this.level = level
    target.setSize(w, h)
    sky.position.copy(this.view.position)
    const last = renderer.getRenderTarget()
    const shadows = renderer.shadowMap.autoUpdate
    try {
      renderer.shadowMap.autoUpdate = false
      renderer.setRenderTarget(target)
      renderer.render(scene, this.view)
      this.valid = true
      return true
    } finally {
      renderer.setRenderTarget(last)
      renderer.shadowMap.autoUpdate = shadows
      sky.position.copy(camera.position)
    }
  }
  dispose() {
    this.target.dispose()
  }
}

type FloorBindings = Pick<Materials['uniforms'], 'ngDeck' | 'ngDeckMap' | 'ngDeckProjection'>
export function unbindDeck(u: FloorBindings) {
  // The deck is also visible from the ocean mirror. Never leave a sampler
  // attached to the framebuffer currently being written.
  u.ngDeckMap.value = null
  u.ngDeck.value.set(0, 0, 0)
}

export function bindDeck(u: FloorBindings, deck: PlanarReflection, level: number) {
  u.ngDeckMap.value = deck.map
  u.ngDeckProjection.value.copy(deck.project)
  u.ngDeck.value.set(
    level,
    1 / Math.max(1, deck.map.image.width),
    1 / Math.max(1, deck.map.image.height),
  )
}

export const polish = `
  #ifdef NG_POLISH
    // Use the physical level and the fitted oblique projection. Fade out at
    // height changes and image boundaries. Keep the seams of individual
    // planks dry and show reflected light in a wet grain or shallow pond.
    float liquid=step(4.5,mat);
    float timber=step(.5,mat)*(1.-step(1.5,mat));
    float layer=1.-smoothstep(.012,.173,abs(ngDeck.x-ngPos.y));
    float hard=step(.5,mat)*(1.-step(2.5,mat));
    float coat=max(liquid,max(timber*.66,ngWet*hard*clamp(shimmer*2.9,0.,1.)));
    if (ngDeck.y>0. && layer*coat>.003){
      vec4 clip=ngDeckProjection*vec4(ngPos.x,ngDeck.x,ngPos.z,1.);
      vec2 uv=clip.xy/max(.016,clip.w)*.5+.5;
      vec2 ripple=viewMatrix[0].xz*N.x+viewMatrix[2].xz*N.z;
      uv+=clamp(ripple,vec2(-.3),vec2(.3))*mix(.045,.146,liquid);
      vec2 margin=min(uv,vec2(1.)-uv);
      float valid=smoothstep(.002,.063,min(margin.x,margin.y))*smoothstep(.021,.34,clip.w);
      float blur=mix(1.19+min(2.,d*.29),.72,liquid);
      vec2 offset=ngDeck.yz*blur;
      vec3 mirror=.274*texture2D(ngDeckMap,uv).rgb;
      mirror+=.213*(texture2D(ngDeckMap,uv+offset*vec2(.36,1.)).rgb+texture2D(ngDeckMap,uv-offset*vec2(.36,1.)).rgb);
      mirror+=.15*(texture2D(ngDeckMap,uv+offset*vec2(.712,-2.61)).rgb+texture2D(ngDeckMap,uv-offset*vec2(.712,-2.61)).rgb);
      float varnish=mix(.418,.752,liquid);
      float film=mix(clamp(shimmer*12.,0.,1.),1.,liquid);
      float opacity=(.172+glancing*.904)*min(1.,coat*1.35)*film*layer*valid;
      opacity*=mix(varnish,.67,ngWet*(1.-liquid));
      vec3 coating=mirror*mix(vec3(1.,.876,.726),vec3(.867,.965,1.),liquid);
      outgoingLight=mix(outgoingLight,coating,clamp(opacity,.0,.76));
    }
  #endif
`
