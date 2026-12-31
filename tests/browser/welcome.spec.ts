import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse } from '../../src/course/format'
import { tourPlaces } from '../../src/course/model'
import { original } from '../helpers'
import { cities, titles } from '../../src/course/catalog'
import { button } from './flows'

test('Welcome is a lightweight bilingual guide. The lab, gallery, files and direct game link work independently', async ({
  page,
  baseURL,
}) => {
  const requests: string[] = [],
    problems: string[] = []
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) requests.push(req.url())
  })
  page.on('response', (resp) => {
    if (resp.status() >= 400) problems.push(resp.url())
  })
  page.on('pageerror', (err) => problems.push(err.message))
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'NEXTGEN PUTT', exact: true })).toBeVisible()
  await expect(page.locator('footer a[rel="license"]')).toHaveText('GPLv3')
  await expect(page.locator('footer a[rel="license"]')).toHaveAttribute(
    'href',
    /\/NEXTGEN-PUTT\/blob\/(main|[a-f0-9]{40})\/LICENSE$/,
  )
  const online = page.locator('#multiplayer')
  await expect(online.getByRole('link', { name: 'Play online' })).toHaveAttribute(
    'href',
    /play\/\?online$/,
  )
  await expect(online).toContainText('QR code')
  await expect(online).toContainText('1, 9 or 18 holes')
  await expect(online).toContainText('practise while you queue')
  await expect(page.locator('.tour-photo')).toContainText('Krabi, Thailand')
  await expect(page.locator('.tour-photo')).toHaveAccessibleName(
    /Krabi, Thailand.*09.*Last Light.*Par 4/,
  )
  await expect(page.locator('canvas')).toHaveCount(0)
  for (let i = 0; i < 9; i++) {
    await button(page, 'Next hole').click()
    await expect(page.locator('.tour-photo')).toContainText(cities[i])
    await expect(page.locator('.tour-photo')).toContainText(titles[i])
    const remix = page.getByRole('link', { name: 'Remix · ' + titles[i], exact: true })
    await expect(remix).toHaveAttribute('href', new RegExp('play/\\?studio=' + tourPlaces[i] + '$'))
    await page.locator('.poster img').evaluate(async (img) => await (img as HTMLImageElement).decode())
  }
  await button(page, 'Previous hole').click()
  await expect(page.locator('.tour-photo')).toContainText('Singapore')
  await button(page, 'EN · Switch language to Swedish').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'sv')
  await expect(online.getByRole('link', { name: 'Spela online' })).toHaveAttribute(
    'href',
    /play\/\?online$/,
  )
  await expect(online).toContainText('rumskod')
  await expect(online).toContainText('1, 9 eller 18 hål')
  await expect(online).toContainText('träna medan du köar')
  await expect(page.locator('.tour-remix')).toHaveAccessibleName('Bygg om · Skyline Drop')
  await page.locator('.launch .text-link').click()
  await expect(page).toHaveURL(/#play$/)
  // Finish the anchor navigation before using the practice green.
  await expect
    .poll(() => page.locator('#play').evaluate((el) => Math.abs(el.getBoundingClientRect().top)))
    .toBeLessThan(1.5)
  const strike = button(page, 'Slå')
  await strike.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await expect(strike).toBeInViewport({ ratio: 1 })
  await strike.click()
  await expect(page.locator('.lab')).toHaveAttribute('data-result', 'ace')
  await page.getByLabel('Kraft', { exact: true }).press('Home')
  await button(page, 'Slå').click()
  await expect(page.locator('.lab')).toHaveAttribute('data-result', 'tooSoft')
  expect(await page.evaluate(() => Object.keys(localStorage).sort())).toEqual([
    'ngputt.language.v1',
    'ngputt.preferences.v1',
    'ngputt.privacy.v1',
  ])
  await button(page, 'Soltemplet').click()
  const file = page.waitForEvent('download')
  await page.locator('.template-tools a[download]').click()
  const fromPage = readCourse(await readFile(await (await file).path(), 'utf8'))
  expect(fromPage.holes[0].parts.some((p) => p.kind === 'pyramidGate')).toBeTruthy()
  await page.getByText('Ett spelbart hinder', { exact: true }).click()
  await expect(page.locator('a[href$="/src/course/obstacles.ts"]')).toBeVisible()
  expect(
    requests.filter((url) => url.includes('/holes/') || /\/(three|play|worker)-.+\.js/.test(url)),
  ).toEqual([])
  expect(requests.every((url) => url.startsWith(baseURL!))).toBe(true)
  await page.locator('.launch .action').click()
  await expect(button(page, 'Snabbspel')).toBeVisible()
  await expect(page).toHaveURL(new URL('play/', baseURL).href)
  await page.reload()
  await expect(button(page, 'Snabbspel')).toBeVisible()
  await Promise.all([
    page.waitForURL(new URL('./', baseURL).href, { waitUntil: 'domcontentloaded', timeout: 85000 }),
    page.getByRole('link', { name: 'Välkomstsida och guide' }).click(),
  ])
  await expect(page.locator('.launch .action')).toHaveText('Starta spelet')
  expect(problems).toEqual([])
})

