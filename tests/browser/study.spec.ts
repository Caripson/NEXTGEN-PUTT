import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse } from '../../src/course/format'
import { openOriginals, begin, button, strokes } from './flows'

async function open(page: Page, name: string) {
  const issues = await begin(page)
  await button(page, 'Course Studio').tap()
  await openOriginals(page)
  await page.locator('.tile').filter({ hasText: name }).getByRole('button', { name: 'Remix' }).tap()
  await expect(page.locator('.edit-surface')).toBeVisible()
  return issues
}
const input = (p: Page, name: string) => p.getByRole('textbox', { name, exact: true })
async function field(p: Page, name: string, n: number | string) {
  const el = input(p, name)
  await el.fill(String(n))
  await el.press('Enter')
  await expect(el).toHaveValue(String(n))
}
async function draft(page: Page) {
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Export').click()])
  return readCourse(await readFile(await file.path(), 'utf8')).holes[0]
}
test('Study a water penalty and a two-putt jump. Scrubbing uses a separate worker and leaves the draft unchanged', async ({
  page,
  browserName,
}, info) => {
  test.setTimeout(400000)
  await page.setViewportSize({ width: 1280, height: 720 })
  const issues = await open(page, 'Last Light')
  const detected: string[] = []
  page.on('worker', (worker) => detected.push(worker.url()))
  const tap = (name: string) => button(page, name).tap()
  await field(page, 'Hole name', 'From the studio')
  const before = await draft(page)
  await tap('3D')
  await tap('Shot lab')
  const status = page.locator('.draw-status')
  await field(page, 'Power', 60)
  await field(page, 'Heading', 0)
  await expect(status).toContainText('In the water')
  if (browserName === 'chromium')
    expect(detected.some((url) => url.includes('study-worker'))).toBeTruthy()
  await tap('Continue from here')
  await expect(status).toContainText('Stroke 3')
  await tap('Previous stroke')
  await expect(status).toContainText('Stroke 1 · In the water')
  await tap('Pin trail')
  await field(page, 'Power', 100)
  await expect(status).toContainText('To cup')
  await expect(page.locator('.lab-comparison')).toContainText('60%')
  await expect(page.locator('.edit-surface [stroke="#e1afff"]').first()).toBeVisible()
  await tap('Analysis')
  const timeline = page.getByRole('slider', { name: 'Timeline' })
  await expect(timeline).toHaveValue('0')
  await page.locator('[data-event=land]').first().tap()
  await expect(timeline).not.toHaveValue('0')
  await tap('Playback speed')
  await expect(button(page, 'Playback speed')).toHaveAttribute('aria-pressed', 'true')
  await tap('3D')
  await page.locator('.studio-body').evaluate((el) => (el.scrollTop = 0))
  await page.screenshot({ path: info.outputPath('landing.jpg'), quality: 90 })
  const f = await timeline.inputValue()
  await tap('Play')
  await expect(timeline).not.toHaveValue(f)
  await tap('Continue from here')
  await field(page, 'Power', 34)
  // A standalone playtest uses the first wind phase. Aim from its actual
  // landing, which differs from the ninth phase of a full tour.
  await expect(input(page, 'Heading')).not.toHaveValue('0')
  await expect(status).toHaveText('Stroke 2 · In the cup!')
  await expect(button(page, 'Continue from here')).toBeDisabled()
  await tap('Back to the tee')
  await expect(input(page, 'Power')).toHaveValue('100')
  await tap('Back to editing')
  await expect(button(page, '3D')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.proof-tag')).toContainText('Draft')
  expect(await draft(page)).toEqual(before)
  await page.keyboard.press('j')
  await expect(status).toContainText('To cup')
  await expect(page.locator('.lab-comparison')).toContainText('60%')
  await tap('Remove trail')
  await tap('Playtest')
  await expect(strokes(page)).toHaveText('0')
  await tap('Back to Studio')
  await expect(button(page, 'Undo')).toBeEnabled()
  await tap('Undo')
  await expect(input(page, 'Hole name')).not.toHaveValue('From the studio')
  expect(issues).toEqual([])
})

test('Phone Shot lab handles rapid updates, view changes and a successful simulation without issuing proof', async ({
  page,
}, info) => {
  test.setTimeout(280000)
  await page.setViewportSize({ width: 390, height: 844 })
  const issues = await open(page, 'West Coast Welcome')
  const tap = (name: string) => button(page, name).tap()
  await tap('Shot lab')
  const status = page.locator('.draw-status')
  await field(page, 'Power', 64)
  await expect(status).toHaveText('Stroke 1 · In the cup!')
  await page.touchscreen.tap(78, 203)
  await expect(input(page, 'Heading')).not.toHaveValue('0')
  await field(page, 'Heading', 0)
  const power = page.getByRole('slider', { name: 'Power · Adjust shot' })
  await power.evaluate((node) => {
    if (!(node instanceof HTMLInputElement)) throw Error('Missing power slider')
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    for (const n of [42, 88, 17, 100, 66, 33, 64]) {
      setter.call(node, String(n))
      node.dispatchEvent(new Event('input', { bubbles: true }))
    }
  })
  await expect(status).toHaveAttribute('aria-busy', 'false')
  await expect(status).toHaveText('Stroke 1 · In the cup!')
  for (const [width, height] of [
    [320, 568],
    [568, 320],
  ]) {
    await page.setViewportSize({ width, height })
    await tap('Analysis')
    await expect(page.locator('[data-event=cup]')).toBeAttached()
    await tap('Show shot controls')
    await tap('Fit course')
    await page.screenshot({ path: info.outputPath('ace-' + width + '.jpg'), quality: 90 })
    await tap('Show shot controls')
    await tap('Adjust shot')
  }
  await tap('Back to editing')
  await page.setViewportSize({ width: 1100, height: 720 })
  await expect(page.locator('.proof-tag')).toContainText('Draft')
  await expect(button(page, 'Undo')).toBeDisabled()
  expect(issues).toEqual([])
})
