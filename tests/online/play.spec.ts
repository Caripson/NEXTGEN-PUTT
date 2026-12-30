import { expect, test, type Page } from '@playwright/test'
import jsQR from 'jsqr'
import { consentKey, settingsKey } from '../../src/storage/consent'

async function player(page: Page, path: string, name: string, errors: string[], reduced = true) {
  page.on('pageerror', (err) => errors.push(err.message))
  await page.addInitScript(
    ({ consentKey, settingsKey, reduced }) => {
      localStorage.setItem(consentKey, JSON.stringify({ preferences: true, history: true }))
      localStorage.setItem(
        settingsKey,
        JSON.stringify({
          language: 'en',
          quality: 'low',
          resolution: '60',
          reduced,
          muted: true,
          tips: false,
          controls: 'set',
          autoReplay: false,
        }),
      )
    },
    { consentKey, settingsKey, reduced },
  )
  await page.goto(path, { waitUntil: 'domcontentloaded', timeout: 85000 })
  await expect(page.locator('.club-presence.connected')).toBeVisible()
  await expect(page.locator('.club-avatars button')).toHaveCount(10)
  await page.getByLabel('Display name').fill(name)
}
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
function localQueue(baseURL?: string) {
  test.skip(
    !baseURL || !['localhost', '127.0.0.1', '[::1]'].includes(new URL(baseURL).hostname),
    'Keep synthetic players out of the public queue.',
  )
}
async function noSave(page: Page) {
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter((key) => key.startsWith('ngputt.match.')),
    ),
  ).toEqual([])
}
async function scan(page: Page) {
  const pixels = await page.locator('.club-invite img').evaluate(async (image) => {
    const qr = image as HTMLImageElement
    await qr.decode()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 196
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(qr, 0, 0, 196, 196)
    return Array.from(ctx.getImageData(0, 0, 196, 196).data)
  })
  return jsQR(new Uint8ClampedArray(pixels), 196, 196)?.data
}
test('room code, actual QR, invitation, turn ownership and synchronized shots', async ({
  page,
  browser,
  baseURL,
}) => {
  const errors: string[] = []
  const phone = { width: 390, height: 760 }
  const friend = await browser.newPage({ viewport: phone, baseURL })
  try {
    await player(page, './play/?online', 'Ari', errors)
    await button(page, 'Fox').click()
    await button(page, 'Create room').click()
    const code = await page.locator('.club-room-code b').innerText()
    const link = await page.getByLabel('Invitation link').inputValue()
    expect(link).toBe(new URL('play/?room=' + code, baseURL).href)
    expect(await scan(page)).toBe(link)
    await expect(button(page, 'Start match')).toBeDisabled()
    await friend.emulateMedia({ reducedMotion: 'no-preference' })
    await player(friend, link, 'Tess', errors, false)
    await expect(friend.getByLabel('Room code')).toHaveValue(code)
    await button(friend, 'Frog').click()
    await button(friend, 'Join room').click()
    await expect(page.locator('.club-roster')).toContainText('Tess')
    await expect(friend.locator('.club-roster')).toContainText('Ari')
    await expect(button(friend, 'Start match')).toHaveCount(0)
    await button(page, 'Start match').click()
    await expect(page.locator('.club-turn')).toContainText('Your turn')
    await expect(page.locator('.club-your-turn')).toHaveCSS('animation-name', 'none')
    const turn = friend.locator('.club-turn')
    await expect(turn).toContainText(/Waiting for\s*Ari/)
    await expect(turn).toHaveCSS('animation-name', 'club-wait')
    const announcement = friend.locator('.club-your-turn')
    await expect(announcement).toHaveCount(0)
    await expect(friend.locator('.dial')).toHaveCount(0)
    for (const viewport of [{ width: 320, height: 568 }, phone]) {
      await friend.setViewportSize(viewport)
      await expect(turn).toBeInViewport({ ratio: 1 })
      const overlaps = await turn.evaluate((button) => {
        const a = button.getBoundingClientRect()
        return [...document.querySelectorAll('.hud-top > :not(.club-turn)')]
          .filter((element) => {
            const b = element.getBoundingClientRect()
            return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
          })
          .map((element) => element.getAttribute('aria-label') || element.className)
      })
      expect(overlaps, 'Turn button at ' + viewport.width + 'px').toEqual([])
    }
    await page.getByRole('slider').fill('160')
    await page.locator('.dial button.primary').click()
    await expect(turn).toContainText('Your turn')
    await expect(turn).toHaveCSS('animation-name', 'none')
    await expect(announcement).toHaveText('Your turn')
    await expect(announcement).toHaveCSS('animation-name', 'club-announce')
    await expect(announcement).toHaveCSS('pointer-events', 'none')
    await expect(page.locator('.club-turn')).toContainText(/Waiting for\s*Tess/)
    await expect(page.locator('.club-turn')).toHaveCSS('animation-name', 'none')
    await expect(page.locator('.dial')).toHaveCount(0)
    await friend.getByRole('slider').fill('130')
    await friend.locator('.dial button.primary').click()
    await expect(page.locator('.club-turn')).toContainText('Your turn')
    await expect(turn).toContainText(/Waiting for\s*Ari/)
    await expect(announcement).toHaveCount(0)
    for (const client of [page, friend]) {
      await expect(client.getByTestId('strokes')).toHaveText('1')
      await noSave(client)
      await button(client, 'Live scores').click()
      await expect(client.locator('.club-result li span')).toHaveText(['1 stroke', '1 stroke'])
      const current = client.locator('.club-result [aria-current]')
      await expect(current.locator('b')).toHaveText('Ari')
      if (client === friend) {
        await expect(current.locator('.putt-avatar')).toHaveCSS('animation-name', 'club-wait')
        await expect(button(client, 'Resume')).toHaveCSS('position', 'static')
        await button(client, 'Resume').click()
      } else {
        await expect(current.locator('em')).toHaveText('Your turn')
        await client.keyboard.press('Escape')
      }
    }
    await button(friend, 'Live scores').click()
    await button(friend, 'Leave match').click()
    await expect(page.getByRole('alert')).toContainText('other player left')
    expect(errors).toEqual([])
  } finally {
    await friend.close()
  }
})