test('All first-view buttons fit at phone, tablet and desktop sizes and the mobile menu can reach Studio', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  const photos: string[] = []
  page.on('request', (req) => {
    const file = new URL(req.url()).pathname.split('/').pop()!
    if (req.resourceType() === 'image' && /^krabi.*\.webp$/.test(file)) photos.push(file)
  })
  await page.goto('./')
  const cover = page.locator('.poster img')
  await cover.evaluate((img) => (img as HTMLImageElement).decode())
  expect(photos).toEqual([expect.stringMatching(/^krabi-small/)])
  const activeCovers = () =>
    page.locator('link[rel=preload][as=image]').evaluateAll((links) => {
      return links
        .filter((link) => matchMedia((link as HTMLLinkElement).media).matches)
        .map((link) => (link as HTMLLinkElement).href)
    })
  expect(await activeCovers()).toEqual([await cover.evaluate((img) => (img as HTMLImageElement).src)])
  const controls = page.locator('.tour-remix, .gallery-controls button')
  const positions = () =>
    controls.evaluateAll((nodes) =>
      nodes.map((el) => {
        const rect = el.getBoundingClientRect()
        return [rect.x + scrollX, rect.y + scrollY]
      }),
    )
  const initial = await positions()
  expect(initial).toHaveLength(3)
  // Chromium can retain :active after a touch has dispatched its click.
  // Check during a held press as well as after each tap, on all three targets.
  for (const control of await controls.all()) {
    await control.hover()
    await page.mouse.down()
    try {
      expect(await control.evaluate((el) => el.matches(':active'))).toBe(true)
      expect(await positions(), 'stationary controls while pressed').toEqual(initial)
    } finally {
      await page.mouse.move(2, 2)
      await page.mouse.up()
    }
  }
  for (const id of tourPlaces) {
    await button(page, 'Next hole').tap()
    await expect(page.locator('.tour-remix')).toHaveAttribute('href', new RegExp('studio=' + id + '$'))
    expect(await positions(), 'stationary controls on ' + id).toEqual(initial)
  }
  for (const [width, height] of [
    [1920, 670],
    [1440, 840],
    [1024, 768],
    [1024, 601],
    [768, 1024],
    [390, 844],
    [844, 390],
    [844, 328],
    [568, 320],
    [414, 659],
    [375, 667],
    [320, 520],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height })
    const portrait = width <= 720 && height >= width
    await expect(cover).toHaveAttribute('src', portrait ? /\/krabi-small/ : /\/krabi(?!-small)/)
    expect(await activeCovers()).toEqual([await cover.evaluate((img) => (img as HTMLImageElement).src)])
    const cta = page.locator('.launch .action')
    await expect(cta).toBeVisible()
    const box = (await cta.boundingBox())!
    expect(box.y + box.height, 'launch at ' + width).toBeLessThanOrEqual(height)
    await page.evaluate(() => window.scrollTo(0, 0))
    // The three-line caption can extend beyond the circular buttons.
    for (const item of await page.locator('.tour-bar a,.tour-bar button').all()) {
      const area = (await item.boundingBox())!
      expect(area.y + area.height, 'gallery control at ' + width + '×' + height).toBeLessThanOrEqual(
        height,
      )
    }
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    const tiny = await page
      .locator('a:visible,button:visible,input:visible,summary:visible')
      .evaluateAll((nodes) =>
        nodes
          .filter((el) => {
            const box = el.getBoundingClientRect()
            return box.width < 43.95 || box.height < 43.95
          })
          .map((el) => el.outerHTML.slice(0, 120)),
      )
    expect(tiny, width + 'px targets').toEqual([])
  }
  await button(page, 'Menu').tap()
  await expect(page.locator('#mast-nav a').first()).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(button(page, 'Menu')).toBeFocused()
  await expect(page.locator('#mast-nav')).toBeHidden()
  await button(page, 'Menu').tap()
  await page.locator('#mast-nav').getByText('Course Studio', { exact: true }).tap()
  await expect(page).toHaveURL(/#studio$/)
  await expect(page.getByRole('heading', { name: 'Build your first hole' })).toBeInViewport()
  await page.locator('.studio-preview').scrollIntoViewIfNeeded()
  await expect(page.locator('.studio-preview')).toBeInViewport()
  await page.getByRole('link', { name: 'Open Course Studio' }).tap()
  await expect(page.locator('.tile').filter({ hasText: 'Crystal Lagoon' })).toBeVisible()
})

