import { expect, test, type Page } from '@playwright/test'
import jsQR from 'jsqr'
import { consentKey, settingsKey } from '../../src/storage/consent'
import { colors } from '../../src/rules/styles'

async function player(
  page: Page,
  path: string,
  name: string,
  errors: string[],
  reduced = true,
  language: 'en' | 'sv' = 'en',
) {
  page.on('pageerror', (err) => errors.push(err.message))
  await page.addInitScript(
    ({ consentKey, settingsKey, reduced, language }) => {
      localStorage.setItem(consentKey, JSON.stringify({ preferences: true, history: true }))
      localStorage.setItem(
        settingsKey,
        JSON.stringify({
          language,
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
    { consentKey, settingsKey, reduced, language },
  )
  await page.goto(path, { waitUntil: 'domcontentloaded', timeout: 85000 })
  await expect(page.locator('.club-presence.connected')).toBeVisible()
  await expect(page.locator('.club-avatars button')).toHaveCount(10)
  await page.getByLabel(language === 'sv' ? 'Spelarnamn' : 'Display name').fill(name)
}
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const ivory = 'rgb(255, 250, 240)'
const coral = 'rgb(255, 87, 77)'
const sky = 'rgb(93, 211, 255)'
const activeBall = (page: Page) => page.locator('.club-turn .mini-ball')
async function chooseBall(page: Page, color: string) {
  await button(page, 'Choose ball').click()
  await button(page, color).click()
  await button(page, 'Done').click()
  await expect(button(page, 'Choose ball')).toHaveAccessibleDescription(color)
}

test('online ball and mascot are optional preferences and the preview shows the selected ink', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 760 })
  const enter = async () => {
    await page.goto('./play/?online')
    await expect(button(page, 'Choose ball')).toBeVisible()
  }
  await enter()
  const pick = button(page, 'Choose ball')
  await expect(pick).toHaveAccessibleDescription('Ivory')
  await page.getByLabel('Display name').fill('Rita')
  await button(page, 'Choose an avatar').click()
  await button(page, 'Frog').click()
  await pick.click()
  const palette = page.getByRole('group', { name: 'Colour' })
  await expect(palette.getByRole('button')).toHaveCount(colors.length)
  for (const viewport of [
    { width: 320, height: 568 },
    { width: 568, height: 320 },
  ]) {
    await page.setViewportSize(viewport)
    await expect(palette).toBeInViewport({ ratio: 1 })
    await expect(button(page, 'Done')).toBeInViewport({ ratio: 1 })
    await expect(button(page, 'Close')).toBeInViewport({ ratio: 1 })
  }
  await button(page, 'Coral').click()
  const canvas = page.locator('canvas.ball-preview')
  const redMinusGreen = (y: number) =>
    canvas.evaluate((node: HTMLCanvasElement, y) => {
      const sample = node
        .getContext('2d')!
        .getImageData(node.width / 2 - 5, node.height * y - 5, 10, 10).data
      let total = 0
      for (let i = 0; i < sample.length; i += 4) total += sample[i] - sample[i + 1]
      return total / 100
    }, y)
  await expect.poll(() => redMinusGreen(0.74)).toBeGreaterThan(50)
  await expect.poll(() => redMinusGreen(0.5)).toBeLessThan(-5)
  await canvas.press('ArrowDown')
  await canvas.press('ArrowDown')
  await expect.poll(() => redMinusGreen(0.5)).toBeGreaterThan(50)
  await page.keyboard.press('Escape')
  await expect(pick).toBeFocused()
  await expect(pick).toHaveAccessibleDescription('Coral')
  // Avatar IDs above one must also survive the settings range checks.
  await enter()
  await button(page, 'Choose an avatar').click()
  await expect(button(page, 'Frog')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Fox').click()
  await enter()
  await expect(page.getByLabel('Display name')).toHaveValue('')
  await expect(pick).toHaveAccessibleDescription('Coral')
  await pick.click()
  await expect(button(page, 'Coral')).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => redMinusGreen(0.5)).toBeGreaterThan(5)
  await button(page, 'Done').click()
  const saved = await page.evaluate((key) => localStorage.getItem(key)!, settingsKey)
  expect(saved).not.toContain('Rita')
  expect(JSON.parse(saved)).toMatchObject({ onlineColor: colors[1], onlineAvatar: 1 })
})

test('declining preferences keeps an online ball for the visit and writes no player settings', async ({
  page,
}) => {
  await page.addInitScript((key) => {
    localStorage.setItem(key, JSON.stringify({ preferences: false, history: false }))
  }, consentKey)
  await page.goto('./play/?online')
  await chooseBall(page, 'Sky')
  await button(page, 'Main menu').click()
  await button(page, 'Play online').click()
  await expect(button(page, 'Choose ball')).toHaveAccessibleDescription('Sky')
  expect(await page.evaluate((key) => localStorage.getItem(key), settingsKey)).toBeNull()
  await page.goto('./play/?online')
  await expect(button(page, 'Choose ball')).toHaveAccessibleDescription('Ivory')
})
async function leaveMatch(page: Page) {
  await button(page, 'Leave match').click()
  await expect(page.getByRole('alertdialog')).toBeVisible()
  await expect(button(page, 'Stay here')).toBeFocused()
  await button(page, 'Leave').click()
}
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
test('on a phone, all ways to play and errors next to the relevant field stay visible', async ({
  page,
  baseURL,
}) => {
  localQueue(baseURL)
  const errors: string[] = []
  await page.setViewportSize({ width: 390, height: 760 })
  await player(page, './play/?online', '', errors)
  for (const viewport of [
    { width: 390, height: 760 },
    { width: 844, height: 390 },
    { width: 375, height: 667 },
    { width: 568, height: 320 },
    { width: 320, height: 568 },
  ]) {
    await page.setViewportSize(viewport)
    for (const label of ['Find an opponent', 'Create room', 'Join room'])
      await expect(button(page, label)).toBeInViewport({ ratio: 1 })
  }
  await button(page, 'Create room').click()
  await expect(page.getByLabel('Display name')).toBeFocused()
  await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 })
  await page.setViewportSize({ width: 320, height: 270 })
  await page.getByLabel('Display name').fill(' ')
  for (const action of ['Create room', 'Find an opponent']) {
    await button(page, action).click()
    await expect(page.getByLabel('Display name')).toBeFocused()
    await expect(page.getByLabel('Display name')).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 })
  }
  await page.setViewportSize({ width: 320, height: 568 })
  await page.getByLabel('Display name').fill('Maja')
  const code = page.getByLabel('Room code')
  await code.fill('OQAB12')
  await expect(button(page, 'Join room')).toBeDisabled()
  await expect(page.getByRole('alert')).toContainText('I, O, 0 or 1')
  await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 })
  await code.fill('ABCDEF')
  await button(page, 'Join room').click()
  await expect(page.getByRole('alert')).toContainText('Room not found')
  await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 })
  await expect(code).toBeFocused()
  await code.fill('')
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(errors).toEqual([])
})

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
    await expect(button(friend, 'Find an opponent')).toHaveCount(0)
    await expect(button(friend, 'Join room')).toBeInViewport({ ratio: 1 })
    await button(friend, 'Choose an avatar').click()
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
    // Both kept the default. Each device reserves ivory for its own golfer.
    await expect(activeBall(page)).toHaveCSS('background-color', ivory)
    await expect(activeBall(friend)).toHaveCSS('background-color', coral)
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
    await expect(activeBall(friend)).toHaveCSS('background-color', ivory)
    await expect(activeBall(page)).toHaveCSS('background-color', coral)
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
      await expect(current.locator('.mini-ball')).toHaveCSS(
        'background-color',
        client === page ? ivory : coral,
      )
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
    await expect(friend.getByRole('alertdialog')).toBeVisible()
    await friend.keyboard.press('Escape')
    await expect(friend.getByRole('alertdialog')).toHaveCount(0)
    await expect(friend.getByRole('dialog')).toBeVisible()
    await leaveMatch(friend)
    await expect(page.getByRole('alert')).toContainText('other player left')
    expect(errors).toEqual([])
  } finally {
    await friend.close()
  }
})

