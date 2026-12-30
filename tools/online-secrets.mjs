import process from 'node:process'
import console from 'node:console'
import { URL } from 'node:url'
import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { spawnSync } from 'node:child_process'

const repo = 'Caripson/NEXTGEN-PUTT'
const names = ['CLOUDFLARE_ACCOUNT_ID', 'CLOUDFLARE_API_TOKEN']
const values = parseEnv(readFileSync(new URL('../.env', import.meta.url), 'utf8'))
if (
  !/^[a-f0-9]{32}$/i.test(values.CLOUDFLARE_ACCOUNT_ID ?? '') ||
  !/^\S{20,}$/.test(values.CLOUDFLARE_API_TOKEN ?? '')
) {
  console.error('Fill in CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in .env before uploading.')
  process.exit(1)
}
// The CLI encrypts each value. Never pass one on the command line, log it,
// or send unrelated entries from a developer's .env to this repository.
for (const name of names) {
  const result = spawnSync('gh', ['secret', 'set', name, '--repo', repo], {
    input: values[name],
    stdio: ['pipe', 'ignore', 'inherit'],
  })
  if (result.status !== 0) throw new Error('Could not set ' + name)
}
const list = spawnSync('gh', ['secret', 'list', '--repo', repo, '--json', 'name'], { encoding: 'utf8' })
if (list.status !== 0 || !names.every((name) => JSON.parse(list.stdout).some((s) => s.name === name)))
  throw new Error('Could not verify GitHub secret names.')
console.log('Verified ' + names.join(' and ') + ' in GitHub Actions secrets for ' + repo)
