/** Compare a public or loopback deployment with the local production build. */
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const url = process.env.GAME_URL
assert(url, 'Specify GAME_URL including the project path and trailing slash.')
const base = new URL(url)
assert(
  ['http:', 'https:'].includes(base.protocol) &&
    base.pathname.endsWith('/') &&
    !base.search &&
    !base.hash,
  'Use an HTTP(S) directory URL.',
)
const root = 'dist'
const files = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => relative(root, join(entry.parentPath, entry.name)).split(sep).join('/'))
  .sort()
assert(
  files.includes('index.html') &&
    files.includes('play/index.html') &&
    files.includes('LICENSE') &&
    files.some((f) => f.startsWith('assets/worker-')),
  'Run npm run build first.',
)
const problems: string[] = []
let checked = 0,
  bytes = 0
async function verify() {
  for (;;) {
    const file = files.shift()
    if (!file) return
    const target = new URL(
      file === 'index.html' ? './' : file === 'play/index.html' ? 'play/' : file,
      base,
    )
    try {
      const expected = readFileSync(join(root, file))
      const response = await fetch(target, { redirect: 'error', signal: AbortSignal.timeout(30000) })
      const data = Buffer.from(await response.arrayBuffer())
      if (response.status !== 200) problems.push(file + ' returned HTTP ' + response.status)
      else if (!data.equals(expected)) problems.push(file + ' differs from the local build')
      else {
        checked++
        bytes += data.length
      }
    } catch (error) {
      problems.push(file + ' ' + String(error))
    }
  }
}
await Promise.all([verify(), verify(), verify()])
console.log(checked, 'matching files,', bytes, 'bytes from', base.href)
if (problems.length) {
  console.error(problems.sort().join('\n'))
  process.exitCode = 1
}
