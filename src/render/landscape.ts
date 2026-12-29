/** NEXTGEN PUTT · Landscape tools · Johan Caripson
 * A set of lights and instance batches belongs to one rigid assembly.
 * It can be a whole shore, one train or one moving car above the bay.
 */
import * as T from 'three'
import { offset, part, point, type Point } from '../course/model'
import { WATER } from '../course/geometry'
import { Art, tint, type Paint } from './art'
import { batches, buildKit, local } from './objects/kit'
import { landmark, type Landmark } from './objects/landmarks'
import { landscapeGrid, perimeter } from './coast'
import type { SceneTime } from './types'

export const tau = Math.PI * 2
export type Bounds = Parameters<typeof perimeter>[0]

export class Ensemble {
  private id = 0
  readonly glow = new Art()
  readonly kit
  constructor(readonly fine: boolean) {
    this.kit = batches(fine)
  }
  put(decor: Landmark, o: Point, height: number, yaw = 0, color?: string, detail = this.fine) {
    landmark(
      local(
        this.kit,
        { ...part('decor', 'scene' + this.id++, o.x, o.z, o.y, yaw), decor, height, color },
        detail,
      ),
      this.glow,
    )
  }
  build(shadow = false) {
    const root = new T.Group()
    buildKit(root, this.kit)
    root.add(this.glow.build(false, false))
    if (!shadow)
      root.traverse((obj) => {
        obj.castShadow = false
        obj.receiveShadow = false
      })
    return root
  }
}

/** Scatter grains of light on a real 3D surface. Core and flare are
 * integrated together so thousands of lights cost a single draw. */
