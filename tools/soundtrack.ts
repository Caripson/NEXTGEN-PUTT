/** Optional offline preparation of the original Sound renders.
 * The final recordings are already in public/sound. No generation, fetch
 * or transcoding is required during a normal build or game session. */
import { mkdirSync, statSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { strict as assert } from 'node:assert'
import { songs, type Song } from '../src/audio/suite'

const source = process.argv[2] ?? '.artifacts/sound13'
const master = join(source, 'master')
const destination = process.argv[3] ?? 'public/sound'
mkdirSync(master, { recursive: true })
mkdirSync(destination, { recursive: true })
const input = (id: string) => join(source, id + '.wav')
function render(...args: string[]) {
  execFileSync('ffmpeg', ['-hide_banner', '-nostdin', '-loglevel', 'error', '-y', ...args], {
    stdio: 'inherit',
  })
}

// id, tempo, complete bars, crossfade in seconds, gain dB, optional start in seconds.
const scores: [Song, number, number, number, number, number?][] = [
  ['tidelines', 80, 16, 0.21, 0],
  ['night-crossing', 84, 24, 0.35, -3.6],
  ['stone-and-sky', 78, 28, 2.1, 6.35],
  ['first-flight', 100, 24, 0.23, -4, 9.6],
  ['morning-rye', 80, 16, 0.21, -2],
  ['red-boathouse', 96, 22, 0.17, 4],
  ['black-tide', 72, 24, 1.56, 0],
  ['wind-wheel', 96, 20, 0.14, -2],
  ['veranda', 90, 24, 0.19, -1.3],
  ['paper-lanterns', 72, 24, 0.39, 3],
  ['gold-leaf', 90, 20, 0.17, -1],
  ['constellation', 72, 24, 1.21, -3],
  ['pletna', 80, 24, 0.45, -2.5],
  ['polar-silk', 80, 18, 2.38, 1.1],
  ['night-local', 100, 24, 0.22, 0],
  ['meridian', 90, 24, 0.33, 4.6],
  ['blue-well', 96, 20, 0.18, -1],
  ['heather-and-rain', 80, 16, 0.77, -0.7],
  ['last-tram', 100, 24, 0.22, -3.2],
]
const selection = new Set(process.argv.slice(4))
for (const [id, bpm, bars, overlap, gain, start = 0] of scores) {
  if (selection.size && !selection.has(id)) continue
  const headFrame = Math.round(start * 48000)
  const frames = Math.round((48000 * bars * 240) / bpm)
  const n = Math.round(48000 * overlap)
  const path = join(master, id + '.wav')
  // Fold post-roll into the first bar, keeping the period sample accurate.
  const pcm = readFileSync(input(id))
  assert.equal(pcm.toString('ascii', 36, 40), 'data')
  assert.equal(pcm.readUInt32LE(24), 48000)
  assert.equal(pcm.readUInt16LE(22), 2)
  assert.equal(pcm.readUInt16LE(34), 16)
  assert.ok(pcm.length >= 44 + (frames + n + headFrame) * 4)
  const out = Buffer.from(pcm.subarray(0, 44 + frames * 4))
  out.writeUInt32LE(out.length - 8, 4)
  out.writeUInt32LE(out.length - 44, 40)
  const scale = 10 ** (gain / 20)
  for (let i = 0; i < frames; i++) {
    const a = Math.PI * 0.5 * Math.min(i / n, 1)
    const inLevel = Math.sin(a) * scale
    const tailLevel = Math.cos(a) * scale
    for (const pos of [44 + i * 4, 46 + i * 4]) {
      const head = pcm.readInt16LE(pos + headFrame * 4)
      const tail = i < n ? pcm.readInt16LE(pos + (headFrame + frames) * 4) : 0
      out.writeInt16LE(Math.round(head * inLevel + tail * tailLevel), pos)
    }
  }
  writeFileSync(path, out)
  const track = join(destination, id + '.mp3')
  render(
    '-i',
    path,
    '-map_metadata',
    '-1',
    '-c:a',
    'libmp3lame',
    '-q:a',
    '3',
    '-ar',
    '44100',
    '-metadata',
    'title=' + songs[id],
    '-metadata',
    'album=NEXTGEN PUTT',
    '-metadata',
    'copyright=2026 Johan Caripson, GPLv3',
    track,
  )
  console.log(id, frames / 48000, statSync(track).size)
}

if (selection.size && !selection.has('green')) process.exit(0)

// One sample-accurate mono buffer. Three club attacks of 160 ms followed
// by three 560 ms pocket sounds. Keep a little headroom for synthesized
// resonance and for overlapping events during a short double rebound.
const sounds = [
  ['impact', 0.112, 0.16],
  ['impact', 2.682, 0.16],
  ['impact', 4.707, 0.16],
  ['cup', 0.777, 0.56],
  ['cup', 4.097, 0.56],
  ['cup', 5.652, 0.56],
] as const
const cuts = sounds.map(
  ([id, start, d], i) =>
    '[' +
    (id === 'cup' ? 1 : 0) +
    ':a]atrim=start=' +
    start +
    ':duration=' +
    d +
    ',asetpts=PTS-STARTPTS,' +
    'afade=t=in:d=0.004,afade=t=out:st=' +
    (d - 0.035) +
    ':d=0.035[p' +
    i +
    ']',
)
const assemble =
  sounds.map((_, i) => '[p' + i + ']').join('') +
  'concat=n=' +
  sounds.length +
  ':v=0:a=1,highpass=f=90[reel]'
const reel = join(destination, 'green.wav')
render(
  '-i',
  input('impact'),
  '-i',
  input('cup'),
  '-filter_complex',
  [...cuts, assemble].join(';'),
  '-map',
  '[reel]',
  '-ac',
  '1',
  '-ar',
  '32000',
  '-c:a',
  'pcm_s16le',
  '-bitexact',
  reel,
)
assert.equal(statSync(reel).size, Math.round(2.16 * 32000) * 2 + 44)
