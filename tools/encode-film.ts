/** Optional local documentation tool. Assemble the whole workshop, or use
 * ONLY=01, 07, 08 or 09 for one short lesson with original game music.
 * Include the same readable instructions in a standalone WebVTT transcript. */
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
  'Tajma slaget med pendeln',
  'Kamera, ljus och väder',
  'Dra i banans kanter',
]
const only = process.env.ONLY
const lessons: Record<string, { file: string; song: string }> = {
  '01': { file: 'sikta', song: 'tidelines' },
  '07': { file: 'pendel', song: 'morning-rye' },
  '08': { file: 'vader', song: 'night-crossing' },
  '09': { file: 'kanter', song: 'polar-silk' },
}
assert(
  !only || Object.hasOwn(lessons, only),
  'Choose ONLY=01, 07, 08 or 09, or omit ONLY for the six-chapter workshop',
)
const lesson = only
  ? { ...lessons[only], title: only === '01' ? 'Sikta och ladda' : chapters[Number(only) - 1] }
  : undefined
const name = 'NEXTGEN-PUTT-' + (lesson ? lesson.file + '-' : '') + 'sv'
const clock = (tick: number) => new Date((tick * 1000) / 30).toISOString().slice(11, 23)
let transcript = 'WEBVTT\n'
const frames: string[] = []
let metadata = `;FFMETADATA1\ntitle=NEXTGEN PUTT · ${lesson?.title ?? 'Spela och bygg'}\nartist=Johan Caripson\ncopyright=2026 Johan Caripson, GPLv3\n`
for (const [i, title] of chapters.entries()) {
  const part = String(i + 1).padStart(2, '0')
  if (lesson ? part !== only : i >= 6) continue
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
  const cues: { frame: number; name: string; text: string }[] = take.captions
  for (const [j, cue] of cues.entries()) {
    const start = first + cue.frame
    const end = first + (cues[j + 1]?.frame ?? take.frames)
    assert(start >= first && end <= frames.length && end > start)
    transcript += `\n${clock(start)} --> ${clock(end)}\n${cue.name}\n${cue.text}\n`
  }
  console.log(first / 30, title, take.frames)
  metadata += `[CHAPTER]\nTIMEBASE=1/30\nSTART=${first}\nEND=${frames.length}\ntitle=${title}\n`
}
const meta = join(out, name + '.txt')
const format = process.env.FORMAT ?? 'mp4'
assert(format === 'mp4' || format === 'webm')
const webm = format === 'webm'
const result = join(out, name + '.' + format)
const duration = frames.length / 30
const soundtrack = lesson ? ['-i', 'public/sound/' + lesson.song + '.mp3'] : []
const mix = lesson
  ? [
      '-map',
      '2:a:0',
      '-c:a',
      webm ? 'libopus' : 'aac',
      '-b:a',
      webm ? '128k' : '160k',
      '-af',
      `atrim=end=${duration},afade=t=in:d=0.4,afade=t=out:st=${duration - 1.6}:d=1.6,volume=0.8`,
    ]
  : ['-an']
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
    ...soundtrack,
    '-map',
    '0:v:0',
    '-map_metadata',
    '1',
    '-map_chapters',
    '1',
    ...mix,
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
    webm ? 'libvpx-vp9' : 'libx264',
    '-threads',
    '2',
    '-g',
    '60',
    ...(webm
      ? ['-deadline', 'good', '-cpu-used', '4', '-row-mt', '1', '-b:v', '0', '-crf', '26']
      : ['-preset', 'medium', '-crf', '15', '-movflags', '+faststart']),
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
await writeFile(join(out, name + '.vtt'), transcript)
console.log(result, frames.length, 'frames checked')