test('a private duel records the result, plays it back and requires both players to accept nine holes', async ({
  page,
  browser,
  baseURL,
}) => {
  const errors: string[] = []
  const friend = await browser.newPage({ baseURL, viewport: { width: 720, height: 465 } })
  try {
    await player(page, './play/?online', 'Liv', errors)
    await chooseBall(page, 'Sky')
    await button(page, 'Create room').click()
    const code = await page.locator('.club-room-code b').innerText()
    await player(friend, './play/?online', 'Noah', errors)
    await chooseBall(friend, 'Coral')
    await friend.getByLabel('Room code').fill(code.toLowerCase())
    await button(friend, 'Join room').click()
    await button(page, 'Start match').click()
    await expect(page.locator('.club-turn')).toContainText('Your turn')
    for (const device of [page, friend])
      await expect(activeBall(device)).toHaveCSS('background-color', sky)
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
    // Liv holes out. Noah takes one short putt and then finishes.
    for (const [client, power] of [
      [page, 630],
      [friend, 20],
      [friend, 630],
    ] as const) {
      await expect(client.locator('.club-turn')).toContainText('Your turn')
      await client.evaluate(() => window.dispatchEvent(new Event('blur')))
      await expect(client.locator('.club-turn')).toContainText('Your turn')
      await client.getByRole('slider').fill(String(power))
      await client.locator('.dial button.primary').click()
      if (power === 20) await expect(client.getByTestId('strokes')).toHaveText('1')
    }
    for (const client of [page, friend]) {
      await expect(client.locator('.club-result h1')).toHaveText('Liv wins')
      await expect(client.locator('.club-result li span')).toHaveText(['1 stroke', '2 strokes'])
      await expect(button(client, 'Watch replay')).toBeVisible()
      await noSave(client)
    }
    await expect(button(friend, '9 holes')).toHaveCount(0)
    await expect(button(page, 'Congrats!')).toHaveCount(0)
    await button(friend, 'Congrats!').click()
    await expect(page.locator('.club-celebrate')).toContainText('Congrats!')
    await expect(button(friend, 'Applause')).toBeDisabled()
    await button(friend, 'Hide reactions').click()
    await button(page, 'Applause').click()
    await expect(friend.locator('.club-celebrate')).toHaveCount(0)
    await button(friend, 'Show reactions').click()
    await expect(friend.locator('.club-celebrate')).toContainText('applauds')
    // The local replay never changes either player's vote.
    await button(page, 'Watch replay').click()
    await expect(page.locator('.watch-title')).toContainText('Shot 3 / 3')
    await expect(page.locator('.watch-title b')).toHaveText('Noah')
    await expect(button(page, 'Play again')).toBeVisible()
    await button(page, 'Close').click()
    await expect(page.locator('.club-result h1')).toHaveText('Liv wins')
    await button(page, '9 holes').click()
    await expect(button(friend, 'Yes, play 9 holes')).toHaveCount(0)
    await button(page, 'Yes, play 9 holes').click()
    await expect(button(friend, 'Yes, play 9 holes')).toBeVisible()
    await expect(button(page, 'Watch replay')).toBeDisabled()
    await button(friend, 'Yes, play 9 holes').click()
    await expect(friend.locator('.club-turn')).toContainText('Your turn')
    await expect(page.locator('.club-turn')).toContainText('Noah')
    for (const device of [page, friend])
      await expect(activeBall(device)).toHaveCSS('background-color', coral)
    await expect(page.locator('.course-title b')).toHaveText('The Bank Shot')
    await expect(page.locator('.club-hole')).toHaveText('1/9')
    await button(page, 'Scorecard').click()
    await expect(page.getByRole('table').locator('tbody td:last-child')).toHaveText(['–', '–'])
    await expect(page.locator('.club-result li span')).toHaveText(['0 strokes', '0 strokes'])
    await expect(page.locator('.club-cheers')).toHaveCount(0)
    await leaveMatch(page)
    await expect(button(page, 'Create room')).toBeEnabled()
    await expect(friend.getByRole('alert')).toContainText('other player left')
    expect(errors).toEqual([])
  } finally {
    await friend.close()
  }
})

