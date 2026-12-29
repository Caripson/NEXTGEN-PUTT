import { test, expect, type Page, type TestInfo } from '@playwright/test'
import { compile } from '../../src/course/geometry'
import { simulate } from '../../src/simulation/physics'
import type { Round } from '../../src/rules/match'
import { menuLines } from '../menu'
import { tourSightlines } from '../framing'
import { begin, button, pull, strokes } from './flows'

const views = [
  [1280, 720],
  [390, 844],
  [844, 390],
  [820, 1180],
  [1180, 820],
  [320, 568],
  [568, 320],
] as const

/** Test hit areas as laid out, including the effect of responsive rules and stacked panels. */
async function inspect(page: Page, info: TestInfo, section: string, withImage = true) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  )
  const issues = await page.evaluate(() => {
    const problems: string[] = []
    for (const el of document.querySelectorAll<HTMLElement>(
      '.guide-link,button:not(:disabled),[data-ball-pull],input[type=range],select',
    )) {
      const r = el.getBoundingClientRect()
      if (r.width * r.height === 0) continue
      const label = el.getAttribute('aria-label') || el.innerText.slice(0, 20) || el.className
      const w = Math.round(r.width),
        h = Math.round(r.height)
      if (w < 44 || h < 44) problems.push(label + ' ' + w + ' × ' + h)
      const x = r.left + r.width / 2,
        y = r.top + r.height / 2
      if (r.top < -0.5 || r.bottom > innerHeight + 0.5 || r.left < -0.5 || r.right > innerWidth + 0.5)
        problems.push(label + ' outside viewport')
      const target = document.elementFromPoint(x, y)
      if (!el.contains(target))
        problems.push(
          label +
            ' covered by ' +
            (target?.closest('button')?.getAttribute('aria-label') ?? target?.tagName),
        )
    }
    const boxes = [
      ...document.querySelectorAll<HTMLElement>(
        '.fine,.dial,.help,.wind,.course-title,.home .brand-flag,.home .utilities > *,.home .menu-row.settings',
      ),
    ].map((e) => ({ name: e.className, r: e.getBoundingClientRect() }))
    boxes.forEach(({ name, r }, i) => {
      for (const { name: other, r: b } of boxes.slice(i + 1)) {
        if (
          Math.min(r.right, b.right) - Math.max(r.left, b.left) > 0.5 &&
          Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 0.5
        )
          problems.push(name + ' overlaps ' + other)
      }
    })
    return problems
  })
  if (section.startsWith('menu-') || section.startsWith('resume-')) {
    issues.push(...(await page.evaluate(menuLines)))
  }
  if (section.startsWith('play-') || section.startsWith('dial-')) {
    issues.push(...(await tourSightlines(page)))
  }
  if (withImage) await page.screenshot({ path: info.outputPath(section + '.jpg'), quality: 80 })
  expect.soft(issues, section).toEqual([])
}

test('Touch target matrix, rotation cancels, controls and saved menu fit both orientations', async ({
  page,
}, info) => {
  // One uninterrupted round, with 30 separate screenshots across orientations.
  // Leave time for the last resume screenshot on a software rasterizer.
  test.setTimeout(480000)
  const errors = await begin(page)
  await button(page, 'EN · Switch language to Swedish').tap()
  await expect(page.locator('html')).toHaveAttribute('lang', 'sv')
  await expect(button(page, 'Snabbspel')).toBeVisible()
  await button(page, 'SV · Byt språk till engelska').tap()
  for (const [width, height] of views) {
    await page.setViewportSize({ width, height })
    await inspect(page, info, 'menu-' + width)
  }
  await button(page, 'Quick Play').tap()
  await expect(page.locator('[data-ball-pull]')).toBeVisible()
  await page.waitForTimeout(900)
  const playViews = [...views, [320, 460], [390, 685], [414, 681]] as const
  for (const [width, height] of playViews) {
    await pull(page, 0.4, false)
    await expect(page.locator('.charging')).toBeVisible()
    await page.setViewportSize({ width, height })
    await expect(page.locator('.charging')).toHaveCount(0)
    await page.mouse.up()
    await expect(strokes(page)).toHaveText('0')
    await page.waitForTimeout(420)
    await inspect(page, info, 'play-' + width + 'x' + height)
  }
  await button(page, 'Pause').tap()
  await button(page, 'Settings').tap()
  await button(page, 'Controls').tap()
  await button(page, 'Power + button').tap()
  await button(page, 'Left').tap()
  await button(page, 'Close').tap()
  await button(page, 'Resume').tap()
  await expect(button(page, 'Putt')).toBeVisible()
  for (const [width, height] of playViews) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(360)
    await inspect(page, info, 'dial-' + width + 'x' + height)
  }
  const power = page.getByRole('slider', { name: 'Power' })
  await power.fill('1')
  await expect(button(page, 'Power −')).toBeDisabled()
  await expect(power).toHaveAttribute('aria-valuetext', '0.1%')
  await power.fill('1000')
  await expect(button(page, 'Power +')).toBeDisabled()
  await expect(power).toHaveAttribute('aria-valuetext', '100%')
  await power.fill('147')
  await power.press('ArrowRight')
  await expect(power).toHaveValue('148')
  await expect(power).toHaveAttribute('aria-valuetext', '14.8%')
  await button(page, 'Putt').tap()
  await expect(strokes(page)).toHaveText('1')
  await expect(button(page, 'Putt')).toBeVisible()
  await button(page, 'Pause').tap()
  await button(page, 'Main menu').tap()
  await expect(button(page, 'Continue round')).toBeVisible()
  for (const [width, height] of views) {
    await page.setViewportSize({ width, height })
    await inspect(page, info, 'resume-' + width, width <= 568)
  }
  expect(errors).toEqual([])
})

