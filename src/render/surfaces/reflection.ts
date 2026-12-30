import * as T from 'three'
import { WATER } from '../../course/geometry'
import type { Materials } from './library'
import { reflectCamera } from './tide'
import { Footprint } from './footprint'
export { reflectingSurface } from './footprint'

/** An image and the exact view-projection that produced it. The game can
 * reuse it as the camera moves, without locking the reflection to the screen.
 * This is a linear colour buffer, independent of the final grading pass. */
export class PlanarReflection {
  private view = new T.PerspectiveCamera()
  private eye = new T.Vector3()
  private turn = new T.Quaternion()
  private target = new T.WebGLRenderTarget(1, 1, { depthBuffer: true })
  readonly project = new T.Matrix4()
  private footprint = new Footprint()
  private valid = false
  private level = 0
  still(camera: T.PerspectiveCamera) {
    return (
      this.valid &&
      this.eye.distanceToSquared(camera.position) < 0.0004 &&
      Math.abs(camera.quaternion.dot(this.turn)) > 0.999981
    )
  }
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
    extent?: T.Box2,
  ) {
    if (
      !size ||
      extent?.isEmpty() ||
      camera.position.y <= level + 0.032 ||
      camera.position.y >= level + 16
    ) {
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
    target.setSize(w, h)
    target.scissorTest = extent !== undefined
    if (extent && !this.footprint.project(target.scissor, extent, level, this.project, w, h)) {
      this.clear()
      return false
    }
    this.eye.copy(camera.position)
    this.turn.copy(camera.quaternion)
    this.level = level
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
    // Rain fills low spots between the tufts. The wet footprint stays
    // fixed on the current roof while fine wavelets move across the film.
    float dew=rainFilm*(1.-step(.5,mat))*smoothstep(.066,.103,band)*smoothstep(.14,.29,r);
    float pooling=0.;
    vec2 wavelets=vec2(0.);
    if(dew*layer>.0 && ngDeck.y>.0){
      vec3 hollows=texture2D(ngWave,p*vec2(.064,.094)).rgb;
      float ridges=texture2D(ngWave,p*.49+hollows.xy*.046).b;
      float level=.54*hollows.r+.46*hollows.b+.27*(ridges-.5);
      pooling=smoothstep(.408,.613,level+.27*(shimmer-.09));
      vec2 gust=ngClock*ngGust*.011;
      wavelets=texture2D(ngWave,p*.81-gust+.064*hollows.gb).rg-.5;
    }
    float coat=max(liquid,max(timber*.66,rainFilm*hard*clamp(shimmer*2.9,0.,1.)));
    coat=max(coat,dew*(.231+.68*pooling));
    if (ngDeck.y>0. && layer*coat>.003){
      vec4 clip=ngDeckProjection*vec4(ngPos.x,ngDeck.x,ngPos.z,1.);
      vec2 uv=clip.xy/max(.016,clip.w)*.5+.5;
      vec2 ripple=viewMatrix[0].xz*N.x+viewMatrix[2].xz*N.z;
      ripple=mix(ripple,.29*ripple+wavelets*vec2(.17,.57),dew);
      uv+=clamp(ripple,vec2(-.3),vec2(.3))*mix(.045,.146,liquid);
      vec2 margin=min(uv,vec2(1.)-uv);
      float valid=smoothstep(.002,.063,min(margin.x,margin.y))*smoothstep(.021,.34,clip.w);
      float blur=mix(1.19+min(2.,d*.29),.72,liquid);
      blur=mix(blur,3.54-2.23*pooling,dew);
      vec2 offset=ngDeck.yz*blur;
      vec3 mirror=.274*texture2D(ngDeckMap,uv).rgb;
      mirror+=.213*(texture2D(ngDeckMap,uv+offset*vec2(.36,1.)).rgb+texture2D(ngDeckMap,uv-offset*vec2(.36,1.)).rgb);
      mirror+=.15*(texture2D(ngDeckMap,uv+offset*vec2(.712,-2.61)).rgb+texture2D(ngDeckMap,uv-offset*vec2(.712,-2.61)).rgb);
      float varnish=mix(.418,.752,liquid);
      float film=mix(clamp(shimmer*12.,0.,1.),1.,liquid);
      float opacity=(.172+glancing*.904)*min(1.,coat*1.35)*film*layer*valid;
      opacity*=mix(varnish,.67,rainFilm*(1.-liquid));
      vec3 coating=mirror*mix(vec3(1.,.876,.726),vec3(.867,.965,1.),liquid);
      if(dew>.0) {
        // Retain the fibres in patches of sky. Bright signs leave a
        // longer, more saturated return even on rough, waterlogged felt.
        float neon=smoothstep(.1,.77,max(mirror.r,max(mirror.g,mirror.b)));
        float fleck=clamp(.6+5.1*shimmer,.41,1.31);
        coating=mirror*vec3(.97,.98,1.04)*(1.+neon);
        opacity*=fleck*(.85+.46*neon);
        outgoingLight*=1.-.18*dew*pooling*layer*valid;
      }
      outgoingLight=mix(outgoingLight,coating,clamp(opacity,.0,.76));
    }
  #endif
`
