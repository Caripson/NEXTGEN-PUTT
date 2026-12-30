import { test, expect, type Page } from '@playwright/test'
import { introCookie } from '../../src/storage/consent'
import { button, strokes } from './flows'

test.beforeEach(async ({ context }) => {
  await context.clearCookies({ name: introCookie })
})

async function open(page: Page, muted = false, reduced = false, path = './') {
  const issues: string[] = [],
    requests: string[] = []
  page.on('pageerror', (err) => issues.push(err.message))
  page.on('request', (req) => requests.push(req.url()))
  await page.addInitScript(
    ({ muted, reduced }) => {
      localStorage.setItem(
        'ngputt.preferences.v1',
        JSON.stringify({ language: 'en', quality: 'low', muted, reduced }),
      )
      const metrics: {
        entry: number
        events: string[]
        playing?: number
        end?: number
        source?: string
        muted?: boolean
        modal?: boolean
        inert?: boolean
        audio?: string | null
        ready?: number
        home?: number
        removed?: number
      } = { entry: 0, events: [] }
      Reflect.set(window, 'filmTiming', metrics)
      for (const type of [
        'waiting',
        'playing',
        'error',
        'stalled',
        'pause',
        'ended',
        'seeking',
        'seeked',
      ]) {
        document.addEventListener(
          type,
          (e) => {
            const video = e.target
            if (video instanceof HTMLVideoElement && metrics.events.length < 32)
              metrics.events.push(
                [
                  type,
                  Math.round(performance.now() - metrics.entry),
                  video.currentTime.toFixed(2),
                  video.readyState,
                  video.currentSrc.split('/').pop(),
                  video.error?.code,
                ].join('/'),
              )
          },
          true,
        )
      }
      window.addEventListener(
        'click',
        (e) => {
          if (e.target instanceof Element && e.target.closest('.launch .action'))
            metrics.entry = performance.now()
        },
        true,
      )
      document.addEventListener(
        'playing',
        (e) => {
          if (e.target instanceof HTMLVideoElement) {
            metrics.playing = performance.now()
            metrics.source = e.target.currentSrc
            metrics.muted = e.target.muted
            const dialog = e.target.closest<HTMLDialogElement>('dialog.first-flight')
            metrics.modal = !!(dialog?.open && dialog.clientHeight && dialog.clientWidth)
            metrics.inert = document.getElementById('root')?.inert
            metrics.audio = dialog?.querySelector('.film-sound')?.getAttribute('aria-pressed')
          }
        },
        true,
      )
      document.addEventListener(
        'ended',
        (e) => {
          if (e.target instanceof HTMLVideoElement) metrics.end = performance.now()
        },
        true,
      )
      new MutationObserver(() => {
        if (!metrics.entry) return
        const meter = document.querySelector<HTMLProgressElement>('.film-progress')
        if (meter?.value === 1) metrics.ready ??= performance.now()
        if (document.querySelector('.home .quick')) metrics.home ??= performance.now()
        if (!meter) metrics.removed ??= performance.now()
      }).observe(document, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['value'],
      })
    },
    { muted, reduced },
  )
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  if (path === './') {
    await expect(page.locator('.launch .action')).toBeVisible()
    expect(requests.filter((r) => /\/intro\/|\/holes\/|\/sound\//.test(r))).toEqual([])
  }
  return { issues, requests }
}
async function times(page: Page) {
  return page.evaluate(() => {
    const r = Reflect.get(window, 'filmTiming')
    const entry = r.entry
    const elapsed = (t?: number) => (t !== undefined ? Math.round(t - entry) : undefined)
    const hole = performance
      .getEntriesByType('resource')
      .find((x) => x.name.endsWith('holes/krabi.ngputt.json'))
    return {
      entry,
      events: r.events,
      playing: elapsed(r.playing),
      end: elapsed(r.end),
      requested: elapsed(hole?.startTime),
      ready: elapsed(r.ready),
      home: elapsed(r.home),
      removed: elapsed(r.removed),
      muted: r.muted,
      modal: r.modal,
      inert: r.inert,
      audio: r.audio,
      source: r.source as string,
    }
  })
}

test('A direct Expedition premiere ends in setup and counts for subsequent Play and direct visits', async ({
  page,
}) => {
  const { issues, requests } = await open(page, false, false, './play/?expedition')
  await expect.poll(async () => (await times(page)).end).toBeDefined()
  expect(await times(page)).toMatchObject({ modal: true, inert: true, muted: true, audio: 'false' })
  await expect(button(page, 'Start Expedition')).toBeEnabled({ timeout: 90000 })
  await expect(page.locator('.setup-go')).toContainText('9 holes · Par 45')
  await expect(page.locator('#root')).not.toHaveAttribute('inert')
  expect(await page.evaluate(() => document.cookie)).toContain(introCookie + '=1')
  const films = () => requests.filter((r) => r.includes('/intro/'))
  const first = films()
  expect(first.length).toBeGreaterThan(0)
  await page.goto('./')
  await page.locator('.launch .action').click()
  await expect(button(page, 'Quick Play')).toBeVisible({ timeout: 90000 })
  await page.goto('./play/?tour=grand-tour')
  await expect(page.locator('.setup-go')).toContainText('18 holes · Par 72', { timeout: 90000 })
  expect(films()).toEqual(first)
  expect(issues).toEqual([])
})

test('An invitation keeps its room code when even muted autoplay needs a tap', async ({ page }) => {
  await page.addInitScript(() => {
    const play = HTMLVideoElement.prototype.play
    HTMLVideoElement.prototype.play = function () {
      HTMLVideoElement.prototype.play = play
      return Promise.reject(new DOMException('Gesture required', 'NotAllowedError'))
    }
  })
  const { issues } = await open(page, false, false, './play/?room=ABC234')
  const start = button(page, 'Watch intro')
  await expect(start).toBeFocused()
  expect(await page.evaluate(() => document.cookie)).not.toContain(introCookie)
  await start.tap()
  await expect.poll(async () => (await times(page)).playing).toBeDefined()
  await page.keyboard.press('m')
  await expect(button(page, 'Film sound')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog.first-flight')).toHaveCount(0)
  await expect(page.locator('#club-code')).toHaveValue('ABC234')
  await expect(page.locator('#club-code')).toBeEditable()
  expect(await page.evaluate(() => document.cookie)).toContain(introCookie + '=1')
  expect(issues).toEqual([])
})

test('The premiere plays over real course loading, then the same tab plays and reloads without a second intro', async ({
  page,
  baseURL,
}, info) => {
  test.setTimeout(200000)
  await page.setViewportSize({ width: 1024, height: 590 })
  const { issues, requests } = await open(page)
  const intro = page.locator('dialog.first-flight')
  await page.locator('.launch .action').click()
  await expect(page).toHaveURL(new URL('play/', baseURL).href)
  await expect.poll(async () => (await times(page)).playing).toBeDefined()
  // Sample the actual decoded frame in the playing handler. A very slow
  // graphics driver can consume most of the movie in one shader compilation.
  expect(await times(page)).toMatchObject({ modal: true, inert: true, audio: 'true' })
  await page.screenshot({ path: info.outputPath('opening.jpg') })
  await expect(intro).toHaveCount(0, { timeout: 35000 })
  const quick = button(page, 'Quick Play')
  await expect(quick).toBeVisible({ timeout: 80000 })
  const observed = await times(page)
  console.log('First Flight timing', observed)
  expect(observed.source).toMatch(/\/intro\/wide-720\.(webm|mp4)$/)
  expect(observed.end).toBeDefined()
  expect(observed.requested!).toBeLessThan(observed.end!)
  expect(observed.entry).toBeGreaterThan(0)
  expect(observed.muted).toBe(false)
  expect(await page.evaluate(() => document.cookie)).toContain('ngputt.intro.v1=1')
  expect(requests.filter((f) => f.includes('/holes/')).map((f) => f.split('/').pop())).toEqual([
    'krabi.ngputt.json',
  ])
  await expect.poll(() => requests.some((r) => r.endsWith('sound/first-flight.mp3'))).toBe(true)
  await quick.click()
  await expect(strokes(page)).toHaveText('0')
  await expect.poll(() => requests.some((r) => r.endsWith('sound/tidelines.mp3'))).toBe(true)
  const movies = requests.filter((r) => r.includes('/intro/'))
  await page.reload()
  await expect(quick).toBeVisible({ timeout: 80000 })
  expect(requests.filter((r) => r.includes('/intro/'))).toEqual(movies)
  expect(issues).toEqual([])
})
test('Portrait premiere respects mute, can be skipped with Escape and remains available from credits', async ({
  page,
}, info) => {
  test.setTimeout(180000)
  await page.setViewportSize({ width: 390, height: 844 })
  const { issues, requests } = await open(page, true)
  await page.keyboard.press('Enter')
  const intro = page.locator('dialog.first-flight')
  await expect(intro).toBeVisible()
  await expect(button(page, 'Film sound')).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(async () => (await times(page)).playing).toBeDefined()
  expect((await times(page)).source).toMatch(/\/intro\/tall-720\.(mp4|webm)$/)
  expect((await times(page)).muted).toBe(true)
  await page.screenshot({ path: info.outputPath('portrait.jpg') })
  await page.keyboard.press('Escape')
  await expect(intro).toHaveCount(0)
  await expect(button(page, 'Quick Play')).toBeVisible({ timeout: 80000 })
  await button(page, 'Settings').tap()
  await button(page, 'Credits').tap()
  const formats = page.getByRole('combobox', { name: 'Intro resolution' })
  await expect(formats.locator('option')).toHaveCount(3)
  await formats.selectOption('1080')
  await button(page, 'Watch intro').tap()
  await expect(intro).toBeVisible()
  await expect(intro.getByRole('progressbar')).toHaveCount(0)
  await expect(intro.locator('video')).toHaveAttribute('src', /tall-1080\./)
  await expect
    .poll(() =>
      intro
        .locator('video')
        .evaluate((video: HTMLVideoElement) => video.readyState >= 2 && video.currentTime > 0),
    )
    .toBe(true)
  await page.keyboard.press('p')
  const resume = button(page, 'Resume film')
  await expect(resume).toBeVisible()
  const frozen = () =>
    intro.locator('video').evaluate((video: HTMLVideoElement) => [video.paused, video.currentTime])
  const frame = await frozen()
  expect(frame[0]).toBe(true)
  await page.keyboard.press('c')
  await expect(button(page, 'Film captions')).toHaveAttribute('aria-pressed', 'true')
  await expect(intro.locator('.film-caption')).toBeVisible()
  await page.keyboard.press('m')
  await page.keyboard.press('m')
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height })
    const bounds = await intro.locator('button').evaluateAll((nodes) =>
      nodes.map((node) => {
        const b = node.getBoundingClientRect()
        return (
          b.left >= 0 &&
          b.right <= innerWidth &&
          b.width >= 44 &&
          b.height >= 44 &&
          b.bottom <= innerHeight
        )
      }),
    )
    expect(bounds).toEqual([true, true, true, true])
  }
  expect(await frozen()).toEqual(frame)
  await page.screenshot({ path: info.outputPath('paused-portrait.jpg') })
  await resume.tap()
  await expect(button(page, 'Pause film')).toBeVisible()
  await expect.poll(async () => (await frozen())[0]).toBe(false)
  await button(page, 'Skip intro').tap()
  await expect(intro).toHaveCount(0)
  await expect(button(page, 'Watch intro')).toBeVisible()
  expect(requests.filter((r) => r.includes('/sound/'))).toEqual([])
  expect(issues).toEqual([])
})
test('Reduced motion enters directly, and a failed video also leaves a playable menu', async ({
  page,
}) => {
  test.setTimeout(205000)
  const { issues, requests } = await open(page, false, true)
  await page.locator('.launch .action').click()
  const quick = button(page, 'Quick Play')
  await expect(quick).toBeVisible({ timeout: 80000 })
  expect(requests.some((r) => r.includes('/intro/'))).toBe(false)
  await page.goto('./')
  await page.route('**/intro/**', (route) => route.abort())
  await page.evaluate(() => {
    localStorage.setItem(
      'ngputt.preferences.v1',
      JSON.stringify({ quality: 'low', language: 'en', reduced: false }),
    )
  })
  await page.locator('.launch .action').click()
  await expect(quick).toBeVisible({ timeout: 80000 })
  expect(requests.some((r) => r.includes('/intro/'))).toBe(true)
  await expect(page.locator('dialog.first-flight')).toHaveCount(0)
  await quick.click()
  await expect(strokes(page)).toHaveText('0')
  expect(issues).toEqual([])
})

test('A missing preferred film falls back to another compatible source. Credits expose the desktop sizes', async ({
  page,
}) => {
  test.setTimeout(215000)
  await page.setViewportSize({ width: 1450, height: 817 })
  const attempts = new Set<string>()
  await page.route('**/intro/**', (route) => {
    const f = route.request().url().split('/').pop()!
    attempts.add(f)
    if (f === [...attempts][0]) return route.abort()
    return route.continue()
  })
  const { issues } = await open(page, true)
  await page.locator('.launch .action').click()
  await expect.poll(async () => (await times(page)).playing).toBeDefined()
  const file = (await times(page)).source.split('/').pop()
  expect(attempts.size).toBeGreaterThan(1)
  expect(file).not.toBe([...attempts][0])
  expect(file).toMatch(/^wide-(720|1080)\.(mp4|webm)$/)
  const quick = button(page, 'Quick Play')
  await expect(quick).toBeVisible({ timeout: 115000 })
  await button(page, 'Settings').click()
  await button(page, 'Credits').click()
  const options = page.getByRole('combobox', { name: 'Intro resolution' })
  await expect(options.locator('option')).toHaveCount(5)
  await options.selectOption('2160')
  await expect(options).toHaveValue('2160')
  expect(issues).toEqual([])
})