test('The welcome page takes each match and replay shortcut to a usable screen', async ({ page }) => {
  await page.goto('./')
  const first = page.locator('.modes a')
  for (const i of [0, 1, 2]) {
    await first.nth(i).click()
    if (i < 2) await expect(button(page, i === 0 ? 'Start tour' : 'Start match')).toBeVisible()
    else await expect(page.getByText('Your first shot will appear here.')).toBeVisible()
    await page.goto('./')
  }
})

test('Remix opens a copy of the selected tour hole on a phone and only loads that course', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(240000)
  const files: string[] = [],
    problems: string[] = []
  page.on('pageerror', (err) => problems.push(err.message))
  page.on('response', (r) => {
    if (r.status() >= 400) problems.push(r.url())
    if (r.url().endsWith('.ngputt.json')) files.push(r.url())
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')
  await button(page, 'Next hole').tap()
  await page.getByRole('link', { name: 'Remix · West Coast Welcome' }).tap()
  const source = original('tylosand')
  const copy = source.name + ' · Copy'
  await expect(page.locator('.studio-name input')).toHaveValue(copy)
  await expect(page).toHaveURL(new URL('play/', baseURL).href)
  await page.setViewportSize({ width: 1180, height: 820 })
  await expect(page.locator('.studio-save')).toContainText('Saved')
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Export').tap()])
  const hole = readCourse(await readFile(await file.path(), 'utf8')).holes[0]
  expect(hole).toMatchObject({
    name: copy,
    revision: 1,
    parts: source.parts,
    conditions: source.conditions,
    par: source.par,
  })
  expect(hole.id).not.toBe(source.id)
  expect(files).toEqual([new URL('holes/tylosand.ngputt.json', baseURL).href])
  await page.reload()
  await button(page, 'Course Studio').tap()
  await expect(page.locator('.tile')).toHaveCount(1)
  await expect(page.locator('.tile')).toContainText(copy)
  expect(problems).toEqual([])
})

test('The featured hole can open a match. A workshop picture opens exactly one editable copy even across reloads', async ({
  page,
  baseURL,
}) => {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.goto('./')
  await button(page, 'Next hole').click()
  await page.locator('.tour-photo').click()
  await expect(page.locator('.select-course select')).toHaveValue('0')
  await expect(page.locator('.select-course option:checked')).toContainText('West Coast Welcome')
  await expect(page).toHaveURL(new URL('play/', baseURL).href)
  await page.goto('./')
  await button(page, 'The Sea Keep').click()
  await page.getByRole('link', { name: 'Edit The Sea Keep' }).click()
  await expect(page.locator('.studio-name input')).toHaveValue('The Sea Keep')
  await expect(page.locator('.studio-save')).toContainText('Saved')
  await expect(page).toHaveURL(new URL('play/', baseURL).href)
  await page.reload()
  await button(page, 'Course Studio').click()
  await expect(page.locator('.tile')).toHaveCount(1)
  await expect(page.locator('.tile')).toContainText('The Sea Keep')
  expect(errors).toEqual([])
})

import { catalogue } from '../../src/editor/palette'

test('Open the parts guide, compare a pyramid with its playable gate, then place a palm on the chosen example', async ({
  page,
  baseURL,
}) => {
  const assets: string[] = [],
    trouble: string[] = []
  page.on('pageerror', (e) => trouble.push(e.message))
  page.on('request', (req) => assets.push(req.url()))
  await page.addInitScript(() =>
    localStorage.setItem(
      'ngputt.preferences.v1',
      JSON.stringify({ language: 'en', quality: 'low', reduced: true }),
    ),
  )
  await page.goto('./')
  const browse = button(page, 'Explore ' + catalogue.length + ' pieces')
  await button(page, 'Temple of the Sun').click()
  await browse.click()
  const kit = page.getByRole('dialog', { name: /Parts library/ })
  const grid = kit.locator('.kit-grid button')
  await expect(grid).toHaveCount(catalogue.length)
  await expect(kit.locator('aside h3')).toHaveText('Pyramid passage')
  await kit.locator('input').fill('pyramid')
  await expect(grid).toHaveCount(2)
  await button(page, 'Pyramid').click()
  await expect(kit.locator('.kit-kind')).toContainText('collision')
  await button(page, 'Pyramid passage').click()
  await expect(kit.locator('.kit-kind')).toHaveText('Physical obstacle')
  await kit.locator('input').fill('xnosuchpart')
  await expect(grid).toHaveCount(0)
  await expect(kit.locator('.action')).toHaveCount(0)
  await kit.locator('select').selectOption('nature')
  await expect(button(page, 'Palm')).toBeVisible()
  await button(page, 'Close').click()
  await expect(kit).toHaveCount(0)
  await expect(browse).toBeFocused()
  await browse.click()
  await expect(kit).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(kit).toHaveCount(0)
  await expect(browse).toBeFocused()
  await browse.click()
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [390, 844],
    [844, 390],
    [768, 1024],
    [1040, 712],
    [1280, 800],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(kit).toBeVisible()
    const result = await kit.evaluate((el) => {
      const shelf = el.querySelector('.kit-shelf')!
      const small = [...el.querySelectorAll('input,button,select,a')].filter((o) => {
        const box = o.getBoundingClientRect()
        return box.width < 43.95 || box.height < 43.95
      })
      return [el.scrollWidth - el.clientWidth, shelf.scrollWidth - shelf.clientWidth, small.length]
    })
    expect(result, 'controls at ' + width).toEqual([0, 0, 0])
  }
  await button(page, 'Palm').click()
  const text = await kit.locator('aside p').innerText()
  expect(text).toContain('Brush')
  await expect(kit.locator('.kit-source')).toHaveAttribute('href', /src\/course\/objects\.ts$/)
  expect(
    assets.filter((url) => url.includes('/holes/') || /\/(three|play|worker)-.+\.js/.test(url)),
  ).toEqual([])
  await kit.locator('.action').click()
  await expect(page.locator('.studio-name input')).toHaveValue('Temple of the Sun')
  await expect(page).toHaveURL(new URL('play/', baseURL).href)
  await expect(page.locator('.stamp-tray b')).toHaveText('Palm')
  await page.locator('.edit-surface').click({ position: { x: 486, y: 290 } })
  await expect(page.locator('.piece-title')).toContainText('Palm')
  await page.locator('.piece-title').click()
  await expect(page.locator('.piece-note p')).toHaveText(text)
  expect(trouble).toEqual([])
})

