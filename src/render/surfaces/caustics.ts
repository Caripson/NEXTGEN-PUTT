import * as T from 'three'
import { seeded } from '../../course/model'
/** Two independent periodic slope fields. Integer wave numbers put the last texel
 * next to the first even at high magnification. Intermediate mips filter slopes
 * rather than reflected light, so highlights do not shimmer on the horizon. */
function waveSlopes() {
  const size = 256
  const floats = new Float32Array(size * size * 4)
  const data = new Uint8Array(floats.length)
  const rand = seeded(4093)
  const wave = new Float32Array(size)
  for (let i = 0; i < 58; i++) {
    const j = i % 2
    const f = 4 + 26 * rand() ** 2
    const a = rand() * Math.PI
    const sx = Math.round(f * Math.sin(a)),
      sy = Math.round(f * Math.cos(a))
    const phase = rand() * 6.283
    for (let n = 0; n < size; n++) wave[n] = Math.sin(phase + (2 * Math.PI * n) / size)
    const weight = 0.89 / Math.hypot(sx, sy)
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const index = (y * size + x) * 4 + j * 2
        const w = wave[(x * sx + y * sy) & 255] * weight
        floats[index] += w * sx
        floats[index + 1] += w * sy
      }
  }
  for (let i = 0; i < data.length; i++) data[i] = Math.max(0, Math.min(255, 128 + floats[i] * 17))
  const map = new T.DataTexture(data, size, size, T.RGBAFormat)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

/** Refraction at a water surface, n1/n2 = 1/1.333. The incident ray in
 * this local basis is vertical. We sample two periodic wave fields from
 * the sea normal texture. Each light sample is deposited bilinearly in
 * the receiver atlas, wrapping on both axes to preserve flux at the edge.
 * Generated once for the renderer. No readback or per-frame CPU updates. */
export function focusRays(slopes: ArrayLike<number>, n: number) {
  if (n < 2 || n > 512 || n & (n - 1) || n * n * 4 !== slopes.length) throw new RangeError('Wave field')
  const mask = n - 1,
    energy = new Float32Array(n * n * 2),
    eta = 1 / 1.333
  for (let field = 0; field < 2; field++) {
    // The two directions have different scale, travel and effective depth.
    const spacing = field ? 3.7 : 5.1,
      depth = field ? 1.31 : 1.75,
      depthPx = (n * depth) / spacing
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const i = 4 * (y * n + x) + field * 2
        const j = 4 * (y * n + ((x + 1) & mask)) + field * 2
        const k = 4 * (((y + 1) & mask) * n + x) + field * 2
        const l = 4 * (((y + 1) & mask) * n + ((x + 1) & mask)) + field * 2
        for (let sy = 0.25; sy < 1; sy += 0.5) {
          const ax = slopes[i] + sy * (slopes[k] - slopes[i])
          const az = slopes[i + 1] + sy * (slopes[k + 1] - slopes[i + 1])
          const bx = slopes[j] + sy * (slopes[l] - slopes[j]) - ax
          const bz = slopes[j + 1] + sy * (slopes[l + 1] - slopes[j + 1]) - az
          for (let sx = 0.25; sx < 1; sx += 0.5) {
            const dx = (ax + sx * bx - 128) / 436,
              dz = (az + sx * bz - 128) / 436
            const up = 1 / Math.sqrt(1 + dx * dx + dz * dz)
            const bounce = up * (eta * up - Math.sqrt(1 - eta * eta * (1 - up * up)))
            const ray = (depthPx * bounce) / (eta - bounce)
            const u = x + sx + ray * dx,
              v = y + sy + ray * dz
            const a = Math.floor(u),
              b = Math.floor(v)
            const px = u - a,
              pz = v - b
            const x0 = 2 * (a & mask) + field,
              x1 = 2 * ((a + 1) & mask) + field
            const y0 = (b & mask) * 2 * n,
              y1 = ((b + 1) & mask) * 2 * n
            energy[y0 + x0] += (1 - px) * (1 - pz) * 0.25
            energy[y0 + x1] += px * (1 - pz) * 0.25
            energy[y1 + x0] += (1 - px) * pz * 0.25
            energy[y1 + x1] += px * pz * 0.25
          }
        }
      }
  }
  return energy
}
export function caustics(waves: T.DataTexture) {
  const n = waves.image.width
  const energy = focusRays(waves.image.data, n)
  // Linear energy keeps the average constant through the mip chain.
  const data = Uint8Array.from(energy, (v) => Math.min(255, Math.round(v * 34)))
  const map = new T.DataTexture(data, n, n, T.RGFormat)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

export class SeaLight {
  readonly waves = waveSlopes()
  private caustic?: T.DataTexture
  sunlight() {
    return (this.caustic ??= caustics(this.waves))
  }
  dispose() {
    this.caustic?.dispose()
    this.waves.dispose()
  }
}
