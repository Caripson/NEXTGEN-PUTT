import process from 'node:process'
import console from 'node:console'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'

const { fetch, AbortSignal } = globalThis
if (!existsSync('dist/play/index.html')) throw new Error('Build the site first.')
if (!process.env.CLOUDFLARE_API_TOKEN || !process.env.CLOUDFLARE_ACCOUNT_ID)
  throw new Error('Missing Cloudflare credentials. Check the two repository secrets or .env.')

// Wrangler appends one JSON record per action. Read only this upload's
// public target. Neither credentials nor the deployment log go in dist.
mkdirSync('.artifacts', { recursive: true })
const output = resolve('.artifacts/worker-deploy.ndjson')
rmSync(output, { force: true })
const result = spawnSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'deploy'], {
  env: { ...process.env, WRANGLER_OUTPUT_FILE_PATH: output, WRANGLER_SEND_METRICS: 'false' },
  stdio: 'inherit',
})
if (result.status !== 0) throw new Error('Worker deployment failed.')
const deployment = readFileSync(output, 'utf8')
  .trim()
  .split('\n')
  .map((line) => JSON.parse(line))
  .find((entry) => entry.type === 'deploy' && entry.worker_name === 'nextgen-putt-online')
const origin = deployment?.targets?.find((url) =>
  /^https:\/\/nextgen-putt-online\.[a-z0-9-]+\.workers\.dev$/.test(url),
)
if (!origin) throw new Error('No workers.dev deployment target found.')
for (let attempt = 0; attempt < 12; attempt++) {
  try {
    const response = await fetch(origin + '/health', {
      redirect: 'error',
      signal: AbortSignal.timeout(6000),
    })
    const check = await response.json()
    if (response.ok && check.service === 'nextgen-putt' && check.protocol === 1) {
      writeFileSync('dist/online.json', JSON.stringify({ origin }) + '\n')
      console.log('Online endpoint verified at ' + origin)
      process.exit(0)
    }
  } catch {
    /* DNS and routing may still be propagating on a first deployment. */
  }
  await wait(5000)
}
throw new Error('Online health check failed. Pages upload stopped.')
