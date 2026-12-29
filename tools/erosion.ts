/** NEXTGEN PUTT · Original relief field by Johan Caripson
 * Run with npm run art:erosion. This is a linear data texture, so there
 * are no colour-space or photo inputs. The first channel stores relief.
 * The other two encode the derivatives used to catch light and snow.
 * Every octave, including the distortion field, joins on all four edges. */
import { writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'
import { seeded } from '../src/course/model'

const n = 384
const rnd = seeded(0x89523)
const slopes = Float64Array.from({ length: 256 * 256 }, () => rnd() * 2 - 1)
const at = (i: number, j: number) => slopes[(i & 255) + ((j & 255) << 8)]
function noise(u: number, v: number, p: number, q: number, k: number) {
  const x = (u - Math.floor(u)) * p,
    z = (v - Math.floor(v)) * q
  const i = Math.floor(x),
    j = Math.floor(z),
    t = x - i,
    s = z - j
  const a = t * t * (3 - 2 * t),
    b = s * s * (3 - 2 * s)
  const l = i + k,
    h = ((i + 1) % p) + k,
    top = j + k,
    bottom = ((j + 1) % q) + k
  return (
    ((1 - a) * at(l, top) + a * at(h, top)) * (1 - b) +
    ((1 - a) * at(l, bottom) + a * at(h, bottom)) * b
  )
}
function bed(u: number, v: number) {
  // Faults cross the bedding plane along two axes. Deform the finer
  // cracks with the local strike of their parent block.
  const fault = noise(u, v, 6, 5, 57)
  const fold = noise(u + fault * 0.043, v, 15, 12, 75)
  const bend = fault * 0.062 + fold * 0.018 + 0.008 * noise(u, v, 31, 37, 43)
  const x = u + v + bend,
    y = v + 0.21 * bend + 0.034 * noise(u, v, 5, 7, 9)
  let height = 0
  let scale = 1,
    gain = 0.27
  for (let i = 0; i < 6; i++) {
    const strike = noise(x, y, 7 * scale, 5 * scale, 31 * i)
    const dip = noise(u - bend * 0.41, v - u + fold * 0.027, 6 * scale, 9 * scale, 121 + 17 * i)
    const band = Math.min(1, Math.abs(strike) * 1.57)
    const crack = Math.abs(dip)
    height +=
      gain *
      (0.24 * strike +
        0.18 * dip +
        0.47 * (1 - band) ** 2 -
        0.48 * (1 - crack) ** 5 +
        0.49 * (0.5 - crack))
    scale *= 2
    gain *= 0.593
  }
  return 0.403 + height
}
const relief = Float64Array.from({ length: n * n }, (_, i) => bed((i % n) / n, Math.floor(i / n) / n))
const sample = (x: number, y: number) => relief[((x + n) % n) + ((y + n) % n) * n]
const bytes = Buffer.alloc((n * 3 + 1) * n)
const encode = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 255)
for (let y = 0; y < n; y++) {
  let index = y * (n * 3 + 1) + 1
  for (let x = 0; x < n; x++) {
    // The map's first row is the top edge of the y-up shader texture.
    const delta = (i: number, j: number) =>
      sample(x + i, y + j) -
      sample(x - i, y - j) +
      0.39 * (sample(x + 2 * i, y + 2 * j) - sample(x - 2 * i, y - 2 * j))
    bytes[index++] = encode(sample(x, y))
    bytes[index++] = encode(0.5 + 2.48 * delta(1, 0))
    bytes[index++] = encode(0.5 + 2.48 * delta(0, -1))
  }
}

function word(u: number) {
  const b = Buffer.alloc(4)
  b.writeUInt32BE(u)
  return b
}
function chunk(type: string, data: Buffer) {
  const body = Buffer.concat([Buffer.from(type), data])
  return Buffer.concat([word(data.length), body, word(crc32(body))])
}
const header = Buffer.concat([word(n), word(n), Buffer.from([8, 2, 0, 0, 0])])
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', header),
  chunk('IDAT', deflateSync(bytes, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
])
const path = new URL('../src/render/maps/erosion.png', import.meta.url)
writeFileSync(path, png)
console.log('Periodic erosion', n, '×', n, png.length, 'bytes')
