import type { CourseFile } from '../course/model'
import { readCourse } from '../course/format'

/** One versioned, self-contained URL fragment. Never fetch a location from
 * a file or URL. Input and output have separate budgets to bound inflation. */
export const LINK_LIMIT = 16384
export const LINK_BYTES = 96 * 1024
export const LINK_PREFIX = '#course='
const alphabet = /^[A-Za-z0-9_-]+$/
export class LinkError extends Error {
  constructor(public reason: 'size' | 'invalid' | 'unsupported') {
    super(reason)
  }
}
function pack(bytes: Uint8Array) {
  if (bytes.length > LINK_LIMIT) throw new LinkError('size')
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
}
function unpack(s: string) {
  if (!alphabet.test(s) || s.length % 4 === 1) throw new LinkError('invalid')
  const bytes = Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (char) =>
    char.charCodeAt(0),
  )
  if (pack(bytes) !== s) throw new LinkError('invalid')
  return bytes
}
async function transcode(bytes: Uint8Array, compress: boolean) {
  const codec = compress ? globalThis.CompressionStream : globalThis.DecompressionStream
  if (typeof codec !== 'function') throw new LinkError('unsupported')
  const input = new Blob([bytes.slice().buffer])
  const reader = input.stream().pipeThrough(new codec('gzip')).getReader()
  const limit = compress ? LINK_LIMIT : LINK_BYTES
  const output = new Uint8Array(limit)
  let length = 0
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      if (length + value.length > limit) throw new LinkError('size')
      output.set(value, length)
      length += value.length
    }
    return output.subarray(0, length)
  } catch (error) {
    await reader.cancel().catch(() => {})
    throw error
  } finally {
    reader.releaseLock()
  }
}
function validated(data: string) {
  const file = readCourse(data)
  if (file.holes.reduce((n, h) => n + h.parts.length, 0) > 480) throw new LinkError('size')
  return file
}
export async function courseLink(file: CourseFile, current: string): Promise<string> {
  const url = new URL(current)
  if (!['https:', 'http:'].includes(url.protocol)) throw new LinkError('unsupported')
  url.hash = url.search = url.username = url.password = ''
  // Strip any welcome shortcuts and use the same installation, including
  // deployments at a nested base path. No dependency on a fixed domain.
  url.pathname = url.pathname.replace(/\/index\.html$/, '/')
  const data = JSON.stringify(file)
  const raw = new TextEncoder().encode(data)
  if (raw.length > LINK_BYTES) throw new LinkError('size')
  validated(data)
  let body = raw,
    mode = 'u'
  if (typeof CompressionStream === 'function' && typeof DecompressionStream === 'function') {
    try {
      const zipped = await transcode(raw, true)
      if (zipped.length < raw.length) {
        body = zipped
        mode = 'g'
      }
    } catch (error) {
      if (error instanceof LinkError && error.reason === 'size') throw error
      // An older WebView can still share short, uncompressed layouts.
    }
  }
  url.hash = LINK_PREFIX + '1' + mode + '.' + pack(body)
  if (url.href.length > LINK_LIMIT) throw new LinkError('size')
  return url.href
}
export async function openLink(fragment: string): Promise<CourseFile> {
  if (fragment.length > LINK_LIMIT) throw new LinkError('size')
  if (!fragment.startsWith(LINK_PREFIX)) throw new LinkError('invalid')
  const id = fragment.slice(LINK_PREFIX.length)
  if (!/^1[ug]\./.test(id)) throw new LinkError('invalid')
  try {
    const bytes = unpack(id.slice(3))
    const raw = id[1] === 'u' ? bytes : await transcode(bytes, false)
    const text = new TextDecoder('utf-8', { fatal: true }).decode(raw)
    return validated(text)
  } catch (error) {
    if (error instanceof LinkError) throw error
    throw new LinkError('invalid')
  }
}
