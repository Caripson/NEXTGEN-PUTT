/** Optional offline conversion of Radiance RGBE to hemispherical RGB WebP.
 * WebP is a lossless byte container for an HDR transfer, not the display curve.
 * The shader decodes the radiance before exposure, reflection and tonemapping. */
import { strict as assert } from 'node:assert'
import { readFileSync, mkdirSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { FloatType } from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'

const sources = [
  [
    'kloofendal_48d_partly_cloudy_puresky',
    0.3454,
    '5244534e9cf5b606f2ff513aa00ddb161b0a4826ffd88a0d3bd03ac29247d198',
    '3061c00a16ecae748e84fd6c44c04804f539c118bb66325db858bad87b11bf88',
  ],
  [
    'kloppenheim_06_puresky',
    0.5696,
    '99451201586489ef3288c97bfac2a2ac232a5491c51a1faf0ec8ea39f3ccd533',
    '1bebd7cbbfb5c48a642f03d93bffbabb2c42d0b109061f37a72259d1cbdb3053',
  ],
  [
    'qwantani_sunset_puresky',
    0.5305,
    'd66e08231e9c09ca40c6d035214ae8efb638782745c82addbb2a063fa32cabef',
    '10ac5a0327925511e17fb0b6d903899265ffbb2b4a5ebdc9c66abec38778eddb',
  ],
] as const

// Invest 160 codes around middle grey. Highlights above +2 EV get
// four codes per stop up to +17.75 EV, including the disc of the sun.
function pack(ratio: number) {
  const stops = Math.log2(Math.max(1e-8, ratio))
  return Math.min(
    255,
    Math.round(stops < -2 ? 64 * Math.sqrt(ratio) : stops > 2 ? 184 + 4 * stops : 112 + 40 * stops),
  )
}
const dir = process.argv[2] ?? 'art/skies/raw'
const destination = process.argv[3] ?? 'src/render/maps'
mkdirSync(destination, { recursive: true })
for (const [id, median, small, big] of sources) {
  for (const width of [2048, 4096]) {
    const size = width === 2048 ? '2k' : '4k'
    const file = join(dir, id + '_' + size + '.hdr')
    const source = readFileSync(file)
    assert.equal(createHash('sha256').update(source).digest('hex'), size === '2k' ? small : big, file)
    const {
      width: w,
      height: h,
      data,
    } = new HDRLoader()
      .setDataType(FloatType)
      .parse(
        source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength) as ArrayBuffer,
      )
    assert.equal(width, w)
    assert.equal(h * 2, w)
    const top = h / 2
    const pixels = Buffer.alloc(3 * w * top)
    let max = 0,
      peak = 0
    for (let i = 0; i < w * top; i++) {
      const l = 0.21 * data[4 * i] + 0.72 * data[4 * i + 1] + 0.07 * data[4 * i + 2]
      if (l > max) {
        max = l
        peak = i
      }
      for (let c = 0; c < 3; c++) pixels[i * 3 + c] = pack(data[4 * i + c] / median)
    }
    const path = join(destination, 'sky-' + id.split('_')[0] + '-' + size + '.webp')
    const input = Buffer.concat([Buffer.from('P6\n' + w + ' ' + top + '\n255\n'), pixels])
    execFileSync('cwebp', ['-quiet', '-lossless', '-q', '65', '-m', '4', '-o', path, '--', '-'], {
      input,
    })
    console.log(
      path,
      statSync(path).size,
      'bytes',
      'sun',
      [((peak % w) + 0.5) / w, 1 - (Math.floor(peak / w) + 0.5) / top],
      'EV',
      Math.log2(max / median).toFixed(2),
    )
  }
}
