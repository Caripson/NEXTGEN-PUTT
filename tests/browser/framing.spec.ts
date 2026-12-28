import { test, expect, type Page } from '@playwright/test'
import { defaults, envelope, part, type Hole } from '../../src/course/model'
import { writeCourse } from '../../src/course/format'
import { begin, button, strokes } from './flows'
import { paintedFrames, whiteAtGrip, levelRing } from '../ball-frame'

/** Inspect the pixels on Studio's transparent overlay. The tee disc and the
 * flag must render in the projected SVG AND stay reachable past live controls. */
async function markers(page: Page) {
  return page.locator('.edit-surface').evaluate(async (surface: SVGSVGElement) => {
    // Let the post-rotation viewport and camera reach the overlay before sampling.
    await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))
    const { width: w, height: h } = surface.getBoundingClientRect()
    const ratio = Math.min(2, window.devicePixelRatio || 1)
    const width = Math.round(w * ratio),
      height = Math.round(h * ratio)
    const copy = surface.cloneNode(true) as SVGSVGElement
    copy.setAttribute('viewBox', '0 0 ' + w + ' ' + h)
    copy.setAttribute('width', String(width))
    copy.setAttribute('height', String(height))
    const image = new Image()
    image.src =
      'data:image/svg+xml;charset=utf-8,' +
      encodeURIComponent(new XMLSerializer().serializeToString(copy))
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(image, 0, 0)
    const { data } = ctx.getImageData(0, 0, width, height)
    const result = { white: 0, red: 0, covered: 0, tee: [0, 0] }
    let flagX = 0,
      flagY = 0
    const white = (i: number) => data[i] === 255 && data[i + 1] === 248 && data[i + 2] === 228
    const r = Math.round(ratio * 4) * 4
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] !== 255) continue
      const x = (((i / 4) % width) + 0.5) / ratio
      const y = (Math.floor(i / 4 / width) + 0.5) / ratio
      if (white(i)) {
        result.white++
        if ([i - r, i + r, i - width * r, i + width * r].every(white)) result.tee = [x, y]
      } else if (data[i] === 255 && data[i + 1] === 89 && data[i + 2] === 72) {
        result.red++
        flagX += x
        flagY += y
      } else continue
      if (document.elementFromPoint(x, y) !== surface) result.covered++
    }
    return { ...result, flag: [flagX / result.red, flagY / result.red] }
  })
}

/** At this scale the fine lines fade. Measure both bright axes on the
 * composited image, sampling strips clear of the track and HTML panels. */
async function axis(page: Page) {
  // At 320 px a fitted lane's flag starts at y=118. Scan the bare
  // grid above the flag and to the right of the help icon. Keep the
  // horizontal probe on the other side of the projected track.
  const shot = await page.screenshot({ clip: { x: 50, y: 101, width: 180, height: 151 }, scale: 'css' })
  return page.evaluate(
    async (src) => {
      const image = new Image()
      image.src = src
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(image, 0, 0)
      const { data } = ctx.getImageData(0, 0, image.width, image.height)
      const green = (x: number, y: number) => data[4 * (y * image.width + x) + 1]
      const rows = Array.from({ length: 106 }, (_, y) => {
        let sum = 0
        for (let x = 0; x < 32; x++) sum += green(x, y + 34)
        return sum / 32
      })
      const columns = Array.from({ length: 74 }, (_, x) => {
        let sum = 0
        for (let y = 0; y < 10; y++) sum += green(x + 88, y)
        return sum / 10
      })
      const xPeak = Math.max(...columns),
        yPeak = Math.max(...rows)
      const contrastX = xPeak - Math.min(...columns),
        contrastY = yPeak - Math.min(...rows)
      return { x: columns.indexOf(xPeak) + 138, y: rows.indexOf(yPeak) + 135, contrastX, contrastY }
    },
    'data:image/png;base64,' + shot.toString('base64'),
  )
}

