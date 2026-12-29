import { returningProfile } from './test-profile'
/** Exercise the real Studio palette in a clean browser profile. The result
 * is a contact sheet of parts in an intentionally disconnected draft. */
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium, webkit, expect, type Locator } from '@playwright/test'
import { MAX_PARTS, readCourse } from '../src/course/format'
import { catalogue, nameOf, sections, toolOf } from '../src/editor/palette'
import { en } from '../src/lang/en'
import { sv } from '../src/lang/sv'
import { tips as enTips } from '../src/lang/parts-en'
import { tips as svTips } from '../src/lang/parts-sv'

const {
  GAME_URL = 'http://127.0.0.1:4187/',
  ENGINE = 'webkit',
  LANGUAGE = 'sv',
  OUTPUT = `.artifacts/catalogue-${ENGINE}-${LANGUAGE}`,
  CHROMIUM_BIN,
} = process.env
assert.ok(['sv', 'en'].includes(LANGUAGE) && ['webkit', 'chromium'].includes(ENGINE))
const base = new URL(GAME_URL)
assert.ok(base.pathname.endsWith('/') && ['localhost', '127.0.0.1'].includes(base.hostname))
const t = LANGUAGE === 'sv' ? sv : en
const tips = LANGUAGE === 'sv' ? svTips : enTips
const order = sections(t, 'all', '').flatMap((s) => s.tools)
assert.deepEqual([...order].sort(), [...catalogue].sort())
assert.equal(new Set(order).size, order.length)
assert.ok(order.length < MAX_PARTS, 'Reserve a slot for the first tee support')
await mkdir(OUTPUT, { recursive: true })
const browser =
  ENGINE === 'webkit'
    ? await webkit.launch()
    : await chromium.launch({
        executablePath: CHROMIUM_BIN,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
      })
try {
  const page = await browser.newPage({
    locale: LANGUAGE === 'sv' ? 'sv-SE' : 'en-GB',
    viewport: { width: 1250, height: 780 },
    hasTouch: true,
  })
  const errors: string[] = []
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const snap = (name: string) => page.screenshot({ path: join(OUTPUT, name + '.jpg'), quality: 90 })
  const download = async (control: Locator) => {
    const [file] = await Promise.all([page.waitForEvent('download'), control.tap()])
    const data = await readFile(await file.path())
    const { holes } = readCourse(data.toString('utf8'))
    assert.equal(holes.length, 1)
    return { hole: holes[0], data }
  }
  page.setDefaultTimeout(75000)
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('response', (response) => {
    if (response.status() >= 400 || new URL(response.url()).origin !== base.origin)
      errors.push(response.status() + ' ' + response.url())
  })
  await page.addInitScript(returningProfile)
  await page.addInitScript(
    (language) =>
      localStorage.setItem(
        'ngputt.preferences.v1',
        JSON.stringify({ quality: 'low', language, muted: true, tips: false, reduced: true }),
      ),
    LANGUAGE,
  )
  await page.goto(new URL('play/?studio', base).href)
  await page.locator('.tile').filter({ hasText: t.empty }).tap()
  const surface = page.locator('.edit-surface')
  await surface.waitFor()
  const cards = page.locator('.palette .part-btn')
  await expect(cards).toHaveCount(order.length, { timeout: 45000 })
  const bounds = await surface.boundingBox()
  assert.ok(bounds)
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 180)
  const columns = Math.max(2, Math.ceil(Math.sqrt(order.length)))
  const rows = Math.max(2, Math.ceil(order.length / columns))
  const entries = []
  for (const [index, tool] of order.entries()) {
    if (tool === 'decor') throw Error('Use a specific model for the part preview')
    const label = nameOf(t, tool)
    const card = cards.nth(index)
    console.log(`${index + 1}/${order.length} · ${tool} · ${label}`)
    await expect(card).toHaveAccessibleName(label, { timeout: 15000 })
    await card.tap()
    const cursor = page.locator('.part-stamp b')
    await expect(cursor).toHaveText(label, { timeout: 45000 })
    // Leave room for the tool tray above the grid and the camera controls below it.
    const x = Math.round(287 + (630 * (index % columns)) / (columns - 1))
    const y = Math.round(171 + (488 * Math.floor(index / columns)) / (rows - 1))
    const clear = await surface.evaluate(
      (el, { x, y }) => el.contains(document.elementFromPoint(x, y)),
      { x, y },
    )
    assert.ok(clear, `Unreachable position ${x}, ${y} for ${label}`)
    await page.touchscreen.tap(x, y)
    await expect(cursor).toHaveCount(0, { timeout: 45000 })
    const title = page.locator('.piece-title')
    await expect(title.locator('b')).toHaveText(label, { timeout: 45000 })
    const tip = page.locator('.piece-note p')
    if (!(await tip.isVisible())) await title.tap()
    await expect(tip).toBeVisible({ timeout: 15000 })
    await expect(tip).toHaveText(tips[tool] ?? t.sceneryOnly)
    const img = title.locator('img')
    await expect
      .poll(
        () =>
          img.evaluate(
            (el: HTMLImageElement) => el.complete && el.naturalWidth > 50 && el.naturalHeight > 50,
          ),
        { timeout: 30000 },
      )
      .toBe(true)
    const image = await img.evaluate((el: HTMLImageElement) => [el.naturalWidth, el.naturalHeight])
    entries.push({ tool, label, image })
    assert.deepEqual(errors, [])
  }
  await snap('placed')
  const { hole, data } = await download(button(t.saveFile))
  assert.deepEqual(hole.parts.map(toolOf), ['straight', ...order])
  assert.equal(hole.parts[0].walls, 7)
  assert.equal(new Set(hole.parts.map((p) => p.id)).size, order.length + 1)
  await writeFile(join(OUTPUT, 'catalogue.ngputt.json'), data)
  await button('3D').tap()
  await page.evaluate(async () => {
    for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame)
  })
  await snap('three')
  await button(t.back).tap()
  const cardsInLibrary = page.locator('.tile .tile-open')
  await expect(cardsInLibrary).toHaveCount(1, { timeout: 45000 })
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'catalogue.ngputt.json', buffer: data, mimeType: 'application/json' })
  await expect(cardsInLibrary).toHaveCount(2, { timeout: 45000 })
  await page.reload()
  await button(t.studio).tap()
  await expect(cardsInLibrary).toHaveCount(2, { timeout: 45000 })
  await snap('imported')
  const ids = new Set<string>()
  for (const tile of await page.locator('.tile').all()) {
    const control = tile.getByRole('button', { name: t.saveFile + ' ' + hole.name, exact: true })
    const { hole: copy } = await download(control)
    ids.add(copy.id)
    assert.deepEqual(copy.parts, hole.parts)
    assert.deepEqual(copy.conditions, hole.conditions)
  }
  assert.equal(ids.size, 2)
  assert.ok(ids.has(hole.id))
  assert.deepEqual(errors, [])
  const summary = {
    engine: ENGINE,
    version: browser.version(),
    locale: LANGUAGE,
    entries,
    totalParts: hole.parts.length,
    matchingCopies: ids.size,
    errors,
  }
  await writeFile(join(OUTPUT, 'observations.json'), JSON.stringify(summary, null, 2) + '\n')
  console.log(ENGINE, browser.version(), LANGUAGE, entries.length, 'placements and two matching copies')
} finally {
  await browser.close()
}