test('a bilingual private tie automatically opens a new playoff without a rematch vote', async ({
  page,
  browser,
  baseURL,
}) => {
  const friend = await browser.newPage({ baseURL, viewport: { width: 390, height: 760 } })
  const errors: string[] = []
  try {
    await player(page, './play/?online', 'Liv', errors)
    await button(page, 'Create room').click()
    await player(
      friend,
      await page.getByLabel('Invitation link').inputValue(),
      'Erik',
      errors,
      true,
      'sv',
    )
    await button(friend, 'Gå med').click()
    await button(page, 'Start match').click()
    for (const client of [page, friend]) {
      await expect(client.locator('.club-turn')).toHaveAttribute('data-status', 'turn')
      await client.getByRole('slider').fill('630')
      await client.locator('.dial button.primary').click()
    }
    await expect(page.locator('.club-result h1')).toHaveText('Tie')
    await expect(friend.locator('.club-result h1')).toHaveText('Oavgjort')
    await expect(page.locator('.next-photo')).toContainText('Playoff 1')
    await expect(friend.locator('.next-photo')).toContainText('Särspel 1')
    await expect(friend.locator('.club-rematch')).toHaveCount(0)
    // Do not touch the continue button on either device.
    await expect(friend.locator('.club-turn')).toContainText('Din tur')
    await expect(page.locator('.club-turn')).toContainText('Waiting for')
    for (const client of [page, friend]) {
      await expect(client.locator('.course-title b')).toHaveText('The Bank Shot')
      await expect(client.getByTestId('strokes')).toHaveText('0')
    }
    await button(page, 'Live scores').click()
    await leaveMatch(page)
    await expect(button(friend, 'Skapa rum')).toBeEnabled()
    expect(errors).toEqual([])
  } finally {
    await friend.close()
  }
})

