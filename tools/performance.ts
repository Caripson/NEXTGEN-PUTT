/** Sample real animation frame intervals on the built game. No changes to the game clock. */
import { mkdirSync, writeFileSync } from 'node:fs'
import { cpus, platform, release, totalmem } from 'node:os'
import { chromium, webkit } from '@playwright/test'

const {
  ENGINE = 'webkit',
  DETAIL = 'auto',
  WIDTH = '1280',
  HEIGHT = '720',
  DPR = '1',
  SAMPLES = '180',
  GAME_URL = 'http://127.0.0.1:4187/',
  OUTPUT,
  CHROMIUM_BIN,
  SOFTWARE_GL,
} = process.env
const width = Number(WIDTH),
  height = Number(HEIGHT),
  deviceScaleFactor = Number(DPR)
const frames = Math.max(30, Number(SAMPLES))
if (!['auto', 'low', 'medium', 'high'].includes(DETAIL)) throw Error('Invalid quality')
if (!['webkit', 'chromium'].includes(ENGINE)) throw Error('Invalid engine')
const browser =
  ENGINE === 'webkit'
    ? await webkit.launch()
    : await chromium.launch({
        executablePath: CHROMIUM_BIN,
        args: SOFTWARE_GL ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
      })
const page = await browser.newPage({
  viewport: { width, height },
  deviceScaleFactor,
  locale: 'en-GB',
  hasTouch: true,
})
const errors: string[] = []
page.on('pageerror', (err) => errors.push(err.message))
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
})
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.setDefaultTimeout(75000)
await page.addInitScript(
  (quality) =>
    localStorage.setItem(
      'ngputt.preferences.v1',
      JSON.stringify({
        quality,
        controls: 'set',
        language: 'en',
        tips: false,
        autoReplay: false,
      }),
    ),
  DETAIL,
)

function report(label: string, items: number[]) {
  const ms = items.slice(1).map((t, i) => t - items[i])
  if (!ms.length) throw Error('Missing frame times during ' + label)
  const sorted = ms.slice().sort((a, b) => a - b)
  const median = sorted[Math.floor(sorted.length * 0.5)]
  const p95 = sorted[Math.ceil(sorted.length * 0.95) - 1]
  const mean = ms.reduce((a, b) => a + b) / ms.length
  const summary = {
    scenario: label,
    n: ms.length,
    fps: +(1000 / mean).toFixed(2),
    mean: +mean.toFixed(2),
    median: +median.toFixed(2),
    p95: +p95.toFixed(2),
    worst: +sorted.at(-1)!.toFixed(2),
    over34: ms.filter((v) => v > 34).length,
  }
  console.log(summary)
  return { ...summary, samples: ms }
}
async function size() {
  return page
    .locator('#world')
    .evaluate((el) => [(el as HTMLCanvasElement).width, (el as HTMLCanvasElement).height])
}
async function steady(label: string) {
  await page.waitForTimeout(3200)
  const start = await size()
  const items = await page.evaluate(async (n) => {
    const times: number[] = []
    for (let i = 0; i <= n; i++)
      times.push(await new Promise<number>((resolve) => requestAnimationFrame(resolve)))
    return times
  }, frames)
  return { ...report(label, items), start, end: await size() }
}
try {
  await page.goto(GAME_URL, { waitUntil: 'domcontentloaded' })
  const quick = page.getByRole('button', { name: 'Quick Play', exact: true })
  await quick.waitFor()
  const gpu = await page.locator('#world').evaluate((el) => {
    const gl = (el as HTMLCanvasElement).getContext('webgl2')!
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      renderer: gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER) as string,
      antialias: gl.getContextAttributes()?.antialias,
      cores: navigator.hardwareConcurrency,
    }
  })
  const info = {
    browser: ENGINE,
    version: browser.version(),
    os: platform() + ' ' + release(),
    cpu: cpus()[0]?.model,
    ramGiB: Math.round(totalmem() / 2 ** 30),
    gpu,
    quality: DETAIL,
    width,
    height,
    deviceScaleFactor,
  }
  console.log(info)
  const menu = await steady('Krabi menu')
  await quick.click()
  const power = page.locator('.dial input')
  await power.fill('798')
  const ready = await steady('Krabi aim')
  const start = await size()
  const flight = page.evaluate(async () => {
    const times: number[] = []
    const limit = performance.now() + 80000
    while (performance.now() < limit) {
      const t = await new Promise<number>((done) => requestAnimationFrame(done))
      if (!document.querySelector('.dial')) times.push(t)
      else if (times.length) break
    }
    return times
  })
  await page.getByRole('button', { name: 'Putt', exact: true }).click()
  const jump = { ...report('Krabi jump', await flight), start, end: await size() }
  await power.waitFor()
  if ((await page.getByTestId('strokes').textContent()) !== '1') throw Error('Jump did not land')
  if (errors.length) throw Error(errors.join('\n'))
  mkdirSync('.artifacts', { recursive: true })
  const file = OUTPUT ?? `.artifacts/perf-${ENGINE}-${width}-${height}-${DETAIL}.json`
  writeFileSync(file, JSON.stringify({ info, scenarios: [menu, ready, jump] }, null, 2))
  console.log('Saved', file)
} finally {
  await browser.close()
}
