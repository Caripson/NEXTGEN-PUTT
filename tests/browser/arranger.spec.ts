import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse, writeCourse } from '../../src/course/format'
import { envelope } from '../../src/course/model'
import type { Round } from '../../src/rules/match'
import { openLink } from '../../src/storage/link'
import { original } from '../helpers'
import { button, strokes } from './flows'
import { paintedFrames } from '../ball-frame'

async function open(page: Page, language: 'sv' | 'en') {
  const issues: string[] = []
  page.on('pageerror', (e) => issues.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') issues.push(m.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) issues.push(r.status() + ' ' + r.url())
  })
  await page.addInitScript(
    (language) =>
      localStorage.setItem(
        'ngputt.preferences.v1',
        JSON.stringify({
          quality: 'low',
          language,
          tips: false,
          reduced: true,
          muted: true,
        }),
      ),
    language,
  )
  await page.goto('./play/?studio=round')
  await expect(page.locator('.library-grid .start-building')).toBeVisible({ timeout: 75000 })
  return issues
}
async function set(page: Page, name: string, value: string) {
  const input = page.getByLabel(name, { exact: true })
  await input.fill(value)
  await input.press('Enter')
}
async function check(page: Page) {
  await page.evaluate(async () => {
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    )
  })
  const issues = await page.locator('.library').evaluate((root) => {
    const issues: string[] = []
    const nodes = Array.from(
      root.querySelectorAll<HTMLElement>(
        'button,.order-rows,.round-name,.position-tools,.order-head,.pick-grid,.list-card,.tile-actions,.tabs,.workshop-actions,.workshop-top',
      ),
    )
    for (const n of nodes) {
      const r = n.getBoundingClientRect()
      const label = n.getAttribute('aria-label') || n.className || n.innerText.slice(0, 20)
      if (!r.width) continue
      if (n.matches('button') && (r.width < 43.95 || r.height < 43.95)) issues.push('small ' + label)
      if (n.scrollWidth > n.clientWidth + 1 || r.left < -0.51 || r.right > innerWidth + 0.51)
        issues.push('clipped ' + label)
      if (n.matches('button') && n.scrollHeight > n.clientHeight + 1)
        issues.push('truncated ' + label + ' ' + n.scrollHeight + '/' + n.clientHeight)
      if (n.matches('.order-rows,.pick-grid') && r.height < 58) issues.push('short ' + label)
      if (
        !n.closest('.library-grid,.order-rows,.pick-grid,.round-empty') &&
        (r.top < -0.51 || r.bottom > innerHeight + 0.51)
      )
        issues.push('outside ' + label)
    }
    return issues
  })
  expect(issues, JSON.stringify(page.viewportSize())).toEqual([])
}
test('Arrange a round, edit one occurrence, recover the draft and play the exported order', async ({
  page,
}, info) => {
  test.setTimeout(280000)
  await page.setViewportSize({ width: 1180, height: 820 })
  const issues = await open(page, 'en')
  const tap = (name: string) => button(page, name).tap()
  await page.locator('.start-building button').tap()
  await set(page, 'List name', 'Twilight')
  await tap('Add hole · Last Light')
  await tap('Add hole · West Coast Welcome')
  await tap('Examples')
  await tap('Add hole · Norrskensbukten')
  const names = page.locator('.order-select strong')
  await expect(names).toHaveText(['Last Light', 'West Coast Welcome', 'Norrskensbukten'])
  await page.screenshot({ path: info.outputPath('arrange.jpg') })
  const grips = page.locator('.order-grip')
  const first = await grips.first().boundingBox()
  const last = await grips.last().boundingBox()
  if (!first || !last) throw Error('Missing order grips')
  await page.mouse.move(first.x + 22, first.y + 22)
  await page.mouse.down()
  await page.mouse.move(last.x + 22, last.y + 22, { steps: 6 })
  await page.mouse.up()
  await expect(names).toHaveText(['West Coast Welcome', 'Norrskensbukten', 'Last Light'])
  await grips.last().press('ArrowUp')
  await expect(names).toHaveText(['West Coast Welcome', 'Last Light', 'Norrskensbukten'])
  await tap('Duplicate')
  await tap('Remix hole 3')
  await set(page, 'Hole name', 'Lantern run')
  await tap('Environment')
  await set(page, 'Wind', '1')
  await expect(page.locator('.studio-save')).toContainText('Saved')
  await tap('Back')
  const result = ['West Coast Welcome', 'Last Light', 'Lantern run', 'Norrskensbukten']
  await expect(names).toHaveText(result)
  await tap('Undo')
  await expect(names).toHaveText(['West Coast Welcome', 'Last Light', 'Last Light', 'Norrskensbukten'])
  await tap('Redo')
  await expect(names).toHaveText(result)
  await page.reload()
  await tap('Course Studio')
  await tap('Playlists')
  await tap('Continue building Twilight')
  await expect(names).toHaveText(result)
  await expect(page.locator('.order-select[aria-pressed=true]')).toHaveAccessibleName('3. Lantern run')
  const downloaded = page.waitForEvent('download')
  await tap('Export')
  const data = readCourse(await readFile(await (await downloaded).path(), 'utf8'))
  expect(data.name).toBe('Twilight')
  expect(data.holes.map((h) => h.name)).toEqual(result)
  expect(data.holes[1]).toEqual(original('krabi'))
  expect(data.holes[2].id).not.toBe(data.holes[1].id)
  expect(data.holes[2].conditions.wind).toBe(1)
  await tap('Save round')
  await expect(page.locator('.list-card')).toHaveCount(1)
  await tap('Play')
  await expect(page.locator('.queue-name input')).toHaveValue('Twilight')
  await expect(page.locator('.preview-entry')).toHaveText(result.map((v, i) => i + 1 + '. ' + v))
  await tap('Start match')
  await expect(strokes(page)).toHaveText('0')
  const match = await page.evaluate(
    () => JSON.parse(localStorage.getItem('ngputt.match.v1.group')!).round as Round,
  )
  expect(match.holes).toEqual(data.holes)
  expect(issues).toEqual([])
})
test('Swedish playlist cards, a long round and replacement controls fit short and rotating touch screens', async ({
  page,
}, info) => {
  test.setTimeout(270000)
  const issues = await open(page, 'sv')
  const tap = (name: string) => button(page, name).tap()
  const holes = Array.from({ length: 27 }, (_, i) => ({
    ...original('tylosand'),
    name: i === 0 ? 'W'.repeat(64) : 'Utslag ' + (i + 1),
  }))
  await page.locator('input[type=file]').setInputFiles({
    name: 'holes.ngputt.json',
    mimeType: 'application/json',
    buffer: Buffer.from(writeCourse(envelope(holes, 'Kvällsgolf'))),
  })
  await expect(page.locator('.list-card')).toHaveCount(1)
  const sizes = [
    [1180, 820],
    [840, 550],
    [568, 320],
    [320, 460],
    [390, 685],
    [844, 390],
    [820, 1180],
  ]
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    await check(page)
    if (width === 1180) await page.screenshot({ path: info.outputPath('spellista.jpg') })
  }
  await tap('Öppna i rundbyggaren Kvällsgolf')
  await expect(page.locator('.order-rows li')).toHaveCount(27)
  await expect(button(page, 'Duplicera')).toBeDisabled()
  await tap('Byt hål')
  await tap('Världstour')
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    await check(page)
  }
  await tap('Byt hål · Last Light')
  await expect(page.locator('.order-select strong').first()).toHaveText('Last Light')
  await tap('Flytta ner')
  for (const [width, height] of sizes.slice().reverse()) {
    await page.setViewportSize({ width, height })
    await check(page)
    if (width === 390) await page.screenshot({ path: info.outputPath('list-phone.jpg') })
  }
  await tap('Spara runda')
  await expect(page.locator('.list-card')).toHaveCount(2)
  await tap('Öppna i rundbyggaren Kvällsgolf')
  await expect(page.locator('.order-select strong').first()).toHaveText(holes[0].name)
  expect(issues).toEqual([])
})

