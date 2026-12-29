/** Optional standalone hardware probe. Use the actual WebGPU module
 * without starting the 3D game, creating a WebGL context or changing
 * browser flags. A successful compute check does not imply reliable
 * operation of two graphics APIs on the same driver. */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { build } from 'vite'
import { capacity, stride } from '../src/render/particles/runtime'
import type { connect } from '../src/render/particles/weather-gpu'

const output = process.env.OUTPUT ?? '.artifacts/device'
const bundled = await build({
  configFile: false,
  publicDir: false,
  logLevel: 'silent',
  build: {
    write: false,
    target: 'es2022',
    minify: false,
    lib: {
      name: 'Weather',
      entry: 'src/render/particles/weather-gpu.ts',
      formats: ['iife'],
    },
  },
})
const result = Array.isArray(bundled) ? bundled[0] : bundled
assert('output' in result && result.output.length === 1 && result.output[0].type === 'chunk')
const source = result.output[0].code
const browser = await chromium.launch({ channel: 'chrome' })
const issues: string[] = []
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 240 } })
  page.on('pageerror', (err) => issues.push(err.message))
  page.on('console', (message) => {
    if (message.type() === 'error') issues.push(message.text())
  })
  // Use loopback for a secure document, served entirely by the test.
  const url = 'http://127.0.0.1:4187/check'
  await page.route('**/*', (route) =>
    route.request().url() === url
      ? route.fulfill({
          contentType: 'text/html',
          body: '<!doctype html><link rel="icon" href="data:,"><title>NEXTGEN PUTT</title>',
        })
      : route.abort(),
  )
  await page.goto(url)
  await page.addScriptTag({ content: source })
  const report = await page.evaluate(
    async ({ count, stride }) => {
      if (!navigator.gpu) throw Error('WebGPU unavailable')
      const module = Reflect.get(window, 'Weather') as { connect: typeof connect }
      let lost = false
      const device = await module.connect(true, () => {
        lost = true
      })
      if (typeof device === 'string') throw Error('Hardware WebGPU required. Adapter is ' + device)
      const run = (mode: number, seconds: number) =>
        new Promise<Float32Array>((resolve, reject) => {
          const timer = window.setTimeout(() => reject(Error('WebGPU transfer timed out')), 8000)
          const accepted = device.send(
            { seconds, mode, count, meanX: 1.6, meanZ: 5.7, windX: 3.3, windZ: 2 },
            (array) => {
              window.clearTimeout(timer)
              resolve(array.slice())
            },
          )
          if (!accepted) {
            window.clearTimeout(timer)
            reject(Error('Unavailable WebGPU buffer'))
          }
        })
      let completed = 0
      const values = []
      try {
        for (const [name, mode] of [
          ['rain', 1],
          ['snow', 2],
          ['dust', 5],
          ['spray', 6],
        ] as const) {
          let first: Float32Array | undefined
          let min = Infinity,
            max = -Infinity
          for (const seconds of [2.4, 8, 19.5, 0, 2.4]) {
            const data = await run(mode, seconds)
            if (lost || data.length !== stride * count || !data.every(Number.isFinite))
              throw Error('Invalid ' + name + ' sample')
            for (let offset = 1; offset < data.length; offset += stride) {
              min = Math.min(min, data[offset])
              max = Math.max(max, data[offset])
            }
            if (!first) first = data
            else {
              const previous = first
              const same = data.every((v, i) => v === previous[i])
              if (same !== (seconds === 2.4)) throw Error('Non-reproducible motion in ' + name)
            }
            completed++
          }
          values.push({ name, minY: min, maxY: max })
        }
      } finally {
        device.destroy()
      }
      return { particles: count, completed, values }
    },
    { count: capacity, stride },
  )
  assert.deepEqual(issues, [])
  assert.equal(report.completed, 20)
  await mkdir(output, { recursive: true })
  const summary = { browser: 'Chrome ' + browser.version(), mode: 'hardware compute only', ...report }
  await writeFile(join(output, 'results.json'), JSON.stringify(summary, null, 2) + '\n')
  console.log(summary)
} finally {
  await browser.close()
}
