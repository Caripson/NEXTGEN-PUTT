import * as T from 'three'
import { WATER, type Course } from '../../course/geometry'
import { designBounds } from '../../course/objects'
import { MIRROR_LAYER, WORLD_LAYER, type Detail } from '../types'

/** x and z span the same world distance in the capture, so the narrow
 * breaker rims do not stretch when the hole is long and thin. */
export function shorelineFrame(c: Course) {
  const { minX, maxX, minZ, maxZ } = designBounds(c)
  return {
    x: (minX + maxX) * 0.5,
    z: (minZ + maxZ) * 0.5,
    span: Math.max(28, maxX - minX + 18, maxZ - minZ + 18),
  }
}

/** Project a shallow slice of the actual models at the waterline. Mips
 * supply increasingly broad footprints in metres for the wash, reflected
 * contact and clear shallows. Blue stores the highest submerged surface
 * in the upper 1.8 m. Sample again only on edits / quality changes.
 * The slice excludes moving boats, their wakes, the sky and the ocean itself. */
export class Waterline {
  private target = new T.WebGLRenderTarget(1, 1, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  })
  private slice = new T.ShaderMaterial({
    side: T.DoubleSide,
    depthTest: false,
    depthWrite: false,
    blending: T.CustomBlending,
    blendEquation: T.MaxEquation,
    blendSrc: T.OneFactor,
    blendDst: T.OneFactor,
    vertexShader: `
      varying float level;
      void main(){
        vec4 v=vec4(position,1.);
        #ifdef USE_INSTANCING
        v=instanceMatrix*v;
        #endif
        vec4 world=modelMatrix*v;
        level=world.y-(${WATER.toFixed(4)});
        // A little parallax gives vertical stone walls a readable footprint.
        world.xz+=clamp(level,-.12,.11)*vec2(.36,.18);
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader: `
      varying float level;
      void main(){
        float solid=smoothstep(-.116,-.038,level);
        float contact=solid*(1.-smoothstep(.028,.102,level));
        gl_FragColor=vec4(contact,solid,clamp(1.+level/1.8,0.,1.),1.);
      }
    `,
  })
  private camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 1.93)
  private valid = false
  private span = 0
  readonly uniforms = {
    ngShore: { value: new T.Vector4(0, 0, 0, 0) },
    ngShoreMap: { value: null as T.Texture | null },
  }
  clear(c: Course) {
    const { x, z, span } = shorelineFrame(c)
    const cam = this.camera
    cam.position.set(x, WATER - 1.812, z)
    cam.up.set(0, 0, 1)
    cam.lookAt(x, WATER, z)
    cam.layers.set(WORLD_LAYER)
    cam.layers.enable(MIRROR_LAYER)
    cam.left = cam.bottom = -span * 0.5
    cam.right = cam.top = span * 0.5
    cam.updateProjectionMatrix()
    this.uniforms.ngShore.value.set(x, z, 0, 0)
    this.uniforms.ngShoreMap.value = null
    this.span = span
    this.valid = false
  }
  capture(r: T.WebGLRenderer, scene: T.Scene, detail: Detail) {
    if (detail === 'low' || !this.span) {
      this.uniforms.ngShore.value.z = 0
      this.uniforms.ngShoreMap.value = null
      this.valid = false
      return
    }
    const size = detail === 'high' ? 512 : 256
    if (this.valid && this.target.width === size) return
    const skip: T.Object3D[] = []
    const previous = r.getRenderTarget()
    const override = scene.overrideMaterial
    const shadows = r.shadowMap.autoUpdate
    const clear = r.getClearColor(new T.Color())
    const alpha = r.getClearAlpha()
    this.target.setSize(size, size)
    try {
      scene.traverseVisible((node) => {
        if (
          node.userData.drifting ||
          node instanceof T.Points ||
          node instanceof T.Sprite ||
          (node instanceof T.Mesh &&
            (node.material.userData?.breakers ||
              node.material.userData?.species ||
              node.material.userData?.meadow ||
              node.material.userData?.flowers))
        ) {
          skip.push(node)
          node.visible = false
        }
      })
      r.shadowMap.autoUpdate = false
      scene.overrideMaterial = this.slice
      r.setRenderTarget(this.target)
      r.setClearColor(0, 0)
      r.render(scene, this.camera)
      this.uniforms.ngShoreMap.value = this.target.texture
      this.uniforms.ngShore.value.z = 1 / this.span
      this.uniforms.ngShore.value.w = Math.log2((0.18 * size) / this.span)
      this.valid = true
    } finally {
      for (const node of skip) node.visible = true
      scene.overrideMaterial = override
      r.setRenderTarget(previous)
      r.shadowMap.autoUpdate = shadows
      r.setClearColor(clear, alpha)
    }
  }
  dispose() {
    this.target.dispose()
    this.slice.dispose()
    this.uniforms.ngShoreMap.value = null
    this.valid = false
  }
}
