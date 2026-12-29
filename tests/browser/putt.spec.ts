import { expect, test } from '@playwright/test'
import { begin, button, pull, strokes, touchPull } from './flows'

test('Quick Play, cancelled charges, water recovery, jump and putt', async ({ page, browserName }) => {
  test.setTimeout(280000)
  const issues = await begin(page)
  await button(page, 'Quick Play').tap()
  await expect(strokes(page)).toHaveText('0')
  await pull(page, 0.54, false)
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expect(strokes(page)).toHaveText('0')
  await pull(page, 0.6, false)
  await page.evaluate(() => window.dispatchEvent(new Event('orientationchange')))
  await page.mouse.up()
  await expect(strokes(page)).toHaveText('0')
  await pull(page, 0.6, false)
  await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1 })))
  await page.mouse.up()
  await expect(strokes(page)).toHaveText('0')
  await pull(page, 0.5, false)
  await page.evaluate(() =>
    document.body.dispatchEvent(
      new PointerEvent('lostpointercapture', { pointerId: 1, bubbles: true }),
    ),
  )
  await page.mouse.up()
  await expect(strokes(page)).toHaveText('0')
  await pull(page, 0.58, false)
  await page.evaluate(() =>
    document.body.dispatchEvent(
      new PointerEvent('pointerdown', { pointerId: 8, pointerType: 'touch', bubbles: true }),
    ),
  )
  await page.mouse.up()
  await page.evaluate(() =>
    window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 8, pointerType: 'touch' })),
  )
  await expect(strokes(page)).toHaveText('0')
  await pull(page, 0.48, false)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await page.mouse.up()
  await button(page, 'Resume').click()
  await expect(strokes(page)).toHaveText('0')
  await button(page, 'Aim right').click()
  await expect(page.locator('.angle')).toHaveText('0.2°')
  await button(page, 'Aim left').click()
  if (browserName === 'chromium') await touchPull(page, 0.63)
  else await pull(page, 0.63)
  await expect(strokes(page)).toHaveText('2')
  await expect(page.locator('[data-ball-pull]')).toBeVisible()
  await pull(page, 0.798)
  await expect(strokes(page)).toHaveText('3')
  await expect(page.locator('[data-ball-pull]')).toBeVisible()
  const distance = parseFloat(await page.locator('.hole-numbers span').last().innerText())
  expect(distance).toBeLessThan(4)
  await pull(page, Math.sqrt(2.08 * distance + 1.31) / 8.8)
  await expect(button(page, 'Play again')).toBeVisible({ timeout: 60000 })
  await button(page, 'Play again').click()
  await expect(strokes(page)).toHaveText('0')
  expect(issues).toEqual([])
})
