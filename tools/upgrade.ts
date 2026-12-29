import { returningProfile } from './test-profile'
/** Exercise saves across the 1.0 entry point and the later /play/ layout.
 * Serve both unmodified static folders to a single isolated browser origin.
 * Do not provide fixtures for the saves. Create them in the previous UI. */
import { resolve, sep } from 'node:path'
import { access, readFile, mkdir, realpath } from 'node:fs/promises'
import { webkit, chromium, expect as browserExpect } from '@playwright/test'
import { button, strokes, pull } from '../tests/browser/flows'

const expect = browserExpect.configure({ timeout: 45000 })
const { ENGINE, CHROMIUM_BIN, PREVIOUS_ROOT } = process.env
if (!PREVIOUS_ROOT)
  throw Error('Set PREVIOUS_ROOT to an earlier unzipped root build, then run npm run test:upgrade')
const previous = await realpath(PREVIOUS_ROOT)
const next = await realpath(process.env.NGPUTT_BUILD ?? 'dist')
const nested = await access(resolve(previous, 'play/index.html')).then(
  () => true,
  () => false,
)
await Promise.all([
  realpath(resolve(previous, 'index.html')),
  realpath(resolve(next, 'play/index.html')),
])
const url = 'http://127.0.0.1:4189/'
const entry = nested ? url + 'play/' : url
for (const browser of ENGINE ? [ENGINE] : ['webkit', 'chromium']) {
  if (browser !== 'webkit' && browser !== 'chromium') throw Error('Use webkit or chromium')
  const dest = '.artifacts/upgrade-' + (nested ? 'play-' : 'root-') + browser
  await mkdir(dest, { recursive: true })
  const engine =
    browser === 'webkit'
      ? await webkit.launch()
      : await chromium.launch({
          executablePath: CHROMIUM_BIN,
          args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
        })
  try {
    let root = previous
    const page = await engine.newPage({
      viewport: { width: 1152, height: 740 },
      hasTouch: true,
      locale: 'en-GB',
      serviceWorkers: 'block',
    })
    page.setDefaultTimeout(75000)
    const issues: string[] = []
    page.on('pageerror', (err) => issues.push(err.message))
    await page.context().route('**/*', async (route) => {
      const address = new URL(route.request().url())
      const pathname = address.pathname
      try {
        if (address.origin !== new URL(url).origin) throw Error('Off-site resource')
        const file = await realpath(
          resolve(root, '.' + pathname + (pathname.endsWith('/') ? 'index.html' : '')),
        )
        if (!file.startsWith(root + sep)) throw Error('Not part of this build')
        await route.fulfill({ path: file, headers: { 'cache-control': 'no-store' } })
      } catch (e) {
        issues.push(pathname + ' ' + String(e))
        await route.abort()
      }
    })
    const click = async (name: string) => button(page, name).click()
    const snap = async (n: string) => page.screenshot({ path: dest + '/' + n + '.jpg', quality: 90 })
    console.log(browser, engine.version(), 'Upgrade from', entry, 'to', next)
    await page.addInitScript(returningProfile)
    await page.addInitScript(() => {
      if (!localStorage.getItem('ngputt.preferences.v1'))
        localStorage.setItem(
          'ngputt.preferences.v1',
          JSON.stringify({ quality: 'low', language: 'en', autoReplay: false }),
        )
    })
    // Older releases predate the ball grip. Exercise their original
    // controls when creating the journal, then use the current controls
    // after navigation. Keep legacy selectors out of the game itself.
    const previousPutt = async (power: number) => {
      if (await page.locator('[data-ball-pull]').count()) return pull(page, power)
      const box = await page.locator('[data-pull]').boundingBox()
      if (!box) throw Error('Previous release did not expose a shot control')
      const x = box.x + box.width / 2
      const y = box.y + 24
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x, y + 9 + (box.height - 57) * power ** (1 / 1.39), { steps: 3 })
      await page.mouse.up()
    }
    await page.goto(entry)
    await click('Course Studio')
    await page.locator('.tile').filter({ hasText: 'First putt' }).click()
    const name = page.getByLabel('Hole name')
    await name.fill('Old links')
    await name.press('Enter')
    await click('Environment')
    const wind = page.getByLabel('Wind', { exact: true })
    await wind.fill('1')
    await wind.press('Enter')
    await click('Playtest')
    await strokes(page).waitFor()
    await previousPutt(0.467)
    await page.locator('.compact').waitFor()
    await click('Back to Studio')
    await expect(page.locator('.proof-tag')).toContainText('Verified', { timeout: 20000 })
    const exportHole = async () => {
      const file = page.waitForEvent('download')
      await click('Export')
      const filename = await (await file).path()
      return JSON.parse(await readFile(filename, 'utf8')).holes[0]
    }
    const course = await exportHole()
    console.log('Original verified', course.name, course.id, course.revision)
    await click('Back')
    await page.goto(entry)
    await click('Local Match')
    await click('Delete 2')
    await click('Start match')
    await strokes(page).waitFor()
    await previousPutt(0.574)
    await click('Shot of the round')
    await click('Favourite')
    await expect(button(page, 'Favourite')).toHaveAttribute('aria-pressed', 'true')
    console.log('Original replay flag set')
    await click('Close')
    await expect(page.locator('.scoreboard')).toBeVisible()
    await page.reload()
    await click('Replays')
    await click('Favourites')
    console.log('Original after reload', await page.locator('.clip').count())
    await expect(page.locator('.clip')).toHaveCount(1)
    await click('Close')
    await click('Local Match')
    await click('Add player')
    await page.getByLabel('Difficulty 2').selectOption('Master')
    await page.getByLabel('Name 1').fill('Johan')
    await click('Start match')
    await strokes(page).waitFor()
    await previousPutt(0.574)
    await expect(strokes(page)).toHaveText('1')
    console.log('Original first shot committed, upgrade from same origin')
    root = next
    await page.reload()
    if (!nested) await page.locator('.launch .action').click()
    await click('Continue round')
    await page.locator('.fast-cpu').click()
    await click("I'm ready")
    await expect(strokes(page)).toHaveText('0')
    await pull(page, 0.574)
    const score = page.locator('.scoreboard tbody tr')
    await expect(score).toHaveCount(3, { timeout: 30000 })
    await expect(score.first()).toContainText('Johan')
    await expect(score.first().locator('td').first()).toHaveText('1')
    await page
      .locator('.scoreboard')
      .evaluate((el) => Promise.all(el.getAnimations().map((anim) => anim.finished)))
    await snap('score')
    console.log('Upgraded one recorded stroke', await score.allInnerTexts())
    await page.goto(url + 'play/')
    await click('Course Studio')
    // The library has already read IndexedDB. Check the saved proof here,
    // then wait for the new scene before checking the editor's proof label.
    const saved = page.locator('.tile').filter({ hasText: 'Old links' })
    await expect(saved.locator('.tile-summary small')).toContainText('Verified')
    await saved.locator('.tile-open').click()
    await page.locator('.edit-surface').waitFor()
    await expect(page.getByLabel('Hole name')).toHaveValue(course.name)
    await expect(page.locator('.proof-tag')).toContainText('Verified', { timeout: 10000 })
    await snap('editor')
    expect(await exportHole()).toEqual(course)
    console.log('Upgraded old verified copy identical')
    await page.goto(url + 'play/')
    await click('Replays')
    await click('Favourites')
    await expect(page.locator('.clip')).toHaveCount(1)
    await click('Watch replay')
    await page.locator('.cinema').waitFor()
    await click('Pause')
    await snap('replay')
    await click('Beat That Shot')
    await strokes(page).waitFor()
    await pull(page, 0.574)
    await expect(page.locator('.practice-summary h2')).toHaveText('Shot matched!', { timeout: 30000 })
    console.log('Upgraded replay matched')
    expect(issues).toEqual([])
  } finally {
    await engine.close()
  }
}
