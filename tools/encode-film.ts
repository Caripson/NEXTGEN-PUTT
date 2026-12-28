/** Turn the numbered WebKit captures into one chaptered, silent H.264 file.
 * FFmpeg with libx264 is only needed by this optional documentation tool. */
import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'
import { access, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pipeline } from 'node:stream/promises'

const out = process.env.OUTPUT ?? '.artifacts/film'
const chapters = [
  'Sikta, slå och gå vidare',
  'Bygg med guiden',
  'Rita på fri hand',
  'Flytta ljuset över Soltemplet',
  'Hindertider och slagkarta',
  'Spela tillsammans',
]
const frames: string[] = []
let metadata =
  ';FFMETADATA1\ntitle=NEXTGEN PUTT · Spela och bygg\nartist=Johan Caripson\ncopyright=2026 Johan Caripson · MIT\n'
for (const [i, title] of chapters.entries()) {
  const part = String(i + 1).padStart(2, '0')
  const take = JSON.parse(await readFile(join(out, part + '.json'), 'utf8'))
  assert.ok(
    take.stride === 1 && Number.isInteger(take.frames) && take.frames > 0 && take.frames <= 3600,
    'Record the full chapter ' + part + ' at STRIDE=1',
  )
  const first = frames.length
  for (let j = 0; j < take.frames; j++) {
    const file = join(out, part + '-' + String(j).padStart(5, '0') + '.jpg')
    await access(file)
    frames.push(file)
  }
  console.log(first / 30, title, take.frames)
  metadata += `[CHAPTER]\nTIMEBASE=1/30\nSTART=${first}\nEND=${frames.length}\ntitle=${title}\n`
}
const meta = join(out, 'chapters.txt')
const result = join(out, 'NEXTGEN-PUTT-sv.mp4')
await writeFile(meta, metadata)
const encoder = spawn(
  'ffmpeg',
  [
    '-n',
    '-hide_banner',
    '-loglevel',
    'error',
    '-f',
    'image2pipe',
    '-framerate',
    '30',
    '-vcodec',
    'mjpeg',
    '-i',
    'pipe:0',
    '-f',
    'ffmetadata',
    '-i',
    meta,
    '-map',
    '0:v:0',
    '-map_metadata',
    '1',
    '-map_chapters',
    '1',
    '-an',
    '-filter_threads',
    '1',
    '-vf',
    'scale=in_color_matrix=bt601:out_color_matrix=bt709:in_range=full:out_range=tv,format=yuv420p',
    '-colorspace',
    'bt709',
    '-color_trc',
    'bt709',
    '-color_primaries',
    'bt709',
    '-c:v',
    'libx264',
    '-threads',
    '2',
    '-preset',
    'fast',
    '-crf',
    '17',
    '-g',
    '60',
    '-movflags',
    '+faststart',
    result,
  ],
  { stdio: ['pipe', 'ignore', 'inherit'] },
)
async function* images() {
  for (const filename of frames) yield await readFile(filename)
}
await Promise.all([
  new Promise<void>((done, fail) => {
    encoder.once('error', fail)
    encoder.once('close', (code) => (code === 0 ? done() : fail(Error('FFmpeg exited with ' + code))))
  }),
  pipeline(images(), encoder.stdin),
])
// The strip between the left tool panel and the results card contains
// either the live course, the plan grid or the setup preview. A blank
// canvas in an otherwise valid frame can look fine to the video decoder.
const { stdout } = await promisify(execFile)(
  'ffmpeg',
  [
    '-v',
    'error',
    '-xerror',
    '-threads',
    '1',
    '-filter_threads',
    '1',
    '-i',
    result,
    '-vf',
    'crop=112:330:280:125,signalstats,metadata=print:file=-',
    '-an',
    '-f',
    'null',
    '-',
  ],
  { maxBuffer: 32 * 1024 * 1024, encoding: 'utf8' },
)
const decoded = stdout.split(/^frame:/m).slice(1)
assert.equal(decoded.length, frames.length, 'The decoded frame count changed')
const issues: string[] = []
for (const [i, stats] of decoded.entries()) {
  const low = Number(stats.match(/signalstats\.YMIN=(\d+)/)?.[1])
  const high = Number(stats.match(/signalstats\.YMAX=(\d+)/)?.[1])
  if (!(high - low > 6)) issues.push(frames[i])
}
assert.ok(!issues.length, 'Check the scene in ' + issues.length + ' frames, starting at ' + issues[0])
console.log(result, frames.length, 'frames checked')