test('an eighteen-hole room shares its length, scores and both halves of the card on a phone', async ({
  page,
  browser,
  baseURL,
}) => {
  const friend = await browser.newPage({ baseURL, viewport: { width: 320, height: 568 } })
  const errors: string[] = []
  try {
    const longName = 'MaximilianRosendal'
    await player(page, './play/?online', longName, errors)
    await button(page, '18 holes').click()
    await expect(page.getByLabel('Choose a hole')).toHaveCount(0)
    await button(page, 'Create room').click()
    await player(friend, await page.getByLabel('Invitation link').inputValue(), 'Alex', errors)
    await button(friend, 'Join room').click()
    for (const client of [page, friend])
      await expect(client.locator('.club-round')).toContainText('18 holes')
    await button(page, 'Start match').click()
    await expect(friend.locator('.club-turn')).toHaveAttribute('data-status', 'waitingFor')
    await button(friend, 'Pause').click()
    await button(friend, 'Scorecard').click()
    await button(friend, '10–18').click()
    const nameCell = friend.getByRole('rowheader', { name: longName })
    await expect(nameCell).toHaveCSS('overflow', 'hidden')
    await expect(nameCell).toHaveCSS('text-overflow', 'ellipsis')
    await expect(nameCell).toHaveAttribute('title', longName)
    await expect(friend.locator('thead th').nth(1)).toHaveText('10')
    await expect(button(friend, 'Close')).toBeInViewport({ ratio: 1 })
    await page.getByRole('slider').fill('630')
    await page.locator('.dial button.primary').click()
    await expect(friend.locator('.club-result li[aria-current] b')).toHaveText('Alex')
    await button(friend, 'Close').click()
    await expect(friend.getByRole('heading', { name: 'Your turn' })).toBeVisible()
    await button(friend, 'Resume').click()
    // The host keeps the game menu and scorecard open during the last putt.
    // Both clients must still see the result and continue without intervention.
    await button(page, 'Pause').click()
    await button(page, 'Scorecard').click()
    await friend.getByRole('slider').fill('630')
    await friend.locator('.dial button.primary').click()
    await expect(page.locator('.club-series table tbody td:last-child')).toHaveText(['1', '1'])
    await expect(friend.locator('.club-series table tbody td:last-child')).toHaveText(['1', '1'])
    await expect(page.locator('.next-photo')).toContainText('Hole 2/18')
    await expect(friend.locator('.club-turn')).toHaveAttribute('data-status', 'turn')
    await button(friend, 'Pause').click()
    await button(friend, 'Scorecard').click()
    await expect(friend.locator('.club-card-note')).toContainText('After 1 hole')
    await button(friend, 'Close').click()
    await button(friend, 'Resume').click()
    await expect(page.locator('.club-hole')).toHaveText('2/18')
    await button(page, 'Scorecard').click()
    await expect(page.locator('.club-live table tbody td:first-of-type')).toHaveText(['1', '1'])
    await leaveMatch(page)
    await expect(button(friend, 'Create room')).toBeEnabled()
    expect(errors).toEqual([])
  } finally {
    await friend.close()
  }
})