test('An exported bonus hole can be downloaded, played in a match and opened as an independent Studio copy', async ({
  page,
  baseURL,
}, info) => {
  test.setTimeout(240000)
  const errors: string[] = []
  const requests: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  page.on('request', (r) => {
    if (r.url().includes('.ngputt.json')) requests.push(r.url())
  })
  await page.setViewportSize({ width: 820, height: 1180 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('./#bonus')
  const article = page.locator('#bonus article').filter({ hasText: 'Faraos vik' })
  await expect(article).toBeVisible()
  await expect(article).toContainText('Par 4 · 22 pieces')
  await article.scrollIntoViewIfNeeded()
  await article.locator('img').evaluate((img) => (img as HTMLImageElement).decode())
  await article.screenshot({ path: info.outputPath('bonus.png') })
  expect(requests).toEqual([])
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    article.locator('a[download]').tap(),
  ])
  expect(file.suggestedFilename()).toBe('faraos-vik.ngputt.json')
  const raw = await readFile(await file.path(), 'utf8')
  expect(raw).toBe(await readFile('docs/examples/faraos-vik.ngputt.json', 'utf8'))
  const source = readCourse(raw).holes[0]
  const extra = article.getByRole('link', { name: 'Play · Faraos vik' })
  await expect(extra).toHaveAccessibleName(/Faraos vik.*Par .*22 pieces/)
  await extra.tap()
  await expect(page.locator('.select-course option:checked')).toHaveText(source.name, {
    timeout: 90000,
  })
  await expect(button(page, 'Start match')).toBeEnabled()
  await expect(page).toHaveURL(new URL('play/', baseURL).href)
  await button(page, 'Start match').tap()
  await expect(page.locator('[data-ball-pull]')).toBeVisible()
  await expect(page.locator('.hud')).toContainText(source.name)
  await page.goto('./#bonus')
  await article.getByRole('link', { name: 'Edit · Faraos vik' }).tap()
  await expect(page.locator('.studio-name input')).toHaveValue(source.name)
  await expect(page.locator('.studio-save')).toContainText('Saved')
  await expect(page).toHaveURL(new URL('play/', baseURL).href)
  const [copy] = await Promise.all([page.waitForEvent('download'), button(page, 'Export').tap()])
  const exported = readCourse(await readFile(await copy.path(), 'utf8')).holes[0]
  expect(exported.id).not.toBe(source.id)
  expect(exported.parts).toEqual(source.parts)
  expect(exported.conditions).toEqual(source.conditions)
  await page.reload()
  await expect(button(page, 'Continue round')).toBeVisible()
  await button(page, 'Course Studio').tap()
  await expect(page.locator('.tile')).toHaveCount(1)
  await expect(page.locator('.tile')).toContainText(source.name)
  await page.goto('./play/?match=unknown-example')
  await expect(page.locator('.select-course option:checked')).toContainText('West Coast Welcome')
  expect(requests.every((url) => url.startsWith(baseURL!) && !url.includes('unknown-example'))).toBe(
    true,
  )
  expect(errors).toEqual([])
})
