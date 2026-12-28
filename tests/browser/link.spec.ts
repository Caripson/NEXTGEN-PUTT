import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse } from '../../src/course/format'
import { envelope } from '../../src/course/model'
import { courseLink, openLink } from '../../src/storage/link'
import { begin, button, strokes } from './flows'

async function localIds(page: Page) {
  return page.evaluate(
    () =>
      new Promise<IDBValidKey[]>((resolve, reject) => {
        const req = indexedDB.open('nextgen-putt')
        req.onerror = () => reject(req.error)
        req.onsuccess = () => {
          const db = req.result
          const keys = db.transaction('holes', 'readonly').objectStore('holes').getAllKeys()
          keys.onsuccess = () => {
            resolve(keys.result)
            db.close()
          }
          keys.onerror = () => reject(keys.error)
        }
      }),
  )
}

test('Share with a second profile. Preview is ephemeral, copies are independent, and the hole is playable', async ({
  page,
  browser,
}, info) => {
  test.setTimeout(360000)
  const issues = await begin(page)
  const tap = (name: string) => button(page, name).tap()
  await tap('Course Studio')
  await page.locator('.tile').filter({ hasText: 'First putt' }).tap()
  await tap('Checks')
  await tap('Share a link')
  const dialog = page.getByRole('dialog', { name: 'Share a link' })
  const input = dialog.getByRole('textbox', { name: 'Course link' })
  await expect(input).toHaveValue(/^https?:\/\/.+\/play\/#course=1/)
  const address = await input.inputValue()
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (value: string) => {
          document.body.dataset.clip = value
        },
      },
    })
  })
  await tap('Copy link')
  await expect(dialog.getByRole('status')).toHaveText('Link copied')
  expect(await page.evaluate(() => document.body.dataset.clip)).toEqual(address)
  const [download] = await Promise.all([page.waitForEvent('download'), tap('Download course file')])
  const file = readCourse(await readFile(await download.path(), 'utf8'))
  expect(await openLink(new URL(address).hash)).toEqual(file)
  await page.screenshot({ path: info.outputPath('share.jpg') })
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(page.locator('.edit-surface')).toBeVisible()
  await expect.poll(() => localIds(page)).toEqual([file.holes[0].id])
  await page.goto('about:blank')
  const guest = await browser.newContext({
    locale: 'en-GB',
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  })
  try {
    const other = await guest.newPage()
    await other.addInitScript(() => {
      if (location.protocol === 'about:') return
      localStorage.setItem(
        'ngputt.preferences.v1',
        JSON.stringify({ quality: 'low', language: 'en', autoReplay: false }),
      )
    })
    other.on('pageerror', (err) => {
      issues.push(err.message)
      console.error(err.message, err.stack)
    })
    other.on('console', (m) => {
      if (m.type() === 'error') issues.push(m.text())
    })
    other.on('request', (req) => {
      const external = new URL(req.url())
      if (
        external.origin !== new URL(address).origin &&
        !['data:', 'about:', 'blob:'].includes(external.protocol)
      )
        issues.push(external.origin)
      if (req.url().includes('course=1') && req.method() !== 'GET') issues.push('upload')
    })
    const open = async () => {
      await other.goto('about:blank')
      await other.goto(address)
      await expect(other.locator('.invite-card h1')).toHaveText(file.name)
      expect(new URL(other.url()).hash).toBe('')
    }
    await open()
    expect(await localIds(other)).toEqual([])
    const save = button(other, 'Save a copy')
    for (const [width, height] of [
      [320, 460],
      [320, 568],
      [568, 320],
      [390, 685],
      [390, 844],
      [844, 390],
      [1180, 820],
    ]) {
      await other.setViewportSize({ width, height })
      await visibleChoices(other, 4)
      await other.screenshot({ path: info.outputPath(`invite-${width}x${height}.jpg`) })
    }
    await save.tap()
    await expect(other.locator('.tile-open')).toHaveCount(1)
    const first = await localIds(other)
    expect(first).toHaveLength(1)
    expect(first[0]).not.toBe(file.holes[0].id)
    await open()
    const journal = () => other.evaluate(() => localStorage.getItem('ngputt.match.v1.quick'))
    expect(await journal()).toBe(null)
    await button(other, 'Play this hole').tap()
    await expect(strokes(other)).toHaveText('0')
    // Pause before reading so pagehide has already committed the last
    // live tick. The invitation must keep the entire frozen journal intact.
    await button(other, 'Pause').tap()
    await expect(button(other, 'Main menu')).toBeVisible()
    const saved = await journal()
    expect(saved).toBeTruthy()
    await open()
    const warning = other.locator('.invite-card .share-note')
    await expect(warning).toBeVisible()
    expect(await warning.evaluate((el) => el.nextElementSibling?.textContent)).toBe('Play this hole')
    expect(await journal()).toBe(saved)
    await button(other, 'Remix').tap()
    await expect(other.locator('.edit-surface')).toBeVisible()
    await expect.poll(async () => (await localIds(other)).length).toBe(2)
    expect(await localIds(other)).toContain(first[0])
    expect(await journal()).toBe(saved)
    expect(issues).toEqual([])
  } finally {
    await guest.close()
  }
})

