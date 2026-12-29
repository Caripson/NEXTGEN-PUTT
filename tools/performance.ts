import { returningProfile } from './test-profile'
/** Sample real animation frame intervals on the built game. No changes to the game clock. */
import { mkdirSync, writeFileSync } from 'node:fs'
import { cpus, platform, release, totalmem } from 'node:os'
import { chromium, webkit } from '@playwright/test'
import { originalIds, tourPlaces, expeditionIds } from '../src/course/model'
import { originals } from '../src/course/catalog'
import { en } from '../src/lang/en'
import { dragProbe } from './drag'
import { steeringProbe } from './steering'
import { atCapacity } from './capacity'
import { MAX_PARTS, readCourse } from '../src/course/format'
import { readFile } from 'node:fs/promises'

const {
  TOUR,
  STEER,
  CAPACITY,
  COURSE,
  PAN,
  ENGINE = 'webkit',
  DETAIL = 'auto',
  SCALE = '100',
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
if (!['100', '85', '70', '60'].includes(SCALE)) throw Error('Invalid 3D resolution')
if (!['auto', 'low', 'medium', 'high'].includes(DETAIL)) throw Error('Invalid quality')
if (!['webkit', 'chromium'].includes(ENGINE)) throw Error('Invalid engine')
if (STEER && (TOUR || CAPACITY || COURSE)) throw Error('Run STEER separately on Krabi')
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
await page.addInitScript(returningProfile)
await page.addInitScript(
  ({ quality, controls, resolution }) =>
    localStorage.setItem(
      'ngputt.preferences.v1',
      JSON.stringify({
        quality,
        resolution,
        controls,
        language: 'en',
        tips: false,
        autoReplay: false,
      }),
    ),
  { quality: DETAIL, resolution: SCALE, controls: STEER ? 'pull' : 'set' },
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
const button = (name: string) => page.getByRole('button', { name, exact: true })
const power = page.locator('.dial input')
async function stroke(label: string) {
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
  await button('Putt').click()
  const sample = { ...report(label, await flight), start, end: await size() }
  await power.waitFor()
  if ((await page.getByTestId('strokes').textContent()) !== '1')
    throw Error(label + ' did not finish in one stroke')
  return sample
}
try {
  await page.goto(new URL('play/', GAME_URL).href, { waitUntil: 'domcontentloaded' })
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
    resolution: SCALE,
    width,
    height,
    deviceScaleFactor,
  }
  console.log(info)
  const scenarios: Awaited<ReturnType<typeof steady>>[] = []
  if (STEER) {
    await quick.click()
    for (const { times, ...sample } of await steeringProbe(page, frames)) {
      scenarios.push({ ...report('Krabi ' + sample.action, times), ...sample })
      console.log('Draws', sample.rendered, 'Angle', sample.yaw, 'Power', sample.level)
    }
  } else if (CAPACITY || COURSE) {
    const bytes = COURSE ? await readFile(COURSE, 'utf8') : atCapacity()
    const files = readCourse(bytes)
    if (files.holes.length !== 1) throw Error('Use one hole for the Studio performance run')
    const src = files.holes[0]
    const prefix = COURSE ? src.name : 'Full'
    await button(en.studio).click()
    await page.locator('input[type=file]').setInputFiles({
      name: 'capacity.ngputt.json',
      mimeType: 'application/json',
      buffer: Buffer.from(bytes),
    })
    await page.locator('.tile-open').filter({ hasText: src.name }).click()
    await page.locator('.edit-surface').waitFor()
    const [download] = await Promise.all([page.waitForEvent('download'), button(en.saveFile).click()])
    const file = readCourse(await readFile(await download.path(), 'utf8')).holes[0]
    if (
      (!COURSE && file.parts.length !== MAX_PARTS) ||
      file.id === src.id ||
      JSON.stringify(file.parts) !== JSON.stringify(src.parts)
    )
      throw Error('Studio round trip changed the course')
    const pic = async (label: string) => {
      if (process.env.CAPTURE)
        await page.screenshot({ path: process.env.CAPTURE + '/' + label + '.jpg', quality: 90 })
    }
    const drag = async (orbit: boolean) => {
      const start = await size()
      const { times, rendered } = await dragProbe(page, frames, orbit)
      const sample = {
        ...report(prefix + (orbit ? ' orbit' : ' pan'), times),
        start,
        end: await size(),
        rendered,
      }
      scenarios.push(sample)
      console.log('Color clear during', rendered, 'frame intervals')
    }
    scenarios.push(await steady(prefix + ' plan'))
    await pic('plan')
    if (PAN) await drag(false)
    await button('3D').click()
    scenarios.push(await steady(prefix + ' inspection'))
    await pic('inspection')
    if (PAN) await drag(true)
    await button(en.test).click()
    await power.fill('320')
    scenarios.push(await steady(prefix + ' aim'))
    await pic('aim')
    scenarios.push(await stroke(prefix + ' rolling'))
  } else if (TOUR) {
    for (const [i, place] of originalIds.entries()) {
      if (TOUR === 'expedition' && !expeditionIds.some((id) => id === place)) continue
      if (TOUR === 'classic' && !tourPlaces.some((id) => id === place)) continue
      await button(en.studio).click()
      await page
        .locator('.library-tabs')
        .getByRole('button', { name: en.originals, exact: true })
        .click()
      await button(en.play + ' ' + originals[i].name).click()
      await power.fill('320')
      const number = await page.locator('.course-title > strong').textContent()
      if (number !== String(i + 1).padStart(2, '0')) throw Error('Wrong course for ' + place)
      scenarios.push(await steady(place + ' aim'))
      scenarios.push(await stroke(place + ' rolling'))
      await button(en.pause).click()
      await button(en.home).click()
    }
  } else {
    scenarios.push(await steady('Krabi menu'))
    await quick.click()
    await power.fill('798')
    scenarios.push(await steady('Krabi aim'))
    scenarios.push(await stroke('Krabi jump'))
  }
  if (errors.length) throw Error(errors.join('\n'))
  mkdirSync('.artifacts', { recursive: true })
  const file =
    OUTPUT ??
    `.artifacts/perf-${COURSE ? 'course-' : CAPACITY ? 'full-' : TOUR ? 'tour-' : STEER ? 'steer-' : ''}${ENGINE}-${width}-${height}-${DETAIL}.json`
  writeFileSync(file, JSON.stringify({ info, scenarios }, null, 2))
  console.log('Saved', file)
} finally {
  await browser.close()
}
