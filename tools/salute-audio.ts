/** Cut the three original 48 kHz celebration takes, leaving the leading
 * transient in place. The bursts use one short master, pitched per shell. */
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
const output = process.argv[2] ?? 'public/sound'
mkdirSync(output, { recursive: true })
const takes = {
  firework: [
    'atrim=start=0.314:end=1.458',
    'asetpts=PTS-STARTPTS',
    'highpass=f=43',
    // Preserve the pop. Lift only the falling sparks behind it.
    "volume='1+4.3*min(1,max(0,(t-0.218)/0.146))':eval=frame",
    'afade=out:st=0.96:d=0.18',
  ],
  shower: [
    'atrim=start=1.88:end=3.276',
    'asetpts=PTS-STARTPTS',
    'highpass=f=440',
    'volume=5.1dB',
    'afade=in:d=0.034',
    'afade=out:st=1.16:d=0.22',
  ],
  gallery: [
    'atrim=start=0.264:end=2.317',
    'asetpts=PTS-STARTPTS',
    'highpass=f=138',
    'volume=17.6dB',
    'afade=in:d=0.021',
    'afade=out:st=1.49:d=0.55',
  ],
}
for (const [id, filters] of Object.entries(takes)) {
  execFileSync('ffmpeg', [
    '-hide_banner',
    '-nostdin',
    '-v',
    'error',
    '-y',
    '-i',
    'art/audio/celebration/' + id + '.wav',
    '-af',
    filters.join(','),
    '-ar',
    '44100',
    '-c:a',
    'libmp3lame',
    '-b:a',
    '160k',
    '-map_metadata',
    '-1',
    '-metadata',
    'artist=Johan Caripson',
    '-metadata',
    'title=NEXTGEN PUTT · ' + id,
    join(output, id + '.mp3'),
  ])
}
