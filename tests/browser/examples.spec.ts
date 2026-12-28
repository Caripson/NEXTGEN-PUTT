import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readCourse } from '../../src/course/format'
import { courseLink, openLink } from '../../src/storage/link'
import { envelope } from '../../src/course/model'
import { begin, button, strokes } from './flows'

const name = 'Norrskensbukten'
const slugs = ['norrskensbukten', 'pendelbron', 'lyktorna']
const titles = [name, 'Pendelbron', 'Lyktorna i Krabi']
const load = async (slug: string) =>
  readCourse(await readFile('docs/examples/' + slug + '.ngputt.json', 'utf8')).holes[0]

test('Choose Studio examples by picture. The shared copy and the local match use the selected order', async ({
  page,
  baseURL,
}, info) => {
  test.setTimeout(280000)
  const files: string[] = []
  page.on('request', (req) => {
    const route = new URL(req.url()).pathname
    if (route.includes('/examples/') && route.endsWith('.ngputt.json'))
      files.push(route.split('/').pop()!)
  })
  const errors = await begin(page)
  const tap = (label: string) => button(page, label).tap()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./#bonus')
  await page.getByRole('link', { name: 'Choose several holes' }).tap()
  await expect(button(page, 'Examples')).toHaveAttribute('aria-pressed', 'true')
  await expect(page).toHaveURL(new URL('play/', baseURL).href)
  const select = (title: string) => tap('Select hole ' + title)
  await tap('Select all')
  await expect(page.locator('.sample-choice[aria-pressed=true]')).toHaveCount(
    await page.locator('.sample-choice').count(),
  )
  await tap('Clear selection')
  await select(name)
  await select('Faraos vik')
  await select('Pendelbron')
  await select('Faraos vik')
  await select('Lyktorna i Krabi')
  await tap('Templates')
  await tap('Examples')
  await expect(page.locator('.sample-footer')).toContainText('3 holes · Par 10')
  for (const [i, title] of titles.entries()) {
    const pick = button(page, 'Select hole ' + title)
    await expect(pick).toHaveAttribute('aria-pressed', 'true')
    await expect(pick.locator('.sample-index')).toHaveText(String(i + 1))
  }
  for (const [width, height] of [
    [320, 568],
    [353, 670],
    [390, 844],
    [844, 328],
    [820, 1180],
    [1280, 720],
  ]) {
    await page.setViewportSize({ width, height })
    const errors = await page.locator('.library-panel').evaluate((panel) => {
      const outside: string[] = []
      for (const row of panel.querySelectorAll(
        '.example-tile,.library-grid,.tabs,.sample-choice,.sample-footer,.sample-index,button',
      )) {
        const box = row.getBoundingClientRect()
        const frame = row.parentElement!.getBoundingClientRect()
        const badSize =
          row.scrollWidth > row.clientWidth + 1 ||
          (row.tagName === 'BUTTON' && (box.width < 43.95 || box.height < 43.95))
        const cropped =
          row.classList.contains('sample-index') &&
          (box.x < frame.x - 1 ||
            box.right > frame.right + 1 ||
            box.y < frame.y - 1 ||
            box.bottom > frame.bottom + 1)
        if (badSize || cropped) outside.push(row.className + ' ' + row.textContent?.slice(0, 24))
      }
      return outside
    })
    expect(errors, width + '×' + height).toEqual([])
    if (width === 320 || width === 1280) {
      await button(page, 'Select hole ' + name).scrollIntoViewIfNeeded()
      await page.screenshot({ path: info.outputPath('samples-' + width + '.jpg') })
    }
  }
  expect(files).toEqual([])
  await tap('Share a link')
  const field = page.getByRole('textbox', { name: 'Course link' })
  await expect(field).toHaveValue(/#course=1/)
  expect([...files].sort()).toEqual(slugs.map((slug) => slug + '.ngputt.json').sort())
  const { holes } = await openLink(new URL(await field.inputValue()).hash)
  expect(holes.map((h) => h.name)).toEqual(titles)
  for (const [i, h] of holes.entries()) {
    const source = await load(slugs[i])
    expect(h.id).not.toBe(source.id)
    expect(h.parts).toEqual(source.parts)
    expect(h.conditions).toEqual(source.conditions)
  }
  await page.keyboard.press('Escape')
  await tap('Local Match')
  await expect(page.locator('.preview-entry')).toHaveText(
    titles.map((title, i) => String(i + 1) + '. ' + title),
  )
  await tap('Start match')
  await expect(strokes(page)).toHaveText('0')
  await expect(page.locator('.course-title b')).toContainText(name)
  const order = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('ngputt.match.v1.group')!).round.holes.map(
      (h: { name: string }) => h.name,
    ),
  )
  expect(order).toEqual(titles)
  expect(errors).toEqual([])
})