test('Resume after reloading inside a new hole, replace it on a phone and share the new round', async ({
  page,
  browserName,
}, info) => {
  test.setTimeout(280000)
  await page.setViewportSize({ width: 390, height: 685 })
  const issues = await open(page, 'en')
  const tap = (name: string) => button(page, name).tap()
  await page.locator('.start-building button').tap()
  await set(page, 'List name', 'Moonlight')
  await tap('Draw a new hole')
  await set(page, 'Hole name', 'North pier')
  await expect(page.locator('.studio-save')).toContainText('Saved')
  await page.reload()
  await tap('Course Studio')
  await tap('Playlists')
  await tap('Continue building Moonlight')
  const names = page.locator('.order-select strong')
  await expect(names).toHaveText('North pier')
  await expect(button(page, 'Local Match')).toBeDisabled()
  await tap('Replace hole')
  await tap('World Tour')
  await tap('Replace hole · West Coast Welcome')
  await tap('Add holes')
  await tap('Add hole · Last Light')
  await tap('Add hole · The Bank Shot')
  await page.locator('.return-round').tap()
  const order = ['West Coast Welcome', 'Last Light', 'The Bank Shot']
  await expect(names).toHaveText(order)
  const rows = page.locator('.order-grip')
  // List changes and the IndexedDB completions must not compete with the
  // next tap by submitting the entire 3D world again.
  await page.evaluate(paintedFrames)
  await page.evaluate(() => {
    const gl = WebGL2RenderingContext.prototype
    const draw = gl.drawElements
    let calls = 0
    gl.drawElements = function (...args) {
      if (this.canvas instanceof HTMLCanvasElement && this.canvas.id === 'world') calls++
      draw.apply(this, args)
    }
    Reflect.set(window, 'backdropCalls', () => calls)
  })
  await page.evaluate(() => {
    const list: unknown[] = []
    Reflect.set(window, 'sequence', list)
    for (const type of [
      'pointerdown',
      'pointermove',
      'pointercancel',
      'pointerup',
      'lostpointercapture',
      'touchstart',
      'touchend',
      'touchcancel',
      'click',
      'mousedown',
      'mouseup',
      'dblclick',
      'scroll',
      'contextmenu',
    ]) {
      window.addEventListener(
        type,
        (ev) => {
          const el = ev.target instanceof Element ? ev.target : null
          const button = el?.closest('button')
          list.push([
            +ev.timeStamp.toFixed(1),
            +performance.now().toFixed(1),
            type,
            ev instanceof MouseEvent ? ev.clientX : '-',
            ev instanceof MouseEvent ? ev.clientY : '-',
            el?.tagName,
            button?.title,
            button?.disabled,
            ev.defaultPrevented,
            ev instanceof PointerEvent ? ev.pointerId : null,
          ])
        },
        true,
      )
    }
  })
  if (browserName === 'chromium') {
    const cdp = await page.context().newCDPSession(page)
    const p0 = await rows.first().boundingBox()
    const p1 = await rows.nth(1).boundingBox()
    if (!p0 || !p1) throw Error('Missing handles')
    const start = { x: p0.x + 20, y: p0.y + 20 }
    const target = { x: p1.x + 20, y: p1.y + 20 }
    for (const cancel of [true, false]) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [target] })
      await expect(page.locator('.order-rows .drop')).toContainText(order[1])
      await cdp.send('Input.dispatchTouchEvent', {
        type: cancel ? 'touchCancel' : 'touchEnd',
        touchPoints: [],
      })
      await expect(page.locator('.order-rows .drop')).toHaveCount(0)
      if (cancel) await expect(names).toHaveText(order)
    }
    await cdp.detach()
  } else {
    await rows.first().tap()
    await tap('Move down')
  }
  await expect(names).toHaveText([order[1], order[0], order[2]])
  await tap('Undo')
  try {
    await expect(names).toHaveText(order, { timeout: 3000 })
  } finally {
    console.log(
      'INPUT',
      JSON.stringify(
        await page.evaluate(() => ({
          names: [...document.querySelectorAll('.order-select strong')].map((e) => e.textContent),
          events: Reflect.get(window, 'sequence'),
          draws: Reflect.get(window, 'backdropCalls')(),
        })),
      ),
    )
  }
  await expect(button(page, 'Redo')).toBeEnabled()
  await page.evaluate(paintedFrames)
  expect(await page.evaluate(() => Reflect.get(window, 'backdropCalls')())).toBe(0)
  await tap('3. The Bank Shot')
  await tap('Delete')
  await expect(names).toHaveText(order.slice(0, 2))
  await expect(button(page, 'Local Match')).toBeEnabled()
  await page.screenshot({ path: info.outputPath('mobile-round.jpg') })
  await tap('Share a link')
  const link = page.getByRole('textbox', { name: 'Course link' })
  await expect(link).toHaveValue(/#course=1/)
  const data = await openLink(new URL(await link.inputValue()).hash)
  expect(data.name).toBe('Moonlight')
  expect(data.holes).toEqual([original('tylosand'), original('krabi')])
  await page.keyboard.press('Escape')
  await expect(page.locator('.round-workshop')).toBeVisible()
  expect(issues).toEqual([])
})