test('duplicate nicknames stay distinct even if a third player types a seat number', async ({
  page,
  browser,
  baseURL,
}) => {
  const friend = await browser.newPage({ baseURL, viewport: { width: 320, height: 568 } })
  const third = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 } })
  const errors: string[] = []
  try {
    await player(page, './play/?online', 'Maja', errors)
    await button(page, '9 holes').click()
    await button(page, 'Create room').click()
    await player(friend, await page.getByLabel('Invitation link').inputValue(), 'Maja', errors)
    await expect(button(friend, 'Join room')).toBeInViewport({ ratio: 1 })
    await button(friend, 'Join room').click()
    await expect(page.locator('.club-roster li b')).toHaveText(['1 · Maja', '2 · Maja'])
    await player(third, await page.getByLabel('Invitation link').inputValue(), '1 · Maja', errors)
    await button(third, 'Join room').click()
    const names = ['1 · Maja', '2 · Maja', '3 · 1 · Maja']
    await expect(page.locator('.club-roster li b')).toHaveText(names)
    await button(page, 'Start match').click()
    await expect(friend.locator('.club-turn')).toContainText('1 · Maja')
    await button(friend, 'Scorecard').click()
    await expect(friend.locator('tbody th')).toHaveText(names)
    await leaveMatch(friend)
    await expect(friend.getByLabel('Display name')).toHaveValue('Maja')
    expect(errors).toEqual([])
  } finally {
    await third.close()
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
    await chooseBall(page, 'Coral')
    await button(page, 'Find an opponent').click()
    await expect(other.locator('.club-presence')).toContainText('1 in the 1v1 queue')
    await button(page, 'Practise while waiting').click()
    await expect(page.locator('.club-turn')).toContainText('Practice')
    await expect(activeBall(page)).toHaveCSS('background-color', coral)
    await page.getByRole('slider').fill('180')
    await page.locator('.dial button.primary').click()
    await expect(page.getByTestId('strokes')).toHaveText('1')
    await button(page, 'Pause').click()
    await button(other, 'Find an opponent').click()
    await expect(page.getByRole('alert')).toContainText('Opponent found!')
    await expect(page.locator('.club-turn')).toContainText('Your turn')
    await expect(other.locator('.club-turn')).toContainText('Pia')
    for (const device of [page, other])
      await expect(activeBall(device)).toHaveCSS('background-color', coral)
    await expect(page.getByTestId('strokes')).toHaveText('0')
    await expect(page.locator('.course-title b')).toHaveText(
      await other.locator('.course-title b').innerText(),
    )
    await noSave(page)
    await button(other, 'Live scores').click()
    await leaveMatch(other)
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
    await leaveMatch(page)
    await expect(page.locator('.club-avatars')).toBeVisible()
    await expect(button(other, 'Choose an avatar')).toBeVisible()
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
