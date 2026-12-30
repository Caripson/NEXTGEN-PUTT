import { test, expect } from '@playwright/test'
import { begin, button, pull, strokes } from './flows'

test('Watch a cup replay, star a shot and exchange turns without changing the score', async ({
  page,
}, info) => {
  test.setTimeout(240000)
  const issues = await begin(page)
  await button(page, 'Settings').click()
  await page.getByRole('switch', { name: 'Automatic highlights' }).click()
  await button(page, 'Close').click()
  await button(page, 'Local Match').click()
  await button(page, 'Delete 2').click()
  await button(page, 'Start match').click()
  await pull(page, 0.574)
  const auto = page.locator('.cinema')
  await expect(auto).toBeVisible()
  await button(page, 'Pause').click()
  await button(page, 'Slow motion').click()
  await expect(button(page, 'Slow motion')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Change camera').click()
  await page.screenshot({ path: info.outputPath('replay.jpg') })
  await button(page, 'Skip').click()
  const score = page.locator('.scoreboard tbody')
  await expect(score).toBeVisible()
  const original = await score.innerText()
  // Landscape with the browser bars visible leaves less room than a
  // column of six actions. Both ends of the list must remain tappable.
  const viewport = page.viewportSize()!
  await page.setViewportSize({ width: 568, height: 272 })
  const actions = page.locator('.score-actions button')
  await expect(actions).toHaveCount(6)
  await expect
    .poll(() =>
      actions.evaluateAll((buttons) =>
        buttons.every((el) => {
          const b = el.getBoundingClientRect()
          return (
            b.height >= 44 &&
            b.top >= 0 &&
            b.bottom <= innerHeight &&
            el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))
          )
        }),
      ),
    )
    .toBe(true)
  await button(page, 'Watch full match').tap()
  await button(page, 'Close').tap()
  await expect(score).toBeVisible()
  expect(await score.innerText()).toBe(original)
  await page.setViewportSize(viewport)
  await button(page, 'Shot of the round').click()
  await button(page, 'Favourite').click()
  await expect(button(page, 'Favourite')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Beat That Shot').click()
  await expect(strokes(page)).toHaveText('0')
  await pull(page, 0.26)
  await expect(button(page, 'Next player')).toBeVisible()
  await page.screenshot({ path: info.outputPath('challenge.jpg') })
  await button(page, 'Next player').click()
  await expect(page.locator('.player b')).toHaveText('Player 2')
  await pull(page, 0.574)
  await expect(page.locator('.practice-summary h2')).toHaveText('Shot matched!')
  await button(page, 'End challenge').click()
  await expect(score).toBeVisible()
  expect(await score.innerText()).toBe(original)
  await button(page, 'Main menu').click()
  await button(page, 'Quick Play').waitFor()
  await page.reload()
  await button(page, 'Replays').click()
  await button(page, 'Favourites').click()
  await expect(page.locator('.clip')).toHaveCount(1)
  await button(page, 'Watch replay').click()
  await expect(auto).toBeVisible()
  await button(page, 'Beat That Shot').click()
  await expect(strokes(page)).toHaveText('0')
  await button(page, 'Pause').click()
  await button(page, 'End challenge').click()
  await expect(page.locator('.clip')).toHaveCount(1)
  for (const pressed of ['false', 'true']) {
    await button(page, 'Favourite').click()
    await page.reload()
    await button(page, 'Replays').click()
    await expect(button(page, 'Favourite')).toHaveAttribute('aria-pressed', pressed)
    await button(page, 'Favourites').click()
    await expect(page.locator('.clip')).toHaveCount(pressed === 'true' ? 1 : 0)
    await button(page, 'Last round').click()
  }
  expect(issues).toEqual([])
})