test('The two starter rounds open as independent projects or named local matches without importing automatically', async ({
  page,
}, info) => {
  test.setTimeout(330000)
  const files: string[] = []
  page.on('request', (req) => {
    if (req.url().includes('/examples/') && req.url().endsWith('.ngputt.json'))
      files.push(req.url().split('/').pop()!)
  })
  const issues = await open(page, 'sv')
  const tap = (name: string) => button(page, name).tap()
  await expect(page.locator('.round-sample')).toHaveCount(2)
  await expect(page.locator('.list-card')).toHaveCount(0)
  for (const [width, height] of [
    [320, 460],
    [568, 320],
    [390, 685],
    [1180, 820],
  ]) {
    await page.setViewportSize({ width, height })
    await check(page)
    if (width === 1180 || width === 390)
      await page.screenshot({ path: info.outputPath('rounds-' + width + '.jpg') })
  }
  expect(files).toEqual([])
  await tap('Bygg om Mini Golf World Tour')
  await expect(page.locator('.order-rows li')).toHaveCount(9)
  await expect(page.locator('.round-name strong')).toHaveText('9 hål · Par 27')
  await tap('Tillbaka')
  await expect(page.locator('.list-card')).toHaveCount(0)
  await tap('Spela Kust till kust')
  const coa = ['West Coast Welcome', 'Last Light', 'Norrskensbukten', 'Stjärnfall i Krabi']
  await expect(page.locator('.preview-entry')).toHaveText(coa.map((name, i) => i + 1 + '. ' + name))
  await expect(page.locator('.queue-name input')).toHaveValue('Kust till kust')
  expect(files).toEqual(['world-tour.ngputt.json', 'kust-till-kust.ngputt.json'])
  await page.goto('./play/?studio=kust-till-kust')
  await expect(page.locator('.order-select strong')).toHaveText(coa)
  await tap('Flytta ner')
  await tap('Spara runda')
  await expect(page.locator('.list-card')).toHaveCount(1)
  await tap('Bygg om Kust till kust')
  await expect(page.locator('.order-select strong')).toHaveText(coa)
  await tap('Tillbaka')
  await tap('Öppna i rundbyggaren Kust till kust')
  await expect(page.locator('.order-select strong')).toHaveText([coa[1], coa[0], ...coa.slice(2)])
  await page.goto('./play/?match=kust-till-kust')
  await expect(page.locator('.preview-entry')).toHaveText(coa.map((name, i) => i + 1 + '. ' + name))
  await expect(page.locator('.queue-name input')).toHaveValue('Kust till kust')
  expect(issues).toEqual([])
})