test('A damaged example can be retried. Leaving the tab cancels its request before any copy can be saved', async ({
  page,
}) => {
  const errors = await begin(page)
  const tap = (label: string) => button(page, label).tap()
  await tap('Course Studio')
  await tap('Examples')
  const source = await load('norrskensbukten')
  const target = '**/examples/norrskensbukten.ngputt.json'
  const edit = 'Remix ' + name
  await page.route(target, async (r) => r.fulfill({ json: { format: 'ngputt', version: 99 } }), {
    times: 1,
  })
  await tap(edit)
  await expect(page.getByRole('status')).toContainText('Try again')
  let release!: () => void
  const wait = new Promise<void>((ok) => {
    release = ok
  })
  await page.route(
    target,
    async (r) => {
      await wait
      await r.continue()
    },
    { times: 1 },
  )
  const request = page.waitForRequest(target)
  await tap(edit)
  await request
  await expect(button(page, edit)).toBeDisabled()
  await tap('My holes')
  release()
  await expect(page.locator('.tile-open')).toHaveCount(0)
  await tap('Examples')
  await tap(edit)
  await expect(page.locator('.studio-name input')).toHaveValue(name)
  const [copy] = await Promise.all([page.waitForEvent('download'), tap('Export')])
  const h = readCourse(await readFile(await copy.path(), 'utf8')).holes[0]
  expect(h.id).not.toBe(source.id)
  expect(h.parts).toEqual(source.parts)
  expect(h.conditions).toEqual(source.conditions)
  await tap('Back')
  await expect(page.locator('.tile-open')).toHaveCount(1)
  await tap('Examples')
  await tap('Play ' + name)
  await expect(page.locator('.course-title b')).toContainText(name)
  await expect(strokes(page)).toHaveText('0')
  expect(errors).toEqual([])
})

test('Keep the same first hole on the GPU from invitation through setup to tee-off', async ({
  page,
}) => {
  test.setTimeout(300000)
  const errors = await begin(page)
  const tap = (label: string) => button(page, label).tap()
  const file = envelope(await Promise.all(slugs.map(load)), 'A moonlit round')
  await page.goto(await courseLink(file, page.url()))
  const nav = page.locator('.invite-nav')
  await expect(nav).toContainText(name)
  await page.evaluate(() => {
    const gl = document.querySelector<HTMLCanvasElement>('#world')!.getContext('webgl2')!
    const remove = gl.deleteBuffer
    let calls = 0
    gl.deleteBuffer = (buffer) => {
      remove.call(gl, buffer)
      if (buffer) calls++
    }
    Reflect.set(window, 'releasedBuffers', () => calls)
  })
  const released = () => page.evaluate(() => Reflect.get(window, 'releasedBuffers')() as number)
  // Use a real course change in this browser as a control. The player's
  // ball and guide can release a small number of buffers on their own.
  await tap('Next')
  await expect(nav).toContainText(titles[1])
  await expect(button(page, 'Previous')).toBeEnabled()
  const full = await released()
  await tap('Previous')
  await expect(nav).toContainText(name)
  await expect(button(page, 'Set up local match')).toBeEnabled()
  const before = await released()
  await tap('Set up local match')
  await expect(page.locator('.preview-entry')).toHaveText(
    titles.map((title, i) => String(i + 1) + '. ' + title),
  )
  const setup = await released()
  await tap('Start match')
  await expect(strokes(page)).toHaveText('0')
  await expect(page.locator('.course-title b')).toContainText(name)
  const played = await released()
  console.log('World buffers deleted', {
    next: full,
    previous: before - full,
    setup: setup - before,
    play: played - setup,
  })
  expect(full).toBeGreaterThan(10)
  expect(before - full).toBeGreaterThan(10)
  expect(played - before).toBeLessThan(full / 10)
  expect(errors).toEqual([])
})
