import * as T from 'three'
import { cellAt, contains, planeY, WATER, type Course } from '../../course/geometry'
import { clamp } from '../../course/model'

/** Use the actual upper surface, including tunnel ceilings. A bottom deck
 * under a bridge remains dry even when the top deck is also playable. */
export function covered(c: Course, x: number, y: number, z: number) {
  const cell = cellAt(c, x, z)
  return !!cell?.faces.some((f) => contains(f, x, z) && planeY(f, x, z) > y + 0.082)
}

/** One upward-facing sample per texel, from the same triangles that stop
 * the ball. A roof or the upper deck shields the lower lane from rain.
 * A sentinel distinguishes open water from any legal deck elevation. */
export const openSea = -64
export function rainCover({ bounds, faces }: Pick<Course, 'bounds' | 'faces'>) {
  const { minX, minZ, maxX, maxZ } = bounds
  const x = minX - 0.25,
    z = minZ - 0.25
  const w = Math.max(0.5, maxX - minX + 0.5),
    h = Math.max(0.5, maxZ - minZ + 0.5)
  const scale = Math.min(9, 256 / Math.max(w, h))
  const width = Math.ceil(w * scale),
    height = Math.ceil(h * scale)
  const data = new Float32Array(width * height).fill(openSea)
  const pixel = (a: number, start: number) => Math.floor((a - start) * scale)
  for (const f of faces) {
    const l = clamp(pixel(Math.min(f.a.x, f.b.x, f.c.x), x), 0, width - 1),
      r = clamp(pixel(Math.max(f.a.x, f.b.x, f.c.x), x), 0, width - 1),
      t = clamp(pixel(Math.min(f.a.z, f.b.z, f.c.z), z), 0, height - 1),
      b = clamp(pixel(Math.max(f.a.z, f.b.z, f.c.z), z), 0, height - 1)
    for (let j = t; j <= b; j++) {
      const v = z + (j + 0.5) / scale
      for (let i = l; i <= r; i++) {
        const u = x + (i + 0.5) / scale
        if (!contains(f, u, v)) continue
        const n = j * width + i
        data[n] = Math.max(data[n], planeY(f, u, v))
      }
    }
  }
  return { data, width, height, x, z, u: scale / width, v: scale / height }
}

/** One height texture shared by airborne particles, the playable deck
 * and rail tops. WeatherField owns its lifetime for the current course. */
export function weatherUniforms() {
  return {
    ngRoof: { value: null as T.DataTexture | null },
    ngRoofUV: { value: new T.Vector4(0, 0, 0, 0) },
    ngDeposit: { value: 0 },
    // Borrow the scene's existing light atlas. Its owner is the course.
    ngAirLamps: { value: null as T.DataTexture | null },
    ngAirGrid: { value: new T.Vector4() },
    ngAirGain: { value: 0 },
  }
}
export const coverGLSL = `
    uniform sampler2D ngRoof;
    uniform vec4 ngRoofUV;
    const float seaHeight=${WATER.toFixed(5)};
    float topAt(vec2 xz){
      vec2 uv=(xz-ngRoofUV.xy)*ngRoofUV.zw;
      if(ngRoofUV.z<=.0||any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))) return -64.;
      return texture2D(ngRoof,uv).r;
    }
`
