import { test, expect, type Page } from '@playwright/test'
import { consentKey, settingsKey, languageKey } from '../../src/storage/consent'
import { button, strokes } from './flows'

test.use({ storageState: { cookies: [], origins: [] } })
const decision = async (p: Page) =>
  p.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), consentKey)
const preferences = async (p: Page) => p.evaluate((key) => localStorage.getItem(key), settingsKey)
function database(p: Page) {
  return p.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open('nextgen-putt')
        req.onerror = () => reject(req.error)
        req.onsuccess = () => {
          const db = req.result
          const tx = db.transaction(['holes', 'replays', 'matches'])
          const clips = tx.objectStore('replays').getAll()
          const rounds = tx.objectStore('matches').getAllKeys()
          const holes = tx.objectStore('holes').count()
          tx.oncomplete = () => {
            db.close()
            resolve({
              count: clips.result.length,
              stars: clips.result.filter((c) => c.favorite).length,
              quick: rounds.result.includes('quick'),
              last: rounds.result.includes('last'),
              holes: holes.result,
            })
          }
        }
      }),
  )
}
async function shot(p: Page, n: number) {
  await expect(p.locator('[data-ball-pull]')).toBeVisible({ timeout: 90000 })
  await p.keyboard.press('1')
  await p.keyboard.press('Enter')
  await expect(strokes(p)).toHaveText(String(n))
  await expect(p.locator('[data-ball-pull]')).toBeVisible({ timeout: 90000 })
}

test('Fresh visit offers equal actions, starts disabled and never overlaps the launch controls', async ({
  page,
}, info) => {
  test.setTimeout(280000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('./')
  const manage = page.locator('.privacy-entry.at-welcome')
  const dialog = page.locator('.storage-dialog')
  for (const [w, h] of [
    [1370, 775],
    [960, 660],
    [768, 1024],
    [390, 844],
    [320, 568],
    [568, 320],
  ]) {
    await page.setViewportSize({ width: w, height: h })
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect(manage).toBeInViewport()
    const blocked = await page
      .locator('.launch a,.mast button,.mast a,.tour-bar a,.tour-bar button,.privacy-prompt button')
      .evaluateAll((nodes) =>
        nodes
          .filter((n) => {
            const r = n.getBoundingClientRect()
            if (!r.width || r.y >= innerHeight || r.bottom <= 0) return false
            // A card below the hero may be partly visible. Hit-test the
            // visible section, never the portion beyond the viewport.
            const y = (Math.max(0, r.top) + Math.min(innerHeight, r.bottom)) / 2
            return !n.contains(document.elementFromPoint(r.x + r.width / 2, y))
          })
          .map((n) => n.className + ' ' + (n.textContent || n.getAttribute('aria-label'))),
      )
    expect.soft(blocked, w + 'px').toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(w)
    const panel = page.locator('.privacy-prompt:visible')
    await expect(panel).toHaveCount(1)
    const buttons = await panel.locator('.privacy-actions button').evaluateAll((nodes) =>
      nodes.map((el) => {
        const { backgroundColor, color, height, width } = getComputedStyle(el)
        return [backgroundColor, color, height, Math.round(parseFloat(width))]
      }),
    )
    expect(buttons[0]).toEqual(buttons[1])
    await page.screenshot({ path: info.outputPath('welcome-' + w + '.jpg'), quality: 90 })
    await manage.click()
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('checkbox', { checked: true })).toHaveCount(0)
    await expect(dialog.getByRole('button', { name: 'Essential only' })).toBeInViewport()
    await page.screenshot({ path: info.outputPath('manage-' + w + '.jpg'), quality: 90 })
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(manage).toBeFocused()
  }
  expect(await page.evaluate(() => [document.cookie, ...Object.keys(localStorage)])).toEqual([''])
  await page.setViewportSize({ width: 1180, height: 710 })
  await page.locator('.launch .action').click()
  const quick = button(page, 'Quick Play')
  await expect(quick).toBeVisible({ timeout: 90000 })
  expect(await page.evaluate(() => document.cookie)).toBe('')
  for (const [width, height] of [
    [1180, 710],
    [390, 844],
    [320, 568],
    [568, 320],
  ]) {
    await page.setViewportSize({ width, height })
    await page.screenshot({ path: info.outputPath('menu-' + width + '.jpg'), quality: 90 })
    const blocked = await page.locator('.home button,.home a').evaluateAll((nodes) =>
      nodes
        .filter((n) => {
          const r = n.getBoundingClientRect()
          if (!r.width) return false
          return (
            r.width < 43.95 ||
            r.height < 43.95 ||
            !n.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          )
        })
        .map((n) => n.className + ' ' + (n.textContent || n.getAttribute('aria-label'))),
    )
    expect.soft(blocked, String(width)).toEqual([])
  }
  expect(await decision(page)).toBeNull()
  await page.keyboard.press('Enter')
  await expect(strokes(page)).toHaveText('0')
  await expect(page.locator('.privacy-entry,.privacy-prompt')).toHaveCount(0)
  expect(await decision(page)).toBeNull()
})
test('Decline keeps the active round and explicit language. Automatic replays and settings are ephemeral', async ({
  page,
}) => {
  test.setTimeout(310000)
  await page.setViewportSize({ width: 1150, height: 750 })
  await page.goto('./')
  await page.locator('.privacy-prompt:visible .privacy-actions button').first().click()
  expect(await decision(page)).toEqual({ preferences: false, history: false })
  await button(page, 'EN · Switch language to Swedish').click()
  expect(await page.evaluate((k) => localStorage.getItem(k), languageKey)).toBe('sv')
  await page.goto('./play/')
  await expect(button(page, 'Snabbspel')).toBeVisible({ timeout: 90000 })
  await page.locator('.utilities .language').click()
  await button(page, 'Settings').click()
  await button(page, 'Low').click()
  await button(page, 'Close').click()
  await button(page, 'Quick Play').click()
  await shot(page, 1)
  await button(page, 'Pause').click()
  await button(page, 'Main menu').click()
  await button(page, 'Replays').click()
  await expect(page.locator('article.clip')).toHaveCount(1)
  await expect.poll(() => database(page)).toMatchObject({ quick: true, last: false, count: 0 })
  expect(await preferences(page)).toBeNull()
  await page.reload()
  await button(page, 'Continue round').click({ timeout: 90000 })
  await expect(strokes(page)).toHaveText('1')
  expect(await page.evaluate(() => document.cookie)).toBe('')
})
test('Allow, save a favourite, withdraw and preserve the player’s work across tabs', async ({
  page,
  context,
}) => {
  test.setTimeout(410000)
  await page.setViewportSize({ width: 1100, height: 720 })
  await page.goto('./play/')
  await button(page, 'Allow all').click({ timeout: 90000 })
  await button(page, 'Settings').click()
  await button(page, 'Low').click()
  await button(page, 'Close').click()
  await button(page, 'Quick Play').click()
  await shot(page, 1)
  await shot(page, 2)
  await button(page, 'Pause').click()
  await button(page, 'Main menu').click()
  await button(page, 'Replays').click()
  await expect(page.locator('article.clip')).toHaveCount(2)
  await button(page, 'Favourite').first().click()
  await button(page, 'Close').click()
  await expect.poll(() => database(page)).toMatchObject({ count: 2, stars: 1, last: true, quick: true })
  expect(await preferences(page)).toContain('low')
  const other = await context.newPage()
  await other.goto('./')
  await other.locator('.privacy-entry.at-welcome').click()
  const dialog = other.locator('.storage-dialog')
  await expect(dialog.getByRole('checkbox', { checked: true })).toHaveCount(2)
  await dialog.getByRole('checkbox', { name: 'Play history' }).uncheck()
  await dialog.getByRole('button', { name: 'Save choices' }).click()
  await expect
    .poll(() => database(other))
    .toMatchObject({ count: 1, stars: 1, last: false, quick: true })
  expect(await decision(page)).toEqual({ preferences: true, history: false })
  expect(await preferences(page)).toContain('low')
  await other.close()
  await button(page, 'Settings').click()
  await button(page, 'Cookie settings').click()
  const modal = page.locator('.storage-dialog')
  await expect(modal.getByRole('checkbox', { name: 'Play history' })).not.toBeChecked()
  await modal.getByRole('button', { name: 'Essential only' }).click()
  await expect.poll(() => preferences(page)).toBeNull()
  await page.reload()
  await button(page, 'Replays').click({ timeout: 90000 })
  await button(page, 'Favourites').click()
  await expect(page.locator('article.clip')).toHaveCount(1)
  await button(page, 'Close').click()
  await button(page, 'Continue round').click()
  await expect(strokes(page)).toHaveText('2', { timeout: 90000 })
  await shot(page, 3)
  await expect
    .poll(() => database(page))
    .toMatchObject({ count: 1, stars: 1, last: false, quick: true })
})

