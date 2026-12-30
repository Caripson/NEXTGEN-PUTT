import { test, expect, type Page } from '@playwright/test'
import { compile } from '../../src/course/geometry'
import { Recorder, type Clip } from '../../src/replay/timeline'
import { acceptTurn, commit, createRound, nextHole, settle } from '../../src/rules/match'
import { participant } from '../../src/rules/setup'
import { step } from '../../src/simulation/physics'
import { settingsKey } from '../../src/storage/consent'
import { original } from '../helpers'
import { button } from './flows'

test.use({ hasTouch: true, viewport: { width: 320, height: 568 } })

function recordedRound(multiple: boolean) {
  const holes = multiple ? [original('tylosand'), original('krabi')] : [original('tylosand')]
  let c = compile(holes[0])
  const players = [participant(0, 'Alva'), participant(1, 'Oskar')]
  const r = createRound('local', holes, players, c, 8053)
  const clips: Clip[] = []
  while (r.stage !== 'final') {
    if (r.stage === 'score') {
      c = compile(holes[r.index + 1])
      nextHole(r, c)
    }
    acceptTurn(r)
    const s = commit(r, c, { yaw: 0, power: r.index === 0 ? 0.63 : 0.22, tick: r.tick })!
    const tape = new Recorder(c, r, s, r.index + 1)
    while (s.outcome === 'moving') {
      step(c, s)
      tape.append(s)
    }
    const clip = tape.finish(s)
    settle(r, s, r.serial)
    clip.recorded = (multiple ? 2 : 1) * 1e9 + r.serial
    clip.completed = String(r.stage) === 'final'
    clip.favorite = r.serial === 2
    clips.push(clip)
  }
  return clips
}

async function setup(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(
    (key) =>
      localStorage.setItem(
        key,
        JSON.stringify({
          language: 'en',
          quality: 'low',
          resolution: '60',
          reduced: true,
          muted: true,
          tips: false,
          autoReplay: false,
        }),
      ),
    settingsKey,
  )
  await page.goto('./play/?replays')
  await expect(page.locator('.replay-library')).toBeVisible()
  const shots = recordedRound(true)
  expect(shots.length).toBeGreaterThan(5)
  const short = recordedRound(false)
  expect(short).toHaveLength(2)
  await page.evaluate(
    async (rows) => {
      await new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('nextgen-putt')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const db = open.result
          const write = db.transaction('replays', 'readwrite')
          write.oncomplete = () => {
            db.close()
            resolve()
          }
          write.onabort = () => reject(write.error)
          for (const row of rows) {
            const bytes = Uint8Array.from(atob(row.data), (v) => v.charCodeAt(0))
            write.objectStore('replays').put({ ...row, data: new Float32Array(bytes.buffer) })
          }
        }
      })
    },
    [...shots, ...short].map((c) => ({ ...c, data: Buffer.from(c.data.buffer).toString('base64') })),
  )
  await page.goto('./play/?replays')
  await expect(page.locator('.clip')).toHaveCount(shots.length)
  return { errors, count: shots.length }
}

async function reachable(page: Page) {
  const issues = await page
    .locator(
      '.replay-library .panel-heading button, .replay-library .choices button, .watch-actions button, .watch-controls button, .watch-controls input',
    )
    .evaluateAll((nodes) =>
      nodes.flatMap((node) => {
        const { x, y, width, height } = node.getBoundingClientRect()
        const hit = document.elementFromPoint(x + width / 2, y + height / 2)
        if (
          width >= 43.95 &&
          height >= 43.95 &&
          x >= -0.1 &&
          x + width <= innerWidth + 0.1 &&
          y >= -0.1 &&
          y + height <= innerHeight + 0.1 &&
          node.contains(hit)
        )
          return []
        return [{ name: node.getAttribute('aria-label') || node.textContent, x, y, width, height }]
      }),
    )
  expect(issues).toEqual([])
}

test('replays keep all mobile controls visible and play across holes in match order', async ({
  page,
}) => {
  test.setTimeout(360000)
  const { count, errors } = await setup(page)
  const list = page.locator('.clip-list')
  await expect(page.locator('.reel-chapter')).toHaveCount(2)
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [568, 320],
  ]) {
    await page.setViewportSize({ width, height })
    await list.evaluate((node) => {
      node.scrollTop = node.scrollHeight
    })
    await reachable(page)
    await button(page, 'Favourites').tap()
    await expect(page.locator('article.clip')).toHaveCount(2)
    await button(page, 'Matches').tap()
    await expect(page.locator('.reel-card')).toHaveCount(2)
    await button(page, 'Last round').tap()
    await expect(page.locator('.clip')).toHaveCount(count)
  }
  const title = page.locator('.watch-title')
  const second = page.locator('.reel-heading h3 button').nth(1)
  await second.tap()
  await expect(second).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('.clip')).toHaveCount(2)
  await page.getByRole('button', { name: /Play from this hole .*Last Light/ }).tap()
  await expect(title).toContainText('Shot 3 / ' + count)
  await button(page, 'Close').tap()
  await expect(second).toHaveAttribute('aria-expanded', 'false')
  await second.tap()
  await expect(page.locator('.clip')).toHaveCount(count)
  await button(page, 'Watch full match').tap()
  await expect(title).toContainText('Shot 1 / ' + count)
  await button(page, 'Pause').tap()
  await reachable(page)
  await expect(button(page, 'Previous shot')).toBeDisabled()
  await button(page, 'Next shot').tap()
  await expect(title).toContainText('Oskar')
  await expect(button(page, 'Play')).toBeVisible()
  await button(page, 'Previous shot').tap()
  await expect(title).toContainText('Alva')
  await page.setViewportSize({ width: 320, height: 568 })
  await reachable(page)
  await button(page, 'Slow motion').tap()
  await button(page, 'Next shot').tap()
  await expect(button(page, 'Slow motion')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Slow motion').tap()
  await button(page, 'Play').tap()
  await expect(title).toContainText('Shot 3 / ' + count, { timeout: 85000 })
  await expect(title).toContainText('Last Light')
  await button(page, 'Close').tap()
  await button(page, 'Matches').tap()
  await page.locator('.reel-card').last().tap()
  await button(page, 'Watch full match').tap()
  await expect(title).toContainText('Shot 2 / 2')
  await expect(button(page, 'Play again')).toBeVisible()
  await button(page, 'Play again').tap()
  await expect(title).toContainText('Shot 1 / 2')
  await button(page, 'Close').tap()
  await expect(page.locator('.clip')).toHaveCount(2)
  await button(page, 'Back').tap()
  await expect(page.locator('.reel-card')).toHaveCount(2)
  expect(errors).toEqual([])
})
