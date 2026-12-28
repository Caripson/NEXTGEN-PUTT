import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse } from '../../src/course/format'
import { validate } from '../../src/course/validate'
import { begin, button, strokes } from './flows'

async function save(page: Page) {
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Export').click()])
  return readCourse(await readFile(await file.path(), 'utf8')).holes[0]
}
const handle = (page: Page) => page.locator('.edit-surface path[data-dimension]')
async function drag(page: Page, dx: number, dy: number, release = true) {
  const position = await handle(page).evaluate((node) => {
    const rect = node.getBoundingClientRect()
    const x = rect.x + rect.width * 0.5,
      y = rect.y + rect.height * 0.5
    if (!document.elementFromPoint(x, y)?.matches('.edit-surface')) throw Error('Obscured handle')
    return { x, y }
  })
  const { x, y } = position
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y + dy, { steps: 4 })
  if (release) await page.mouse.up()
}

test('Drag a linked length, turn, and elevation as transactions. Undo, cancel, unlink, then play', async ({
  page,
}, info) => {
  test.setTimeout(360000)
  await page.setViewportSize({ width: 1280, height: 720 })
  const issues = await begin(page)
  const tap = (name: string) => button(page, name).tap()
  const capture = (label: string) =>
    page.screenshot({ path: info.outputPath(label + '.jpg'), quality: 92 })
  await tap('Course Studio')
  await tap('Templates')
  await page.locator('.tile').filter({ hasText: 'The corner' }).tap()
  const original = await save(page)
  await tap('Layers')
  await tap('Locate Straight 2')
  await tap('Properties')
  await tap('Shape in view')
  const property = page.getByRole('combobox', { name: 'Dimension' })
  await expect(property).toHaveValue('length')
  await expect(button(page, 'Keep joins')).toHaveAttribute('aria-pressed', 'true')
  await capture('length')
  await drag(page, 0, -38, false)
  await capture('resize')
  await page.mouse.up()
  const extended = await save(page)
  expect(extended.parts[1].length).toBeGreaterThan(original.parts[1].length!)
  expect(extended.parts[4].z).toBeLessThan(original.parts[4].z)
  expect(validate(extended)).toEqual([])
  await tap('Undo')
  await expect(button(page, 'Undo')).toBeDisabled()
  await drag(page, 0, 31, false)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await page.mouse.up()
  expect((await save(page)).parts).toEqual(original.parts)
  await tap('Keep joins')
  await tap('Increase dimension')
  expect((await save(page)).parts.slice(2)).toEqual(original.parts.slice(2))
  await tap('Undo')
  await tap('Keep joins')
  await tap('Finish shaping')
  await tap('Layers')
  await tap('Locate Curve 3')
  await tap('Properties')
  await page.keyboard.press('g')
  // A slow frame must not leave the old hit target on screen. Exercise
  // several changes within one event turn, without waiting or polling.
  expect(
    await property.evaluate((el: HTMLSelectElement) => {
      return ['turn', 'width', 'yaw', 'length'].map((key) => {
        el.value = key
        el.dispatchEvent(new Event('change', { bubbles: true }))
        return document
          .querySelector('.edit-surface path[data-dimension]')
          ?.getAttribute('data-dimension')
      })
    }),
  ).toEqual(['turn', 'width', 'yaw', 'length'])
  await property.selectOption('turn')
  await expect(handle(page)).toHaveAttribute('data-dimension', 'turn')
  await drag(page, -48, 0)
  const turned = await save(page)
  expect(turned.parts[2].turn).toBeLessThan(90)
  expect(turned.parts[3].yaw).toBeCloseTo(turned.parts[2].turn!, 6)
  expect(validate(turned)).toEqual([])
  // Switch camera and dimension in a single event loop turn. Remember
  // precisely the target the player sees before the first oblique frame.
  const beforeFrame = await property.evaluate((el: HTMLSelectElement) => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, code: 'KeyV', key: 'v' }))
    el.value = 'rise'
    el.dispatchEvent(new Event('change', { bubbles: true }))
    return document.querySelector('.edit-surface path[data-dimension="rise"]')?.getAttribute('d')
  })
  expect(beforeFrame).toBeTruthy()
  await expect(button(page, '3D')).toHaveAttribute('aria-pressed', 'true')
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))
  expect(await handle(page).getAttribute('d')).toEqual(beforeFrame)
  await drag(page, 0, -23)
  await capture('elevation')
  const raised = await save(page)
  expect(raised.parts[2].rise).toBeGreaterThan(0)
  expect(raised.parts[4].y).toBe(raised.parts[2].rise)
  expect(validate(raised)).toEqual([])
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [568, 320],
  ]) {
    await page.setViewportSize({ width, height })
    await tap('3D')
    await expect(button(page, '3D')).toHaveAttribute('aria-pressed', width === 320 ? 'true' : 'false')
    await tap('Increase dimension')
    await capture('shape-' + width)
    expect(
      await page.locator('.shape-bar button, .shape-bar select').evaluateAll((nodes) =>
        nodes.every((el) => {
          const { x, y, width, height } = el.getBoundingClientRect()
          return (
            x >= 0 &&
            y >= 0 &&
            x + width <= innerWidth &&
            y + height <= innerHeight &&
            width >= 44 &&
            height >= 44
          )
        }),
      ),
    ).toBe(true)
    await tap('Decrease dimension')
    await drag(page, 0, 11)
  }
  await tap('Finish shaping')
  await tap('Playtest')
  await expect(strokes(page)).toHaveText('0')
  expect(issues).toEqual([])
})