test('Swedish visitor can withdraw old settings without losing pinned tools or an explicit language', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('./')
  await page.evaluate(() => {
    localStorage.setItem('ngputt.tools.v1', JSON.stringify({ pins: ['palm'], recent: ['wall'] }))
    localStorage.setItem('ngputt.language.v1', 'sv')
    localStorage.setItem('ngputt.preferences.v1', JSON.stringify({ language: 'en', quality: 'low' }))
    localStorage.setItem('unrelated', 'leave alone')
  })
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'sv')
  await page.screenshot({ path: info.outputPath('sv-320.jpg'), quality: 90 })
  const manage = page.locator('.privacy-entry.at-welcome')
  await manage.click()
  const modal = page.locator('.storage-dialog')
  await modal.getByRole('checkbox', { name: 'Mina inställningar' }).check()
  await modal.getByRole('button', { name: 'Spara mina val' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'sv')
  await manage.click()
  await page.screenshot({ path: info.outputPath('sv-options.jpg'), quality: 90 })
  await modal.getByRole('button', { name: 'Bara nödvändiga' }).click()
  await expect.poll(() => preferences(page)).toBeNull()
  expect(
    await page.evaluate(() => [
      localStorage.getItem('ngputt.tools.v1'),
      localStorage.getItem('unrelated'),
      localStorage.getItem('ngputt.language.v1'),
    ]),
  ).toEqual(['{"pins":["palm"]}', 'leave alone', 'sv'])
})
test('With storage blocked the choice still works for the open page and warns before leaving', async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('Unavailable', 'SecurityError')
      },
    }),
  )
  await page.goto('./')
  const manage = page.locator('.privacy-entry.at-welcome')
  await manage.click()
  const modal = page.locator('.storage-dialog')
  await modal.getByRole('button', { name: 'Allow all' }).click()
  await expect(page.locator('.privacy-error')).toContainText('this tab')
  await manage.click()
  await expect(modal.getByRole('checkbox', { checked: true })).toHaveCount(2)
  await modal.getByRole('button', { name: 'Essential only' }).click()
  await manage.click()
  await expect(modal.getByRole('checkbox', { checked: true })).toHaveCount(0)
})