test('a typed code leads to the same final score after one friend leaves', async ({
  page,
  browser,
  baseURL,
}) => {
  const errors: string[] = []
  const friend = await browser.newPage({ baseURL, viewport: { width: 720, height: 465 } })
  try {
    await player(page, './play/?online', 'Liv', errors)
    await button(page, 'Create room').click()
    const code = await page.locator('.club-room-code b').innerText()
    await player(friend, './play/?online', 'Noah', errors)
    await friend.getByLabel('Room code').fill(code.toLowerCase())
    await button(friend, 'Join room').click()
    await button(page, 'Start match').click()
    await expect(page.locator('.club-turn')).toContainText('Your turn')
    if (['localhost', '127.0.0.1', '[::1]'].includes(new URL(baseURL!).hostname)) {
      // Interrupt only this canvas. The other player stays connected
      // and the host should regain the same live turn, without a reload.
      await page.locator('#world').evaluate((node) => {
        const ext = (node as HTMLCanvasElement)
          .getContext('webgl2')!
          .getExtension('WEBGL_lose_context')!
        Reflect.set(window, 'restoreOnline', () => ext.restoreContext())
        ext.loseContext()
      })
      await expect(page.locator('.splash')).toContainText('WebGL 2')
      await page.evaluate(() => Reflect.get(window, 'restoreOnline')())
      await expect(page.locator('.club-turn')).toContainText('Your turn')
      await expect(friend.locator('.club-turn')).toContainText('Liv')
    }
    // Two straight putts through the centre of Tylösand's capture range.
    for (const client of [page, friend]) {
      await expect(client.locator('.club-turn')).toContainText('Your turn')
      await client.evaluate(() => window.dispatchEvent(new Event('blur')))
      await expect(client.locator('.club-turn')).toContainText('Your turn')
      await client.getByRole('slider').fill('630')
      await client.locator('.dial button.primary').click()
    }
    for (const client of [page, friend]) {
      await expect(client.locator('.club-result h1')).toHaveText('Tie')
      await expect(client.locator('.club-result li span')).toHaveText(['1 stroke', '1 stroke'])
      await expect(button(client, 'Watch full match')).toBeVisible()
      await noSave(client)
    }
    // Both shots were acknowledged before the local viewer starts.
    // Watching the match must not change the live table or the result.
    await button(page, 'Watch full match').click()
    await expect(page.locator('.watch-title')).toContainText('Shot 2 / 2')
    await expect(page.locator('.watch-title b')).toHaveText('Noah')
    await expect(button(page, 'Play again')).toBeVisible()
    await button(page, 'Close').click()
    await expect(page.locator('.club-result h1')).toHaveText('Tie')
    await expect(page.locator('.club-result li span')).toHaveText(['1 stroke', '1 stroke'])
    await button(page, 'Back to online lobby').click()
    await expect(button(page, 'Create room')).toBeEnabled()
    await expect(friend.locator('.club-result h1')).toHaveText('Tie')
    await button(friend, 'Back to online lobby').click()
    await expect(button(friend, 'Create room')).toBeEnabled()
    expect(errors).toEqual([])
  } finally {
    await friend.close()
  }
})

