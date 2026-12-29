import assert from 'node:assert/strict'
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs'
import { chromium, webkit } from '@playwright/test'
import { build } from 'vite'
import { originalIds } from '../src/course/model'
import { readCourse } from '../src/course/format'
import type * as Lab from './balance-lab'
const buildResult = await build({
  configFile: false,
  publicDir: false,
  logLevel: 'error',
  build: { write: false, lib: { entry: 'tools/balance-lab.ts', name: 'Balance', formats: ['iife'] } },
})
const bundle = Array.isArray(buildResult) ? buildResult[0] : buildResult
if (!('output' in bundle) || bundle.output[0].type !== 'chunk') throw Error('Cannot build audio lab')
const engine = process.env.ENGINE === 'chromium' ? 'chromium' : 'webkit'
const browser =
  engine === 'webkit'
    ? await webkit.launch()
    : await chromium.launch({ executablePath: process.env.CHROMIUM_BIN, args: ['--disable-gpu'] })
const out = process.env.OUTPUT ?? '.artifacts/balance-' + engine
mkdirSync(out, { recursive: true })
const list = process.env.MAPS?.split(' ') ?? originalIds
const rows = []
try {
  for (const id of list) {
    const env = readCourse(readFileSync('public/holes/' + id + '.ngputt.json', 'utf8')).holes[0]
      .conditions
    const p = await browser.newPage()
    try {
      await p.route('**/*', async (r) => {
        const url = new URL(r.request().url())
        if (url.pathname === '/')
          return r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Mix</title>' })
        if (!/^\/sound\/[a-z0-9-]+\.(wav|mp3)$/.test(url.pathname)) return r.abort()
        await r.fulfill({ path: 'public' + url.pathname })
      })
      await p.goto('https://mix.local/')
      await p.addScriptTag({ content: bundle.output[0].code })
      const { pcm, ...row } = await p.evaluate(
        ({ env, record, cheer }) =>
          (Reflect.get(globalThis, 'Balance') as typeof Lab).inspect(env, record, cheer),
        { env, record: process.env.AUDITION === id, cheer: process.env.CHEER !== '0' },
      )
      if (pcm) writeFileSync(out + '/' + id + '.s16le', Buffer.from(pcm, 'base64'))
      const cheer = process.env.CHEER !== '0'
      assert.equal(row.files.includes('gallery'), cheer)
      assert.deepEqual(row.voices, [
        ...(cheer ? ['gallery'] : []),
        'firework',
        'firework',
        'firework',
        'shower',
      ])
      assert.ok(row.idle.lead > 1 && row.focus.lead > 1, id + ' music masked by ambient mix')
      assert.ok(row.mix.peak < 0 && Number.isFinite(row.mix.peak))
      assert.ok(row.focus.music > -100 && row.focus.ambient > -100 && row.finish.rms > -100)
      console.log(id, row.idle.lead, row.focus.lead, row.finish.peak, row.mix.peak)
      rows.push(row)
      writeFileSync(
        out + '/mix.json',
        JSON.stringify({ engine, version: browser.version(), rate: 44100, rows }, null, 2) + '\n',
      )
    } finally {
      await p.close()
    }
  }
} finally {
  await browser.close()
}