export class LightField {
  private points: number[] = []
  private attrs: number[] = []
  private rgb: number[] = []
  private clock = { value: 0 }
  add(p: Point, hue: Paint, size: number, phase = 0) {
    this.points.push(p.x, p.y, p.z)
    this.attrs.push(size, phase)
    const color = tint(hue)
    this.rgb.push(color.r, color.g, color.b)
  }
  update(t: SceneTime) {
    this.clock.value = t.reduced ? 0 : t.seconds
  }
  build() {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.points, 3))
    geo.setAttribute('source', new T.Float32BufferAttribute(this.attrs, 2))
    geo.setAttribute('lightTint', new T.Float32BufferAttribute(this.rgb, 3))
    const material = new T.ShaderMaterial({
      uniforms: { clock: this.clock },
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec2 source; attribute vec3 lightTint; varying vec3 lum; uniform float clock;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv;
        float len=max(1.,-mv.z);
        float pulse=.84+.16*sin(.77*clock+source.y+sin(clock*.47+source.y*8.));
        lum=lightTint*pulse*(1.-smoothstep(37.,107.,len));
        gl_PointSize=clamp(source.x*projectionMatrix[1][1]*360./len,2.,57.);
      }`,
      fragmentShader: `varying vec3 lum;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float r=dot(q,q);
        float flare=max(0.,1.-r);
        gl_FragColor=vec4(lum,(.15*flare*flare+1.6*exp(-r*34.)));
        #include <colorspace_fragment>
      }`,
    })
    return new T.Points(geo, material)
  }
}

export function coastline(
  b: Bounds,
  near: boolean,
  hue: Paint,
  rise: number,
  reach: number,
  phase = 0,
) {
  return landscapeGrid(
    near ? 333 : 208,
    near ? 17 : 10,
    (u, v) => {
      const a = tau * u + phase
      const spine =
        0.56 +
        0.17 * Math.sin(a * 7) +
        0.13 * Math.cos(a * 17 + 2.03) +
        0.1 * Math.sin(a * 24 + v) +
        0.047 * Math.sin(61 * a)
      const ripple = 0.038 * Math.sin(57 * a + v * 5) + 0.036 * Math.sin(139 * a + v * 7)
      const d = reach + v * 29 + Math.sin(7 * a) * 2.1 + Math.cos(19 * a + v * 3)
      const p = perimeter(b, u, d)
      const f = Math.max(0, Math.sin(v * Math.PI)) ** 1.18
      p.y = WATER - 0.75 + rise * (spine + ripple) * f
      return [p, tint(hue, 0.82 + ripple * 4.32 + 0.31 * f)]
    },
    'moor',
  )
}

/** Unlike a ring of generic cones, neighbouring peaks share a ridge
 * profile. Each erosion channel continues all the way to the fjord.
 * Ice remains in gullies and on ledges below the main snow line. */
export function alps(b: Bounds, near: boolean, arctic: boolean, far: boolean) {
  const n = near ? (far ? 481 : 683) : 307
  const high = arctic ? (far ? 48 : 32) : far ? 44 : 23
  const offsetA = far ? 1.09 : 0.037
  const k = arctic ? 6 : 4
  const ridge = (a: number) => {
    const crags = Math.abs(Math.sin(k * a + 0.29 * Math.cos(3 * a) + 0.088 * Math.sin(12 * a)))
    return (
      0.83 -
      (arctic ? 0.53 : 0.39) * crags +
      0.093 * Math.cos(a * 12) +
      0.077 * Math.sin(a * 27) +
      0.022 * Math.cos(a * 71) +
      0.016 * Math.sin(a * 107)
    )
  }
  return landscapeGrid(
    n,
    near ? 33 : 15,
    (u, v) => {
      const a = tau * u + offsetA
      const x =
        a +
        0.034 * Math.sin(a * 11 + v * 4.2) +
        0.017 * Math.sin(a * 21 + v * 5.7) +
        0.009 * Math.sin(a * 33 + v * 2.46)
      const cut = Math.abs(Math.cos(x * 36 + 0.15 * Math.sin(129 * x + v))) ** 0.48
      const vein =
        Math.sin(a * 119 + v * 8.4) +
        0.51 * Math.sin(a * 212 + v * 19) +
        0.24 * Math.cos(a * 299 + v * 13)
      const crest = Math.max(0, Math.sin(v * Math.PI)) ** (arctic ? 1.22 : 1.04)
      const wave = 0.064 * Math.sin(12 * a + v * 1.1) + 0.04 * Math.sin(37 * a + v * 4)
      const face = ridge(x) - 0.115 * cut + 0.02 * vein + wave
      const depth =
        (far ? 46 : 17) +
        (far ? 67 : 44) * v +
        3.16 * Math.sin(a * 7 + 0.7 * v) +
        2.31 * Math.sin(19 * x + v * 5.3) +
        1.4 * vein +
        1.94 * cut
      const p = perimeter(b, u, depth)
      p.y = WATER - 1.6 + high * crest * face
      const height = (p.y - WATER) / high
      const snow =
        height +
        (arctic ? 0.34 : -0.008) +
        0.13 * vein +
        0.27 * (1 - cut) +
        0.08 * Math.sin(64 * a + v * 24)
      const rock = tint(arctic ? '#314967' : '#818b96', 0.46 + 0.39 * cut + 0.13 * vein)
      if (!arctic)
        rock.lerp(tint('#213d32', 0.96 + vein * 0.17), T.MathUtils.smoothstep(0.39 - height, 0, 0.17))
      const colour = rock.lerp(
        tint(arctic ? '#e7f7ff' : '#fff9ef', 0.83 + 0.17 * height + 0.061 * vein),
        T.MathUtils.smoothstep(snow, 0.502, 0.632),
      )
      return [p, colour]
    },
    'alpine',
  )
}

/** A continuous weathered shelf. Its top is known while seeding trees. */
export function shelf(center: Point, r: number, h: number, near: boolean, hue: Paint) {
  const profile = (a: number, v: number) => {
    const fold =
      0.09 * Math.sin(5 * a + center.x) + 0.029 * Math.sin(11 * a) + 0.018 * Math.cos(17 * a + v * 2.7)
    return offset(
      center,
      (360 * a) / tau,
      r * v * (1 + fold),
      0,
      h * (1 - 0.24 * v * v - 1.37 * v ** 6 + fold * v * 0.55),
    )
  }
  const mesh = landscapeGrid(
    near ? 62 : 42,
    near ? 12 : 7,
    (u, v) => {
      const a = u * tau,
        p = profile(a, v)
      const hue2 = v > 0.81 ? '#625952' : hue
      return [p, tint(hue2, 0.93 + 0.19 * Math.sin(67 * a + v * 16) - 0.14 * Math.sin(13 * a))]
    },
    'moor',
  )
  return { mesh, profile }
}

export const lakePoint = (x: number, z: number, y = WATER) => point(x, y, z)
