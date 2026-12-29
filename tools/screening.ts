/** Production playback probe. Uses native HTML video, an ordinary first
 * launch and the full WebGL renderer. No clock overrides or fake decoders.
 * Use CAPTURE for review pictures and omit it when timing playback.
 */
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium, webkit, expect } from '@playwright/test'
import { consentKey, allStorage, introCookie, settingsKey } from '../src/storage/consent'

const {
  ENGINE = 'webkit',
  GAME_URL = 'http://127.0.0.1:4187/',
  OUTPUT = '.artifacts/screening.json',
  WIDTH = '2560',
  HEIGHT = '1440',
  DPR = '2',
  LANGUAGE = 'sv',
  CAPTURE,
  CHROMIUM_BIN,
  EXPECT_MOVIE,
  MOVIE_ONLY,
  DETAIL = 'auto',
  SOFTWARE_GL,
} = process.env
const width = Number(WIDTH),
  height = Number(HEIGHT),
  density = Number(DPR)
const browser =
  ENGINE === 'webkit'
    ? await webkit.launch()
    : await chromium.launch({
        executablePath: CHROMIUM_BIN,
        args: SOFTWARE_GL ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
      })
const page = await browser.newPage({
  viewport: { width, height },
  screen: { width, height },
  deviceScaleFactor: density,
  locale: LANGUAGE === 'sv' ? 'sv-SE' : 'en-GB',
})
page.setDefaultTimeout(155000)
const origin = new URL(GAME_URL).origin
const problems: string[] = []
const requests: string[] = []
page.on('pageerror', (err) => problems.push(err.message))
page.on('response', (resp) => {
  if (resp.status() >= 400) problems.push(resp.url())
})
page.on('request', (req) => {
  if (/^https?:/.test(req.url()) && new URL(req.url()).origin !== origin) problems.push(req.url())
  if (req.url().includes('/intro/')) requests.push(req.url().split('/').pop()!)
})
try {
  if (CAPTURE) mkdirSync(CAPTURE, { recursive: true })
  await page.addInitScript(
    ({ key, settings, storage, quality, language }) => {
      localStorage.setItem(key, JSON.stringify(storage))
      localStorage.setItem(
        settings,
        JSON.stringify({ language, quality, muted: false, reduced: false }),
      )
      const metrics: {
        click?: number
        playing?: number
        ready?: number
        menu?: number
        end?: number
        removed?: number
        media?: string
        width?: number
        height?: number
        frameCallbacks: number
        stalls: number
        blocks: number[]
        stages: [number, number][]
        gaps: { at: number; interval: number; media: number; advance: number; presented: number }[]
        firstFrame?: number
        lastFrame?: number
        lastPresented?: number
        totalFrames?: number
        droppedFrames?: number
        corruptFrames?: number
        caption?: string
      } = { frameCallbacks: 0, stalls: 0, blocks: [], stages: [], gaps: [] }
      Reflect.set(window, 'movieReport', metrics)
      window.addEventListener(
        'click',
        (e) => {
          if (e.target instanceof Element && e.target.closest('.launch .action'))
            metrics.click = performance.now()
        },
        true,
      )
      new MutationObserver(() => {
        if (!metrics.click) return
        const meter = document.querySelector<HTMLProgressElement>('.film-progress')
        if (meter && meter.value !== metrics.stages.at(-1)?.[0])
          metrics.stages.push([
            Math.round(meter.value * 1000) / 1000,
            Math.round(performance.now() - metrics.click!),
          ])
        if (meter?.value === 1) metrics.ready ??= Math.round(performance.now() - metrics.click!)
        if (!meter) metrics.removed ??= Math.round(performance.now() - metrics.click!)
        if (document.querySelector('.home .quick'))
          metrics.menu ??= Math.round(performance.now() - metrics.click!)
      }).observe(document, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['value'],
      })
      let last = 0
      document.addEventListener(
        'playing',
        (e) => {
          const v = e.target
          if (!(v instanceof HTMLVideoElement)) return
          metrics.media = v.currentSrc.split('/').pop()
          metrics.width = v.videoWidth
          metrics.height = v.videoHeight
          metrics.caption = document.querySelector('.film-definition')?.textContent ?? undefined
          if (metrics.playing !== undefined) return
          metrics.playing = Math.round(performance.now() - metrics.click!)
          // Keep the callback self-contained when Playwright serializes it.
          const callbacks: VideoFrameRequestCallback[] = [
            (now, meta) => {
              const media = Math.round(meta.mediaTime * 1000)
              metrics.firstFrame ??= media
              if (last && now - last > 110) {
                metrics.blocks.push(Math.round(now - last))
                metrics.gaps.push({
                  at: Math.round(last - metrics.click!),
                  interval: Math.round(now - last),
                  media,
                  advance: media - metrics.lastFrame!,
                  presented: meta.presentedFrames - metrics.lastPresented!,
                })
              }
              metrics.lastFrame = media
              metrics.lastPresented = meta.presentedFrames
              last = now
              metrics.frameCallbacks++
              if (v.isConnected && !v.ended) v.requestVideoFrameCallback(callbacks[0])
            },
          ]
          v.requestVideoFrameCallback?.(callbacks[0])
        },
        true,
      )
      document.addEventListener(
        'waiting',
        () => {
          if (metrics.playing !== undefined) metrics.stalls++
        },
        true,
      )
      document.addEventListener(
        'ended',
        (e) => {
          const v = e.target
          if (!(v instanceof HTMLVideoElement)) return
          metrics.end = Math.round(performance.now() - metrics.click!)
          const q = v.getVideoPlaybackQuality?.()
          metrics.totalFrames = q?.totalVideoFrames
          metrics.droppedFrames = q?.droppedVideoFrames
          metrics.corruptFrames = q?.corruptedVideoFrames
        },
        true,
      )
    },
    {
      key: consentKey,
      settings: settingsKey,
      storage: allStorage,
      quality: DETAIL,
      language: LANGUAGE,
    },
  )
  const read = () => page.evaluate(() => Reflect.get(window, 'movieReport'))
  const launch = page.locator('.launch .action'),
    quick = page.locator('.home .quick')
  // A control run uses the same native element with the renderer absent.
  // Local playback only. This isolates driver counters from preloading cost.
  if (MOVIE_ONLY) {
    assert.match(MOVIE_ONLY, /^(wide|tall)-(720|1080|1440|2160)\.(webm|mp4)$/)
    assert.ok(['localhost', '127.0.0.1'].includes(new URL(GAME_URL).hostname))
    await page.route(GAME_URL, (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html>
      <style>body{margin:0;background:#000}video{position:fixed;inset:0;width:100%;height:100%}button{position:relative;z-index:2}</style>
      <div class="launch"><button class="action">Start</button></div><video class="first-flight" playsinline></video>
      <script>const v=document.querySelector('video')
        document.querySelector('button').onclick=e=>{
          e.target.remove()
          v.onended=()=>v.remove()
          v.src='intro/${MOVIE_ONLY}'
          v.play()
        }
      </script>`,
      }),
    )
  }
  await page.goto(GAME_URL, { waitUntil: 'domcontentloaded' })
  await launch.waitFor()
  assert.equal(requests.length, 0)
  await launch.click()
  if (CAPTURE) {
    await page.waitForFunction(() => (document.querySelector('video')?.currentTime ?? 0) > 6.35, null, {
      timeout: 35000,
    })
    await page.screenshot({ path: CAPTURE + '/film.jpg', quality: 94, scale: 'css' })
  }
  await expect(page.locator('.first-flight')).toHaveCount(0, { timeout: 60000 })
  if (!MOVIE_ONLY) await quick.waitFor()
  const metrics = await read()
  if (CAPTURE && !MOVIE_ONLY)
    await page.screenshot({ path: CAPTURE + '/menu.jpg', quality: 94, scale: 'css' })
  const cut = (v: number | undefined) => (v === undefined ? null : Math.round(v))
  const file = await page.evaluate(
    () =>
      performance.getEntriesByType('resource').find((e) => e.name.endsWith('holes/krabi.ngputt.json'))
        ?.startTime,
  )
  const metadata = await page.evaluate(() => ({
    ua: navigator.userAgent,
    screen: [screen.width, screen.height],
    viewport: [innerWidth, innerHeight],
    density: devicePixelRatio,
  }))
  const result = {
    engine: ENGINE,
    version: browser.version(),
    metadata,
    graphics: MOVIE_ONLY ? 'no game' : DETAIL,
    captured: !!CAPTURE,
    unit: 'ms',
    ...metrics,
    click: cut(metrics.click),
    krabiRequested: cut(file === undefined ? undefined : file - metrics.click),
    files: [...new Set(requests)],
    problems,
  }
  console.log(result)
  assert.ok(metrics.media && metrics.end)
  if (EXPECT_MOVIE) assert.equal(metrics.media, EXPECT_MOVIE)
  assert.equal(result.files.length, 1)
  if (MOVIE_ONLY) {
    assert.equal(result.files[0], MOVIE_ONLY)
    assert.deepEqual(problems, [])
    writeFileSync(OUTPUT, JSON.stringify(result, null, 2) + '\n')
  } else {
    assert(file !== undefined && file - metrics.click < metrics.end)
    assert.ok((await page.context().cookies()).some((c) => c.name === introCookie && c.value === '1'))
    await page.goto(GAME_URL)
    await launch.waitFor()
    const before = requests.length
    await launch.click()
    await quick.waitFor()
    assert.equal(requests.length, before)
    assert.deepEqual(problems, [])
    writeFileSync(
      OUTPUT,
      JSON.stringify({ ...result, secondEntryMovieRequests: requests.length - before }, null, 2) + '\n',
    )
  }
} finally {
  await browser.close()
}