test('practice is interrupted when a random opponent joins, even during pause', async ({
  page,
  browser,
  baseURL,
}) => {
  localQueue(baseURL)
  const errors: string[] = []
  const other = await browser.newPage({ baseURL, viewport: { width: 640, height: 440 } })
  try {
    await player(page, './play/?online', 'Pia', errors)
    await player(other, './play/?online', 'Bo', errors)
    await button(page, 'Find an opponent').click()
    await expect(other.locator('.club-presence')).toContainText('1 in the 1v1 queue')
    await button(page, 'Practise while waiting').click()
    await expect(page.locator('.club-turn')).toContainText('Practice')
    await page.getByRole('slider').fill('180')
    await page.locator('.dial button.primary').click()
    await expect(page.getByTestId('strokes')).toHaveText('1')
    await button(page, 'Pause').click()
    await button(other, 'Find an opponent').click()
    await expect(page.getByRole('alert')).toContainText('Opponent found!')
    await expect(page.locator('.club-turn')).toContainText('Your turn')
    await expect(other.locator('.club-turn')).toContainText('Pia')
    await expect(page.getByTestId('strokes')).toHaveText('0')
    await expect(page.locator('.course-title b')).toHaveText(
      await other.locator('.course-title b').innerText(),
    )
    await noSave(page)
    await button(other, 'Live scores').click()
    await button(other, 'Leave match').click()
    await expect(page.locator('.club-avatars')).toBeVisible()
    expect(errors).toEqual([])
  } finally {
    await other.close()
  }
})

test('a late practice download cannot replace a live match or reopen a cancelled game', async ({
  page,
  browser,
  baseURL,
}) => {
  localQueue(baseURL)
  const errors: string[] = []
  const other = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 } })
  let release!: () => void
  const blocked = new Promise<void>((resolve) => {
    release = resolve
  })
  try {
    await player(page, './play/?online', 'Elin', errors)
    await player(other, './play/?online', 'Ali', errors)
    // Hold the original practice request until the room is closed. No
    // artificial game clock or assumptions about GPU speed are needed.
    const holes = '**/holes/*.ngputt.json'
    await page.route(holes, async (route) => {
      await blocked
      await route.continue()
    })
    await other.route(holes, async (route) => {
      await blocked
      await route.continue()
    })
    await button(page, 'Find an opponent').click()
    await expect(other.locator('.club-presence')).toContainText('1 in the 1v1 queue')
    const request = page.waitForRequest('**/holes/krabi.ngputt.json')
    await button(page, 'Practise while waiting').click()
    await request
    await button(other, 'Find an opponent').click()
    await expect(page.getByRole('alert')).toContainText('Opponent found!')
    await button(page, 'Leave match').click()
    await expect(page.locator('.club-avatars')).toBeVisible()
    await expect(other.locator('.club-avatars')).toBeVisible()
    const received = page.waitForResponse('**/holes/krabi.ngputt.json')
    release()
    expect((await received).ok()).toBe(true)
    await expect(page.locator('.club-presence')).toContainText('0 in the 1v1 queue')
    await button(page, 'Create room').click()
    await expect(page.locator('.club-room-code')).toBeVisible()
    await expect(page.locator('.club-turn')).toHaveCount(0)
    await button(page, 'Leave room').click()
    await noSave(page)
    expect(errors).toEqual([])
  } finally {
    release()
    await other.close()
  }
})
