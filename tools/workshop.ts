import { returningProfile } from './test-profile'
/** Recreate the Swedish walkthrough using only ordinary Studio commands.
 * Run against a static build. Images go to .artifacts until reviewed. */
import { chromium, webkit, expect as browserExpect } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { button } from '../tests/browser/flows'

const expect = browserExpect.configure({ timeout: 30000 })
const {
  GAME_URL = 'http://127.0.0.1:4187/',
  OUTPUT = '.artifacts/workshop',
  ENGINE = 'webkit',
  CHROMIUM_BIN,
  SOFTWARE_GL,
  ONLY,
} = process.env
const include = (key: string) => !ONLY || ONLY.split(',').includes(key)
await mkdir(OUTPUT, { recursive: true })
const engine =
  ENGINE === 'webkit'
    ? await webkit.launch()
    : await chromium.launch({
        executablePath: CHROMIUM_BIN,
        args: SOFTWARE_GL ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
      })
const phone = { width: 390, height: 844 },
  desktop = { width: 1240, height: 770 }
const p = await engine.newPage({
  locale: 'sv-SE',
  hasTouch: true,
  viewport: phone,
  reducedMotion: 'reduce',
})
p.setDefaultTimeout(75000)
const issues: string[] = []
p.on('pageerror', (err) => issues.push(err.message))
p.on('response', (r) => {
  if (r.status() >= 400) issues.push(r.status() + ' ' + r.url())
})
p.on('console', (m) => {
  if (m.type() === 'error') issues.push(m.text())
})
const tap = (name: string) => button(p, name).tap()
const open = async (id: string) => {
  await p.goto(new URL('play/?studio' + (id ? '=' + id : ''), GAME_URL).href)
  if (id) await p.locator('.edit-surface').waitFor()
  else await tap('Mallar')
}
const save = async (name: string) => {
  await p.waitForTimeout(740)
  await p.screenshot({ path: OUTPUT + '/' + name + '.jpg', quality: 94 })
  const lost = await p
    .locator('#world')
    .evaluate((el) => (el as HTMLCanvasElement).getContext('webgl2')?.isContextLost())
  if (lost || issues.length) throw Error('Capture failed ' + name + ' ' + issues.join('\n'))
  console.log(name)
}
const field = async (name: string, n: number) => {
  const el = p.getByRole('textbox', { name, exact: true })
  await el.fill(String(n))
  await el.press('Enter')
}
try {
  await p.addInitScript(returningProfile)
  await p.addInitScript(() =>
    localStorage.setItem(
      'ngputt.preferences.v1',
      JSON.stringify({
        quality: 'high',
        language: 'sv',
        tips: false,
        autoReplay: false,
        reduced: true,
      }),
    ),
  )
  if (include('lesson')) {
    await open('learn')
    await tap('Sätt start')
    await tap('Sätt punkt 2')
    await tap('Sätt kopp')
    await save('lesson-path')
    await tap('Bygg')
    await tap('Kanta banan')
    await expect(p.locator('.lesson').getByRole('status')).toContainText('+')
    await save('lesson-coast')
    await tap('Nästa')
    await tap('Grotta')
    await save('lesson-cave')
    await tap('Pendel')
    await save('lesson-pendulum')
    await tap('Provspela')
    await expect(p.getByTestId('strokes')).toHaveText('0')
    await save('lesson-play')
  }
  if (include('sketch')) {
    await open('')
    await p.locator('.tile').filter({ hasText: 'Tom bana' }).tap()
    await tap('Rita bana')
    await p.mouse.move(195, 630)
    await p.mouse.down()
    for (let i = 1; i <= 30; i++)
      await p.mouse.move(195 + 96 * Math.sin((i * Math.PI) / 15), 630 - (484 * i) / 30)
    await p.mouse.up()
    await expect(button(p, 'Bygg')).toBeEnabled()
    await save('freehand')
    await p.setViewportSize(desktop)
    await tap('Visa hela banan')
    await p.getByRole('switch', { name: 'Visa mitt streck' }).tap()
    await expect(p.locator('.pen-offset')).toContainText('cm')
    await save('sketch')
    await tap('Bygg')
    await save('studio')
  }
  await p.setViewportSize(desktop)
  if (include('pond')) {
    await open('lotusdammen')
    await tap('3D')
    await tap('Visa hela banan')
    await save('lotus')
    await p.keyboard.press('w')
    await save('sky')
  }
  if (include('map')) {
    await open('pendelbron')
    await tap('Hindertider')
    await p.locator('.drive-list').waitFor()
    await save('timing')
    await p.keyboard.press('Escape')
    await tap('Slaganalys')
    await field('Kraft', 56)
    await field('Riktning', -0.6)
    const status = p.locator('.draw-status')
    await expect(status).toContainText('I koppen!')
    await save('lab')
    await tap('Slagkarta')
    await p.getByLabel('Jämför', { exact: true }).selectOption('timing')
    await expect(p.locator('.spread-grid [data-band]')).toHaveCount(81)
    await expect(button(p, 'Spara tabell')).toBeEnabled()
    await expect(status).toContainText('I koppen!')
    await expect(p.locator('.spread-summary strong')).toHaveText('31 / 81')
    await save('shot-map')
    console.log('Pendelbron', await p.locator('.spread-summary strong').innerText())
  }
  expect(issues).toEqual([])
} catch (error) {
  console.error(
    (
      await p
        .locator('body')
        .innerText()
        .catch(() => '')
    ).slice(-600),
  )
  await p.screenshot({ path: OUTPUT + '/last.jpg', quality: 89 }).catch(() => {})
  throw error
} finally {
  await engine.close()
}
