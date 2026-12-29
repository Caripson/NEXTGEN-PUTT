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

/** Overlapping spurs at the mouth of a glacial valley. Spacing is measured
 * in radians independently of the shape of the editable course. Each band of
 * snow follows the same fluted rock wall continuously to the fjord. */
function fjord(b: Bounds, near: boolean, far: boolean) {
  const centre = point((b.minX + b.maxX) / 2, WATER, (b.minZ + b.maxZ) / 2)
  const rx = (b.maxX - b.minX) * 0.722,
    rz = (b.maxZ - b.minZ) * 0.722
  const metres = far ? 50 : 34
  const peaks = far
    ? [
        [-0.93, 0.56, 0.64],
        [0.08, 0.29, 0.74],
        [0.51, 0.27, 0.68],
        [1.81, 0.69, 0.76],
        [2.43, 0.55, 0.83],
        [3.32, 0.56, 0.63],
        [4.3, 0.57, 0.97],
      ]
    : [
        [-0.94, 0.32, 0.5],
        [-0.47, 0.37, 0.65],
        [0.38, 0.29, 0.52],
        [0.905, 0.51, 0.73],
        [1.51, 0.51, 0.57],
        [2.19, 0.53, 0.74],
        [2.84, 0.49, 0.59],
        [3.75, 0.54, 0.79],
        [4.42, 0.49, 0.53],
      ]
  const face = (a: number) => {
    let high = 0.08
    for (const [angle, radius, height] of peaks) {
      const theta = Math.abs(Math.atan2(Math.sin(a - angle), Math.cos(a - angle)))
      const shoulder = Math.max(0, 1 - theta / radius)
      high = Math.max(high, height * (0.14 + 0.86 * shoulder ** 0.75))
    }
    return high
  }
  return landscapeGrid(
    near ? (far ? 430 : 640) : 296,
    near ? 34 : 16,
    (u, v) => {
      const az = tau * u
      const a =
        az + (far ? 0.027 : -0.021) + Math.sin(az * 8 + 3.1 * v) * 0.014 + v * 0.061 * Math.cos(az * 5)
      const talus = Math.max(0, Math.sin(v * Math.PI)) ** 1.25
      const crest = Math.min(1, 1.97 * (1 - v), v * 2.08)
      const striation =
        0.67 * Math.sin(37 * a + Math.cos(11 * a) * 2.1 + v * 1.6) + 0.33 * Math.sin(81 * a - v * 4)
      const erosion =
        0.015 * Math.sin(a * 96 + 3 * v) +
        0.008 * Math.sin(a * 161 + 1.6 * v) +
        0.0032 * Math.cos(a * 257 + v * 14)
      const folding = 0.064 * striation + 0.032 * Math.sin(19 * a + 0.6 * v)
      const gully = Math.abs(
        Math.sin(29 * a + 1.05 * Math.cos(11 * a) + 0.52 * Math.sin(71 * a) + 2 * v),
      )
      const height =
        metres *
        (face(a) * (0.44 * talus + 0.56 * crest) + talus * (folding + erosion - 0.038 * (1 - gully)))
      const reach =
        (far ? 48 : 19) +
        v * (far ? 57 : 37) +
        4 * Math.cos(5 * az + v) +
        talus * (64 * folding + 43 * erosion)
      const vertex = point(
        centre.x + (rx + reach) * Math.sin(az),
        WATER - 1.6 + height,
        centre.z - (rz + reach) * Math.cos(az),
      )
      const snow =
        height / metres +
        0.19 * (1 - gully) +
        0.066 * striation +
        erosion * 2 +
        0.043 * Math.sin(16 * a + v * 14)
      const hue = tint(
        far ? '#697999' : '#34476c',
        0.66 + 0.23 * striation + erosion * 4 + 0.16 * gully,
      )
      hue.lerp(
        tint(far ? '#e1e9fa' : '#bddcf7', 0.825 + striation * 0.105 + height * 0.006),
        T.MathUtils.smoothstep(snow, 0.346, 0.504),
      )
      return [vertex, hue]
    },
    'alpine',
  )
}

/** Neighbouring peaks share one profile, so the distant shore is continuous. */
export function alps(b: Bounds, near: boolean, arctic: boolean, far: boolean) {
  if (arctic) return fjord(b, near, far)
  const n = near ? (far ? 481 : 683) : 307
  const high = far ? 44 : 23
  const offsetA = far ? 1.09 : 0.037
  const k = 4
  const ridge = (a: number) => {
    const crags = Math.abs(Math.sin(k * a + 0.29 * Math.cos(3 * a) + 0.088 * Math.sin(12 * a)))
    return (
      0.83 -
      0.39 * crags +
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
      const crest = Math.max(0, Math.sin(v * Math.PI)) ** 1.04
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
      const snow = height - 0.008 + 0.13 * vein + 0.27 * (1 - cut) + 0.08 * Math.sin(64 * a + v * 24)
      const rock = tint('#818b96', 0.46 + 0.39 * cut + 0.13 * vein)
      rock.lerp(tint('#213d32', 0.96 + vein * 0.17), T.MathUtils.smoothstep(0.39 - height, 0, 0.17))
      const colour = rock.lerp(
        tint('#fff9ef', 0.83 + 0.17 * height + 0.061 * vein),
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
