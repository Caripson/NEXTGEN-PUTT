import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { begin, button, openOriginals } from './flows'

test('Explore 81 reproducible shots, pick a target and export the spread without changing the course', async ({
  page,
}, info) => {
  test.setTimeout(360000)
  const tap = (name: string) => button(page, name).tap()
  const capture = (key: string) => page.screenshot({ path: info.outputPath(key + '.jpg'), quality: 92 })
  await page.setViewportSize({ width: 1280, height: 770 })
  const errors = await begin(page)
  await tap('Course Studio')
  await openOriginals(page)
  await page
    .locator('.tile')
    .filter({ hasText: 'West Coast Welcome' })
    .getByRole('button', { name: 'Remix' })
    .tap()
  await tap('Shot lab')
  const power = page.getByRole('textbox', { name: 'Power', exact: true })
  await power.fill('64')
  await power.press('Enter')
  const status = page.locator('.draw-status')
  await expect(status).toContainText('In the cup!')
  await tap('Shot map')
  const chart = page.getByRole('slider', { name: 'Explore 81 shots' })
  const complete = async () => {
    await expect(page.locator('.spread-grid [data-band]')).toHaveCount(81)
    await expect(button(page, 'Save table')).toBeEnabled()
  }
  await complete()
  await expect(page.locator('.spread-grid [data-band=hit]')).toHaveCount(18)
  await expect(page.locator('.spread-summary strong')).toHaveText('18 / 81')
  await expect(chart).toHaveAttribute('aria-valuenow', '41')
  await capture('initial')
  await chart.press('ArrowDown')
  await chart.press('ArrowLeft')
  await expect(chart).toHaveAttribute('aria-valuenow', '49')
  await expect(chart).toHaveAttribute('aria-valuetext', /-0.5° · 62%/)
  await chart.press('Home')
  await expect(status).toContainText('In the cup!')
  const [file] = await Promise.all([page.waitForEvent('download'), tap('Save table')])
  const rows = (await readFile(await file.path(), 'utf8')).trim().split(/\r?\n/)
  expect(rows.length).toBe(82)
  expect(rows[41].split(',').slice(5, 10)).toEqual(['0', '0.64', '120', '1', 'sunk'])
  expect(rows.filter((r) => r.endsWith(',hit')).length).toBe(18)
  await tap('Fit course')
  const panel = await page.locator('.drawing-controls').boundingBox()
  const viewport = await page.locator('.edit-surface').boundingBox()
  if (!panel || !viewport) throw Error('Missing course')
  await page.touchscreen.tap(viewport.x + viewport.width * 0.5, viewport.y + viewport.height * 0.5)
  await expect(page.getByRole('alert')).toContainText('Choose a point')
  await page.touchscreen.tap((viewport.x + panel.x) / 2, viewport.y + viewport.height * 0.5)
  await capture('target')
  await expect(page.getByRole('textbox', { name: 'Zone radius' })).toBeVisible()
  await tap('Zone radius +')
  await expect(page.getByRole('textbox', { name: 'Zone radius' })).toHaveValue('1.1')
  await tap('Aim for cup')
  await expect(page.locator('.spread-grid [data-band=hit]')).toHaveCount(18)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByLabel('Compare', { exact: true }).selectOption('timing')
  await tap('Fine')
  await complete()
  await expect(chart).toHaveAttribute('aria-valuetext', /Delay × power · 1 s · 64%/)
  await page.locator('.spread-summary select').scrollIntoViewIfNeeded()
  await capture('map390')
  await chart.scrollIntoViewIfNeeded()
  await chart.tap({ position: { x: 6, y: 6 } })
  await expect(chart).toHaveAttribute('aria-valuenow', '1')
  await expect(chart).toHaveAttribute('aria-valuetext', /0.9 s · 66%/)
  await tap('Re-centre')
  await complete()
  await expect(chart).toHaveAttribute('aria-valuenow', '41')
  await expect(chart).toHaveAttribute('aria-valuetext', /0.9 s · 66%/)
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [820, 1180],
    [375, 667],
    [740, 360],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    await tap('Analysis')
    await tap('Shot map')
    await complete()
    await capture('map' + width)
    await expect
      .poll(
        () =>
          chart.evaluate((el) => {
            const a = el.getBoundingClientRect()
            const host = el.closest('.studio-body')!.getBoundingClientRect()
            return Math.max(0, host.top - a.top, a.bottom - host.bottom)
          }),
        { timeout: 3000 },
      )
      .toBeLessThan(1)
    await expect(chart).toBeInViewport({ ratio: 0.99 })

    for (const box of await page
      .locator('.spread :is(select,button),.lab-tabs button')
      .evaluateAll((nodes) =>
        nodes.map((el) => {
          const r = el.getBoundingClientRect()
          return [r.width, r.height]
        }),
      ))
      expect(Math.min(...box)).toBeGreaterThanOrEqual(44)
    expect(
      await page.locator('.spread').evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThan(2)
  }
  await tap('Adjust shot')
  await expect(power).toHaveValue('66')
  await page.setViewportSize({ width: 1100, height: 720 })
  await tap('Back to editing')
  await expect(button(page, 'Undo')).toBeDisabled()
  await expect(page.locator('.proof-tag')).toContainText('Draft')
  expect(errors).toEqual([])
})