test('Keyboard aim, cancellable charge, single release, normal tab order and pause', async ({
  page,
  browserName,
}) => {
  const errors = await begin(page)
  await page.keyboard.press('Tab')
  // macOS WebKit reserves Tab for text controls unless Full Keyboard Access is enabled.
  const ring = page.locator('.utilities :focus-visible')
  const advance = browserName === 'webkit' && !(await ring.count()) ? 'Alt+Tab' : 'Tab'
  if (advance === 'Alt+Tab') await page.keyboard.press(advance)
  await expect(ring).toHaveCount(1, { timeout: 3000 })
  // The guide is an anchor. Some WebKit configurations only tab through buttons.
  if (browserName === 'chromium' || (await page.locator('.guide-link:focus-visible').count())) {
    await expect(page.getByRole('link', { name: 'Welcome and guide' })).toBeFocused()
    await expect(ring).toHaveCSS('outline-width', '3px')
    await page.keyboard.press(advance)
  }
  // A desktop whose engine enables fullscreen has one extra stop between
  // the guide and the speaker. Touch-only layouts omit it altogether.
  const fullscreen = button(page, 'Full screen')
  if (await fullscreen.isVisible()) {
    await expect(fullscreen).toBeFocused()
    await expect(fullscreen).toHaveCSS('outline-width', '3px')
    await page.keyboard.press(advance)
  }
  for (const name of ['Sound', 'EN · Switch language to Swedish', 'Cookie settings', 'Quick Play']) {
    await expect(button(page, name)).toBeFocused()
    await expect(page.locator('button:focus-visible')).toHaveCSS('outline-width', '3px')
    if (name !== 'Quick Play') await page.keyboard.press(advance)
  }
  await page.keyboard.press('Enter')
  await expect(strokes(page)).toHaveText('0')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.angle')).not.toHaveText('0.0°')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('c')
  await page.keyboard.press('r')
  await page.keyboard.down('Space')
  await expect(page.locator('.charging')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.keyboard.up('Space')
  await expect(strokes(page)).toHaveText('0')
  // Read the synchronous journal in the same event as the first release. A
  // delayed driver can hold the key long enough for a water penalty in Krabi.
  await page.evaluate(() => {
    window.addEventListener(
      'keyup',
      () => {
        const { round } = JSON.parse(localStorage.getItem('ngputt.match.v1.quick')!)
        Reflect.set(window, 'firstRelease', round)
      },
      { once: true },
    )
  })
  await page.keyboard.down('Space')
  await expect(page.locator('.charging')).toBeVisible()
  await page.waitForFunction(
    () => Number(document.querySelector('.charging')?.getAttribute('aria-valuenow')) > 5,
  )
  await page.keyboard.up('Space')
  await page.keyboard.up('Space')
  const saved = await page.evaluate(() => Reflect.get(window, 'firstRelease') as Round)
  expect(saved).toMatchObject({ stage: 'moving', serial: 1, pending: { serial: 1 } })
  expect(saved.seats[0].strokes).toBe(0)
  const { from, shot, seed } = saved.pending!
  const result = simulate(compile(saved.holes[0]), from, shot, seed)
  expect(['water', 'stopped']).toContain(result.outcome)
  const penalty = result.outcome === 'water'
  const expected = penalty ? from : result.ball
  console.log('Keyboard release', { shot, seed, outcome: result.outcome })
  await expect(page.locator('[data-ball-pull]')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(button(page, 'Resume')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(strokes(page)).toHaveText(penalty ? '2' : '1')
  const after = await page.evaluate(
    () => JSON.parse(localStorage.getItem('ngputt.match.v1.quick')!).round as Round,
  )
  expect(after).toMatchObject({ stage: 'ready', serial: 1 })
  expect(after.pending).toBeUndefined()
  expect(after.seats[0].strokes).toBe(penalty ? 2 : 1)
  for (const axis of ['x', 'y', 'z'] as const)
    expect(after.seats[0].ball[axis]).toBeCloseTo(expected[axis], 5)
  expect(errors).toEqual([])
})

test('A real second touch and touch cancellation during power each spend zero shots', async ({
  browserName,
  page,
}) => {
  test.skip(
    browserName !== 'chromium',
    'CDP touch injection is Chromium-specific. Both engines exercise pointer cancellation.',
  )
  await page.setViewportSize({ width: 390, height: 844 })
  const errors = await begin(page)
  await button(page, 'Quick Play').tap()
  const grip = page.locator('[data-ball-pull]')
  await expect(grip).toBeVisible()
  const cdp = await page.context().newCDPSession(page)
  for (const reason of ['second', 'cancel', 'zero']) {
    // A pinch may change the ball's projection. Start a fresh gesture on
    // the actual ball and stay inside the phone viewport even on a short tee.
    await grip.tap({ trial: true })
    const b = await grip.boundingBox()
    if (!b) throw Error('Missing power control')
    const start = { x: b.x + b.width / 2, y: b.y + b.height / 2, id: 0 }
    const moved = { ...start, y: Math.min(start.y + 120, 838) }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [moved] })
    await expect(page.locator('.charging')).toBeVisible()
    if (reason === 'second') {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [moved, { x: 190, y: 203, id: 1 }],
      })
    } else if (reason === 'zero') {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [start] })
    }
    await cdp.send('Input.dispatchTouchEvent', {
      type: reason === 'cancel' ? 'touchCancel' : 'touchEnd',
      touchPoints: [],
    })
    await expect(page.locator('.charging')).toHaveCount(0)
    await expect(strokes(page)).toHaveText('0')
  }
  await cdp.detach()
  expect(errors).toEqual([])
})