test('A damaged link is recoverable. An ordered playlist previews and starts a multi-hole local match', async ({
  page,
}, info) => {
  test.setTimeout(320000)
  const issues = await begin(page)
  const base = page.url()
  const tap = (name: string) => button(page, name).tap()
  await page.goto(base + '#course=1g.broken')
  await expect(page.getByRole('alertdialog')).toBeVisible()
  await tap('Main menu')
  await expect(button(page, 'Quick Play')).toBeVisible()
  const holes = await Promise.all(
    ['vik', 'madeira'].map(
      async (id) => readCourse(await readFile('public/holes/' + id + '.ngputt.json', 'utf8')).holes[0],
    ),
  )
  const address = await courseLink(envelope(holes, 'North to south'), base)
  await page.goto(address)
  await expect(page.locator('.invite-nav')).toContainText(holes[0].name)
  await tap('Next')
  await expect(page.locator('.invite-nav')).toContainText(holes[1].name)
  await page.screenshot({ path: info.outputPath('route.jpg') })
  for (const [width, height] of [
    [320, 460],
    [412, 741],
    [428, 768],
    [568, 320],
  ]) {
    await page.setViewportSize({ width, height })
    await visibleChoices(page, 6)
  }
  await page.screenshot({ path: info.outputPath('small-round.jpg') })
  await page.setViewportSize({ width: 840, height: 550 })
  await tap('Set up local match')
  await expect(page.locator('.setup-go')).toContainText('2 holes')
  expect(await localIds(page)).toEqual([])
  await tap('Start match')
  await expect(strokes(page)).toHaveText('0')
  const list = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('ngputt.match.v1.group')!).round.holes.map(
      (h: { name: string }) => h.name,
    ),
  )
  expect(list).toEqual(holes.map((h) => h.name))
  expect(issues).toEqual([])
})

// For an ordinary shared hole or short round, the last row of buttons
// must be reachable without scrolling. A long custom name can still scroll.
async function visibleChoices(page: Page, count: number) {
  const card = page.locator('.invite-card')
  await expect(card.getByRole('button')).toHaveCount(count)
  await expect
    .poll(() =>
      card.evaluate((el) => {
        const { top, left, right, bottom } = el.getBoundingClientRect()
        if (top < 0 || left < 0 || right > innerWidth || bottom > innerHeight) return 'outside'
        if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)
          return 'overflow'
        for (const b of el.querySelectorAll('button')) {
          const r = b.getBoundingClientRect()
          if (
            r.left < left ||
            r.right > right ||
            r.top < top ||
            r.bottom > bottom ||
            r.width < 44 ||
            r.height < 44 ||
            b.scrollWidth > b.clientWidth + 1
          )
            return b.textContent || b.ariaLabel || 'clipped'
        }
        return 'visible'
      }),
    )
    .toBe('visible')
}
