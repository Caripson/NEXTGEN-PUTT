import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { build } from 'vite'
import { exampleNames } from '../src/editor/sets'
import { catalogue } from '../src/editor/palette'
import type * as Lab from './thumb-studio'

const bundle = await build({
  configFile: false,
  publicDir: false,
  logLevel: 'error',
  build: {
    write: false,
    lib: { entry: 'tools/thumb-studio.ts', name: 'PuttThumbs', formats: ['iife'] },
  },
})
const result = Array.isArray(bundle) ? bundle[0] : bundle
if (!('output' in result) || result.output[0].type !== 'chunk') throw Error('Preview build failed')
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_BIN,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  const errors: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.addScriptTag({ content: result.output[0].code })
  const sets = process.argv.includes('--sets')
  const ids = sets ? exampleNames : catalogue
  const images = await page.evaluate(
    (groups) => (Reflect.get(globalThis, 'PuttThumbs') as typeof Lab).thumbnails(groups),
    sets,
  )
  assert.deepEqual(errors, [])
  assert.equal(Object.keys(images).length, ids.length)
  const dir = process.env.OUTPUT ?? (sets ? 'src/ui/sets' : 'src/ui/previews')
  mkdirSync(dir, { recursive: true })
  for (const tool of ids) {
    const url = images[tool]
    assert.ok(url?.startsWith('data:image/webp;base64,'), tool)
    writeFileSync(dir + '/' + tool + '.webp', Buffer.from(url.split(',')[1], 'base64'))
  }
  console.log('Rendered', ids.length, 'thumbnails in', dir)
} finally {
  await browser.close()
}