async function panCheck(page: Page) {
  const before = await markers(page),
    first = await axis(page)
  await page.screenshot({ path: test.info().outputPath('before-pan.png') })
  expect(first.contrastX).toBeGreaterThan(9)
  expect(first.contrastY).toBeGreaterThan(9)
  await button(page, 'Pan').tap()
  await page.mouse.move(95, 182)
  await page.mouse.down()
  await page.mouse.move(114, 200, { steps: 5 })
  await page.mouse.up()
  const released = Date.now()
  const after = await markers(page)
  for (const key of ['tee', 'flag'] as const) {
    expect(Math.abs(after[key][0] - before[key][0] - 19)).toBeLessThan(1.6)
    expect(Math.abs(after[key][1] - before[key][1] - 18)).toBeLessThan(1.6)
  }
  // A DOM paint can precede the composited WebGL image in software WebKit.
  // Read the displayed grid until it reaches the same translation, then
  // require another aligned capture. Keep the one-pixel tolerance per axis.
  const captures: { ms: number; dx: number; dy: number }[] = []
  let aligned = 0
  await expect
    .poll(
      async () => {
        const second = await axis(page)
        if (!captures.length) console.log('Grid and markers', { before, first, after, second })
        const dx = second.x - first.x,
          dy = second.y - first.y
        captures.push({ ms: Date.now() - released, dx, dy })
        if (
          second.contrastX > 9 &&
          second.contrastY > 9 &&
          Math.abs(dx - 19) < 2 &&
          Math.abs(dy - 18) < 2
        )
          aligned++
        else aligned = 0
        return aligned
      },
      { message: 'Both grid axes settle at the marker translation', intervals: [50, 100, 200, 300] },
    )
    .toBeGreaterThanOrEqual(2)
  console.log('Pan captures', JSON.stringify(captures))
  await button(page, 'Pan').tap()
  await button(page, 'Grid').tap()
  await expect
    .poll(async () => {
      const off = await axis(page)
      return Math.max(off.contrastX, off.contrastY)
    })
    .toBeLessThan(5)
  await button(page, 'Grid').tap()
  await button(page, 'Fit course').tap()
  await expect
    .poll(async () => {
      const fit = await axis(page)
      return (
        fit.contrastX > 9 &&
        fit.contrastY > 9 &&
        Math.abs(fit.x - first.x) < 2 &&
        Math.abs(fit.y - first.y) < 2
      )
    })
    .toBe(true)
}

test('A 128 m import fits between the phone panels with both markers exposed to touch', async ({
  page,
}, info) => {
  test.setTimeout(300000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const issues = await begin(page)
  const h: Hole = {
    name: 'North lane',
    id: 'north',
    revision: 1,
    par: 5,
    conditions: defaults('tylosand'),
    parts: [
      ...Array.from({ length: 8 }, (_, i) => ({
        ...part('straight', 'mat' + i, 0, 64 - i * 16),
        length: 16,
      })),
      part('tee', 'start', 0, 63),
      part('cup', 'end', 0, -63),
    ],
  }
  await page.setViewportSize({ width: 320, height: 568 })
  await button(page, 'Course Studio').tap()
  await page.locator('input[type=file]').setInputFiles({
    name: 'long.ngputt.json',
    mimeType: 'application/json',
    buffer: Buffer.from(writeCourse(envelope([h]))),
  })
  await expect(page.getByRole('status')).toContainText('Imported')
  await button(page, h.name).tap()
  await button(page, 'Snap').tap()
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    for (const mode of ['edit', 'inspect']) {
      if (mode === 'inspect') await button(page, '3D').tap()
      await button(page, 'Fit course').tap()
      await expect
        .poll(
          async () => {
            const { white, red, covered } = await markers(page)
            return { teeVisible: white > 120, flagVisible: red > 12, covered }
          },
          { message: mode + ' ' + width + '×' + height },
        )
        .toEqual({ teeVisible: true, flagVisible: true, covered: 0 })
      if (width === 320 && mode === 'edit') await panCheck(page)
      if (width === 320) await page.screenshot({ path: info.outputPath(mode + '.jpg'), quality: 88 })
    }
    await button(page, '3D').tap()
  }
  const {
    tee: [x, y],
  } = await markers(page)
  expect(x).toBeGreaterThan(0)
  expect(y).toBeGreaterThan(0)
  await page.touchscreen.tap(x, y)
  await button(page, 'Properties').tap()
  await expect(page.locator('.piece-title')).toContainText('Tee pad')
  await button(page, 'Playtest').tap()
  await expect(strokes(page)).toHaveText('0')
  for (const mode of ['overview', 'top']) {
    await button(page, 'Change camera').tap()
    const grip = page.locator('[data-ball-pull]')
    await expect(grip).toBeVisible()
    await page.evaluate(paintedFrames)
    const b = (await grip.boundingBox())!
    const x = b.x + b.width / 2
    const y = b.y + b.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    const reach = await page.locator('.grip-scale').evaluate((el) => el.getBoundingClientRect().height)
    await page.mouse.move(x, y + reach + 1)
    await expect(page.locator('.grip-value')).toHaveText('100%')
    await page.evaluate(paintedFrames)
    const photo = await page.screenshot({
      path: info.outputPath('pull-' + mode + '.jpg'),
      quality: 92,
      scale: 'css',
    })
    const white = await page.evaluate(whiteAtGrip, { image: photo.toString('base64'), x, y: y + reach })
    const diameter = await page
      .locator('.grip-gauge')
      .evaluate((el) => el.getBoundingClientRect().width)
    const ring = await page.evaluate(levelRing, { image: photo.toString('base64'), x, y, diameter })
    console.log(mode, { white, x, y, reach, ring })
    for (const n of Object.values(ring)) expect.soft(n, mode).toBeGreaterThan(6)
    expect.soft(white, mode).toBeGreaterThanOrEqual(0.6)
    await page.mouse.move(x, y)
    await page.mouse.up()
    await expect(strokes(page)).toHaveText('0')
  }
  expect(issues).toEqual([])
})
