import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse } from '../../src/course/format'
import { validate } from '../../src/course/validate'
import { button, begin, strokes } from './flows'

test('Follow the guide on a phone, turn the screen, keep the obstacle, export and play', async ({
  page,
}, info) => {
  test.setTimeout(300000)
  await page.setViewportSize({ width: 390, height: 844 })
  const errors = await begin(page)
  const tap = (name: string) => button(page, name).tap()
  const capture = (label: string) =>
    page.screenshot({ path: info.outputPath(label + '.jpg'), quality: 94 })
  await page.goto('./#studio')
  await page.getByRole('link', { name: 'Guided build' }).tap()
  const stage = page.locator('.lesson')
  await expect(stage).toHaveAttribute('data-step', '1', { timeout: 60000 })
  await expect(page).toHaveURL(/play\/$/)
  const apply = button(page, 'Apply')
  await expect(apply).toBeDisabled()
  const pin = (n: number) =>
    page.locator('.edit-surface text[font-size="18"]').filter({ hasText: String(n) })
  const press = async (n: number) => {
    const el = pin(n)
    await expect(el).toHaveCount(1)
    const { x, y } = await el.evaluate((e) => ({
      x: Number(e.getAttribute('x')),
      y: Number(e.getAttribute('y')) - 6,
    }))
    await page.touchscreen.tap(x, y)
    await expect(el).toHaveCount(0)
  }
  await expect(pin(1)).toHaveCount(1)
  await capture('draw')
  await press(1)
  await press(2)
  await expect(apply).toBeEnabled()
  await tap('Undo')
  await expect(apply).toBeDisabled()
  await tap('Redo')
  await press(3)
  await capture('shape')
  await tap('Apply')
  await expect(stage).toHaveAttribute('data-step', '2')
  await tap('Line the course')
  await expect(stage.getByRole('status')).toContainText('+')
  await capture('garden')
  await tap('Next')
  await expect(stage).toHaveAttribute('data-step', '3')
  await tap('Cave')
  await expect(button(page, 'Cave')).toHaveAttribute('aria-pressed', 'true')
  await capture('cave')
  await tap('Pendulum')
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [1180, 820],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height })
    await tap('Fit course')
    await capture('scene' + width)
    const hidden = await stage.locator('button').evaluateAll((nodes) =>
      nodes
        .filter((el) => {
          const r = el.getBoundingClientRect()
          return (
            r.width < 43.95 ||
            r.height < 43.95 ||
            r.left < -0.1 ||
            r.top < -0.1 ||
            r.right > innerWidth + 0.1 ||
            r.bottom > innerHeight + 0.1 ||
            !el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
          )
        })
        .map((el) => el.getAttribute('aria-label') || el.textContent),
    )
    expect(hidden).toEqual([])
  }
  await tap('All tools')
  await expect(stage).toHaveCount(0)
  const [file] = await Promise.all([page.waitForEvent('download'), tap('Export')])
  const h = readCourse(await readFile(await file.path(), 'utf8')).holes[0]
  expect(h.name).toBe('My first hole')
  expect(h.parts.map((p) => p.kind)).toEqual(
    expect.arrayContaining(['tee', 'bank', 'green', 'cup', 'island', 'decor', 'pendulum']),
  )
  expect(h.parts.some((p) => p.kind === 'cave')).toBeFalsy()
  expect(validate(h)).toEqual([])
  await tap('Playtest')
  await expect(strokes(page)).toHaveText('0')
  await expect(page.locator('.course-title > strong')).toHaveText('01')
  await expect(page.locator('.course-title .location')).toContainText('Krabi')
  await capture('play')
  expect(errors).toEqual([])
})
test('Switch to the full tools halfway through drawing and keep the undo stack', async ({ page }) => {
  const errors = await begin(page)
  await button(page, 'Course Studio').click()
  await page.locator('.guided-build-link').click()
  await button(page, 'Place start').click()
  await button(page, 'Place point 2').click()
  await page.keyboard.press('Escape')
  await expect(page.locator('.lesson')).toHaveCount(0)
  const apply = button(page, 'Apply')
  await expect(apply).toBeEnabled()
  await button(page, 'Undo').click()
  await expect(apply).toBeDisabled()
  await button(page, 'Redo').click()
  await apply.click()
  await button(page, 'Playtest').click()
  await expect(strokes(page)).toHaveText('0')
  expect(errors).toEqual([])
})
