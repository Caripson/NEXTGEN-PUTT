import { test, expect } from '@playwright/test'
import { catalogue } from '../../src/editor/palette'
import { begin, button } from './flows'

test('Look up a tool with the keyboard and pin a favourite across holes and a reload', async ({
  page,
}, info) => {
  test.setTimeout(300000)
  const tap = (name: string) => button(page, name).tap()
  const capture = (label: string) =>
    page.screenshot({ path: info.outputPath(label + '.jpg'), quality: 92 })
  const checkGuide = async () => {
    const problem = await page.locator('.tool-guide').evaluate((panel) => {
      const errors: string[] = []
      for (const el of panel.querySelectorAll('header button,nav button,input')) {
        const box = el.getBoundingClientRect()
        const onTop = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
        if (
          !el.contains(onTop) ||
          box.width < 44 ||
          box.height < 44 ||
          el.scrollWidth > el.clientWidth + 1
        )
          errors.push(el.outerHTML.slice(0, 100))
      }
      return errors
    })
    expect(problem).toEqual([])
  }
  const guide = page.getByRole('dialog', { name: 'Tool guide' })
  const find = page.getByRole('searchbox', { name: 'Find tools or parts' })
  const errors = await begin(page)
  await tap('Course Studio')
  await page.locator('.tile').filter({ hasText: 'First putt' }).tap()
  await expect(page.locator('.editor')).toBeVisible()
  await page.keyboard.press('Control+k')
  await expect(find).toBeFocused()
  await find.fill('Cave')
  await guide.getByRole('button', { name: 'Pin to favourites · Cave' }).tap()
  await expect(guide.getByRole('button', { name: 'Remove from favourites · Cave' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await find.fill('shot lab')
  await find.press('Enter')
  await expect(page.locator('.studying')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.palette .part-btn')).toHaveCount(catalogue.length)
  await expect(page.locator('.palette .part-btn').first()).toHaveAccessibleName('Cave')
  await page.reload()
  await tap('Course Studio')
  await page.locator('.library-tabs button').first().tap()
  await page.locator('.tile').filter({ hasText: 'Empty course' }).tap()
  await expect(page.locator('.palette .part-btn').first()).toHaveAccessibleName('Cave')
  await page.setViewportSize({ width: 320, height: 568 })
  await expect(page.locator('.editor.mini')).toBeVisible()
  await tap('Tool guide')
  await guide.getByRole('button', { name: 'Favourites', exact: true }).tap()
  await checkGuide()
  await capture('saved')
  await guide.getByRole('button', { name: 'Cave', exact: true }).tap()
  await expect(page.locator('.placement')).toContainText('Cave')
  await page.keyboard.press('Escape')
  await tap('Tool guide')
  await page.setViewportSize({ width: 568, height: 320 })
  await expect(guide).toBeVisible()
  await checkGuide()
  await capture('side')
  await guide.getByRole('button', { name: 'Draw a hole' }).tap()
  await expect(page.locator('.draw-status')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(guide).toHaveCount(0)
  expect(errors).toEqual([])
})
