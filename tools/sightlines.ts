/** Measure actual pixels painted when a particle moves in front of the ball. */
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { chromium, webkit } from '@playwright/test'
import { build } from 'vite'
import type * as Lab from './sightline-lab'

const bundle = await build({
  configFile: false,
  publicDir: false,
  logLevel: 'error',
  build: {
    write: false,
    lib: { entry: 'tools/sightline-lab.ts', name: 'PuttSightlines', formats: ['iife'] },
  },
})
const result = Array.isArray(bundle) ? bundle[0] : bundle
if (!('output' in result) || result.output[0].type !== 'chunk') throw Error('Sightline build failed')
const runs = []
for (const engine of [webkit, chromium]) {
  if (process.env.ENGINE && process.env.ENGINE !== engine.name()) continue
  const browser = await engine.launch(
    engine === chromium
      ? {
          executablePath: process.env.CHROMIUM_BIN,
          args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
        }
      : {},
  )
  try {
    const page = await browser.newPage()
    const issues: string[] = []
    page.on('console', (m) => {
      if (m.type() === 'error') issues.push(m.text())
    })
    page.on('pageerror', (err) => issues.push(err.message))
    await page.addScriptTag({ content: result.output[0].code })
    const counts = await page.evaluate(() =>
      (Reflect.get(globalThis, 'PuttSightlines') as typeof Lab).probe(),
    )
    const name = engine.name() + ' ' + browser.version()
    console.log(name)
    console.table(counts)
    assert.deepEqual(issues, [])
    for (const { type, free, ball, cup, near, reduced } of counts) {
      assert.ok(free > 0, type + ' missing in control frame')
      assert.deepEqual({ ball, cup, near, reduced }, { ball: 0, cup: 0, near: 0, reduced: 0 }, type)
    }
    runs.push({ name, counts })
  } finally {
    await browser.close()
  }
}
assert.ok(runs.length > 0, 'Choose webkit or chromium')
const output = process.env.OUTPUT ?? '.artifacts/sightlines.json'
mkdirSync(dirname(output), { recursive: true })
writeFileSync(output, JSON.stringify(runs, null, 2) + '\n')
