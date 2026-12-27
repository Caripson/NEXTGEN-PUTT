import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse } from '../../src/course/format'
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
  await expect(page.locator('.tour-photo')).toContainText('Krabi, Thailand')
  await expect(page.locator('canvas')).toHaveCount(0)
  for (let i = 0; i < 9; i++) {
    await button(page, 'Next hole').click()
    await expect(page.locator('.tour-photo')).toContainText(cities[i])
    await expect(page.locator('.tour-photo')).toContainText(titles[i])
    await page.locator('.poster img').evaluate(async (img) => await (img as HTMLImageElement).decode())
  }
  await button(page, 'Previous hole').click()
  await expect(page.locator('.tour-photo')).toContainText('Singapore')
  await button(page, 'Switch language to Swedish').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'sv')
  await page.locator('.launch .text-link').click()
  await expect(page).toHaveURL(/#play$/)
  // The tablet layout puts the lab below the instructions. Finish the
  // anchor navigation before scrolling the controls into the viewport.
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
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['ngputt.preferences.v1'])
  await button(page, 'Soltemplet').click()
  const file = page.waitForEvent('download')
  await page.locator('a[download]').click()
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
  await page.getByRole('link', { name: 'Välkomstsida och guide' }).click()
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
  for (const [width, height] of [
    [1440, 840],
    [1024, 768],
    [768, 1024],
    [390, 844],
    [844, 390],
    [568, 320],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height })
    const portrait = width <= 720 && height >= width
    await expect(cover).toHaveAttribute('src', portrait ? /\/krabi-small/ : /\/krabi(?!-small)/)
    const cta = page.locator('.launch .action')
    await expect(cta).toBeVisible()
    const box = (await cta.boundingBox())!
    expect(box.y + box.height, 'launch at ' + width).toBeLessThanOrEqual(height)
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
