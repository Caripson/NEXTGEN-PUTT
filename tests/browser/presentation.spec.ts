import { test, expect } from '@playwright/test'
import { begin, button, openOriginals, strokes } from './flows'

test('Starting Madeira in the library presents the new tee before enabling the putt', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1060, height: 630 })
  const issues = await begin(page)
  await button(page, 'Course Studio').tap()
  await openOriginals(page)
  const play = button(page, 'Play Atlantic Curve')
  await expect(play).toBeVisible()
  // Krabi is still on the canvas. Check the first DOM commit of the shot
  // controls, not a screenshot after the graphics driver has caught up.
  await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('#world')!
    const gl = canvas.getContext('webgl2')!
    const drawArrays = gl.drawArrays
    const drawElements = gl.drawElements
    let issued = false
    let presented = false
    const check = () => {
      if (issued || canvas.getAttribute('aria-label') !== 'Atlantic Curve') return
      if (gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)) return
      issued = true
      requestAnimationFrame(() => {
        presented = true
      })
    }
    gl.drawArrays = function (...args) {
      drawArrays.apply(gl, args)
      check()
    }
    gl.drawElements = function (...args) {
      drawElements.apply(gl, args)
      check()
    }
    const observer = new MutationObserver(() => {
      if (!document.querySelector('[data-ball-pull]')) return
      observer.disconnect()
      gl.drawArrays = drawArrays
      gl.drawElements = drawElements
      Reflect.set(window, 'teeAtPutt', { issued, presented })
    })
    observer.observe(document, { childList: true, subtree: true })
  })
  await play.tap()
  await expect(page.locator('[data-ball-pull]')).toBeVisible()
  await expect(page.locator('.course-title b')).toHaveText('Atlantic Curve')
  await expect(strokes(page)).toHaveText('0')
  await page.screenshot({ path: info.outputPath('madeira-start.jpg'), quality: 90 })
  expect(await page.evaluate(() => Reflect.get(window, 'teeAtPutt'))).toEqual({
    issued: true,
    presented: true,
  })
  expect(issues).toEqual([])
})
