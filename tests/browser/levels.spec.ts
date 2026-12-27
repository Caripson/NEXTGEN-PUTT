import { test, expect } from '@playwright/test'
import { begin, button, pull } from './flows'
import { levels, type Round } from '../../src/rules/match'
import type { Job, Reply } from '../../src/ai/worker'

test('Eight players finish one hole together and all six worker profiles play the shots they planned', async ({
  page,
}, info) => {
  test.setTimeout(420000)
  await page.setViewportSize({ width: 980, height: 642 })
  // Observe the browser interfaces only. Keep the normal worker, timings and storage writes intact.
  await page.addInitScript(() => {
    const requests: Job[] = []
    const replies: Reply[] = []
    const commands: Round[] = []
    const post = Worker.prototype.postMessage
    Worker.prototype.postMessage = new Proxy(post, {
      apply(target, self, args) {
        const job: Job = args[0]
        requests.push(structuredClone(job))
        self.addEventListener('message', (event: MessageEvent<Reply>) => replies.push(event.data), {
          once: true,
        })
        return Reflect.apply(target, self, args)
      },
    })
    const save = Storage.prototype.setItem
    Storage.prototype.setItem = new Proxy(save, {
      apply(target, self, args) {
        if (args[0] === 'ngputt.match.v1.group') {
          const r: Round | undefined = JSON.parse(args[1]).round
          if (r?.pending) commands.push(r)
        }
        return Reflect.apply(target, self, args)
      },
    })
    Reflect.set(window, 'putts', { requests, replies, commands })
  })
  const errors = await begin(page)
  await button(page, 'Local Match').click()
  for (let i = 0; i < 6; i++) await button(page, 'Add player').click()
  for (const [i, level] of levels.entries())
    await page.getByLabel('Difficulty ' + (i + 2)).selectOption(level)
  await button(page, 'Start match').click()
  await pull(page, 0.574)
  const speed = page.locator('.fast-cpu')
  await expect(speed).toHaveAttribute('aria-pressed', 'false')
  const bounds = await speed.boundingBox()
  await speed.click()
  await expect(speed).toHaveAttribute('aria-pressed', 'true')
  await expect(speed).toHaveAccessibleName('Normal speed')
  await expect.poll(() => speed.boundingBox()).toEqual(bounds)
  await expect(button(page, "I'm ready")).toBeVisible({ timeout: 135000 })
  await expect(page.getByRole('heading', { name: 'Player 8' })).toBeVisible()
  await button(page, "I'm ready").click()
  await pull(page, 0.574)
  await expect(page.locator('.scoreboard tbody tr')).toHaveCount(8, { timeout: 145000 })
  await expect
    .poll(() => page.locator('.table-scroll').evaluate((el) => el.scrollHeight - el.clientHeight))
    .toBeLessThanOrEqual(1)
  await page.screenshot({
    path: info.outputPath('score-eight.jpg'),
    animations: 'disabled',
    quality: 92,
  })
  const { requests, replies, commands } = await page.evaluate(
    () => Reflect.get(window, 'putts') as { requests: Job[]; replies: Reply[]; commands: Round[] },
  )
  const cpu = commands.filter((r) => r.players[r.turn].cpu)
  expect(commands.slice(0, 8).map((r) => r.turn)).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
  expect(new Set(commands.slice(0, 8).map((r) => r.pending!.seed)).size).toBe(1)
  expect(requests.slice(0, 6).map((job) => job.request.level)).toEqual(levels)
  expect(requests).toHaveLength(cpu.length)
  expect(replies).toHaveLength(cpu.length)
  for (const [i, r] of cpu.entries()) {
    const { request, token } = requests[i]
    const { pending } = r
    expect(replies[i].token).toBe(token)
    expect(replies[i].result?.shot).toEqual(pending?.shot)
    expect(request.ball).toEqual(pending?.from)
    expect(request.seed).toBe(pending?.seed)
    expect(request.person).toBe(r.turn)
    expect(pending!.shot.tick).toBeGreaterThanOrEqual(request.earliest)
    expect(request.level).toBe(r.players[r.turn].cpu)
  }
  expect(errors).toEqual([])
})
