import { test, expect } from '@playwright/test'
import { begin, button, strokes } from './flows'
import { en } from '../../src/lang/en'
import { colors, patterns } from '../../src/rules/styles'

test('A single WebGL context supports all ball styles, pointer and keyboard rotation and play', async ({
  page,
}, info) => {
  test.setTimeout(300000)
  await page.setViewportSize({ width: 980, height: 700 })
  await page.addInitScript(() => {
    localStorage.setItem(
      'ngputt.preferences.v1',
      JSON.stringify({ language: 'en', quality: 'low', reduced: true, tips: false }),
    )
    const proto = HTMLCanvasElement.prototype
    const blocked: string[] = []
    // Exercise a browser with no further 3D context capacity once the course is running.
    proto.getContext = new Proxy(proto.getContext, {
      apply(target, self, args) {
        if (args[0].includes('webgl') && self.id !== 'world') {
          blocked.push(self.className)
          return null
        }
        return Reflect.apply(target, self, args)
      },
    })
    Reflect.set(window, 'blockedContexts', blocked)
  })
  const errors = await begin(page)
  await button(page, 'Local Match').click()
  await button(page, 'Choose ball 1').focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  // A native modal leaves the background in the DOM but makes it inert.
  // Even programmatic focus must stay in the dialog.
  await page.locator('.setup-go button').evaluate((node: HTMLButtonElement) => node.focus())
  await expect(button(page, 'Close')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(button(page, 'Choose ball 1')).toBeFocused()
  await button(page, 'Choose ball 1').click()
  const canvas = page.locator('canvas.ball-preview')
  const pixels = () =>
    canvas.evaluate((node: HTMLCanvasElement) => {
      const data = node.getContext('2d')!.getImageData(0, 0, node.width, node.height).data
      let value = 0
      for (let i = 0; i < data.length; i += 4 * 13)
        value += (data[i] * 3 + data[i + 1] * 5 + data[i + 2]) * ((i % 7) + 1)
      return value
    })
  await expect.poll(pixels).toBeGreaterThan(0)
  for (const [i, name] of en.colorNames.entries()) {
    if (i === 0) continue
    const before = await pixels()
    await button(page, name).click()
    await button(page, en.patterns[i]).click()
    await expect(button(page, en.patterns[i])).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(pixels).not.toBe(before)
  }
  // Check the composited sphere as well as its backing store. The north side
  // of the midnight ball should be blue, well clear of the white wave.
  const box = (await canvas.boundingBox())!
  const visibleBlue = async () => {
    const png = await page.screenshot({ clip: box })
    return page.evaluate(async (data) => {
      const im = new Image()
      im.src = 'data:image/png;base64,' + data
      await im.decode()
      const probe = document.createElement('canvas')
      probe.width = im.width
      probe.height = im.height
      const ctx = probe.getContext('2d')!
      ctx.drawImage(im, 0, 0)
      const rgba = ctx.getImageData(Math.floor(im.width * 0.5), Math.floor(im.height * 0.29), 1, 1).data
      return rgba[2] - rgba[0]
    }, png.toString('base64'))
  }
  await expect.poll(visibleBlue, { timeout: 30000 }).toBeGreaterThan(35)
  await page.screenshot({ path: info.outputPath('preview.jpg'), quality: 92 })
  const x = box.x + box.width * 0.5,
    y = box.y + box.height * 0.5
  const rest = await pixels()
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 55, y - 24, { steps: 5 })
  await page.mouse.up()
  await expect.poll(pixels).not.toBe(rest)
  const moved = await pixels()
  await canvas.press('ArrowUp')
  await expect.poll(pixels).not.toBe(moved)
  await button(page, 'Done').click()
  await button(page, 'Choose ball 1').click()
  await expect(button(page, 'Midnight')).toHaveAttribute('aria-pressed', 'true')
  await expect(button(page, 'Wave')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Done').click()
  await button(page, 'Start match').click()
  await expect(strokes(page)).toHaveText('0')
  const player = await page.evaluate(
    () => JSON.parse(localStorage.getItem('ngputt.match.v1.group')!).round.players[0],
  )
  expect(player).toMatchObject({ color: colors[7], pattern: patterns[7] })
  expect(await page.evaluate(() => Reflect.get(window, 'blockedContexts'))).toEqual([])
  expect(errors).toEqual([])
})
