/** Optional offline release check. Decode both streams of every rendition.
 * A normal build verifies the file headers and deployment bytes using Node.
 */
import { strict as assert } from 'node:assert'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { sizesFor, dimensions } from '../src/premiere/renditions'

interface Stream {
  codec_type: string
  codec_name: string
  nb_read_frames: string
  width: number
  height: number
  r_frame_rate: string
  channels: number
}
interface File {
  streams: Stream[]
  format: { duration: string }
}
const directory = process.env.FILM_DIR || 'dist/intro'
const output = []
const only = process.env.ONLY?.split(',')
for (const cut of ['wide', 'tall'] as const) {
  for (const n of sizesFor(cut)) {
    if (only && !only.includes(cut + '-' + n)) continue
    for (const format of ['mp4', 'webm']) {
      const file = cut + '-' + n + '.' + format
      const path = join(directory, file)
      const args = [
        '-v',
        'error',
        '-threads',
        '1',
        '-count_frames',
        '-show_streams',
        '-show_format',
        '-of',
        'json',
        path,
      ]
      const media: File = JSON.parse(execFileSync('ffprobe', args, { encoding: 'utf-8' }))
      const v = media.streams.find((s) => s.codec_type === 'video')
      const a = media.streams.find((s) => s.codec_type === 'audio')
      assert.equal(media.streams.length, 2, file)
      assert(v && a, file)
      assert.deepEqual([v.width, v.height], dimensions(cut, n), file)
      assert.equal(v.codec_name, format === 'mp4' ? 'h264' : 'vp9', file)
      assert.equal(v.r_frame_rate, '25/1', file)
      assert.equal(Number(v.nb_read_frames), 240, file)
      assert.equal(a.codec_name, format === 'mp4' ? 'aac' : 'opus', file)
      assert(Number(a.nb_read_frames) > 400, file)
      assert.equal(a.channels, 2, file)
      const seconds = Number(media.format.duration)
      assert(Math.abs(seconds - 9.6) < 0.035, file)
      const data = readFileSync(path)
      const row = {
        file,
        width: v.width,
        height: v.height,
        video: v.codec_name,
        audio: a.codec_name,
        fps: 25,
        frames: Number(v.nb_read_frames),
        seconds,
        bytes: data.length,
        sha256: createHash('sha256').update(data).digest('hex'),
      }
      console.log(
        file,
        v.width + '×' + v.height,
        v.codec_name,
        a.codec_name,
        row.frames,
        seconds + 's',
        data.length,
      )
      output.push(row)
    }
  }
}
assert(output.length > 0)
if (!only) assert.equal(output.length, 12)
if (process.env.OUTPUT) writeFileSync(process.env.OUTPUT, JSON.stringify(output, null, 2) + '\n')
