/** Cut the five original location cues from a single stereo master.
 * See art/audio/cues.json. The encoded takes ship with the game. */
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'
const source = process.argv[2] ?? '.artifacts/sound13/expedition.wav'
const out = process.argv[3] ?? 'public/sound'
mkdirSync(out, { recursive: true })
const cues = ['burner', 'cavern', 'lakebell', 'floe', 'viaduct']
for (const [i, id] of cues.entries()) {
  const clip = ['-hide_banner', '-nostdin', '-ss', String(i * 10 + 0.1), '-i', source, '-t', '9.8']
  const meter = spawnSync('ffmpeg', [...clip, '-af', 'volumedetect', '-f', 'null', '-'], {
    encoding: 'utf8',
  })
  const peak = Number(/max_volume:\s*([-0-9.]+) dB/.exec(meter.stderr)?.[1])
  if (meter.status || !Number.isFinite(peak)) throw Error('Cannot read ' + id)
  const filter = 'volume=' + (-3.5 - peak) + 'dB,afade=in:d=0.2,afade=out:st=9.09:d=0.7'
  execFileSync('ffmpeg', [
    ...clip,
    '-y',
    '-loglevel',
    'error',
    '-af',
    filter,
    '-ar',
    '44100',
    '-c:a',
    'libmp3lame',
    '-b:a',
    '112k',
    '-map_metadata',
    '-1',
    '-metadata',
    'artist=Johan Caripson',
    '-metadata',
    'title=NEXTGEN PUTT · ' + id,
    join(out, id + '.mp3'),
  ])
}
