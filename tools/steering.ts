import type { Page } from '@playwright/test'
import { deadZone } from '../src/input/pull'

/** One continuous drag, without changing the simulation or animation clock.
 * The initial press uses Playwright. Dispatch each move on the page to
 * avoid measuring the round trip from Playwright between frames. */
export async function steeringProbe(page: Page, frames: number) {
  const grip = page.locator('[data-ball-pull]')
  await grip.waitFor()
  await page.waitForTimeout(3200)
  const box = await grip.boundingBox()
  if (!box) throw Error('Could not locate the ball')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await grip.evaluate((el) => {
    el.addEventListener(
      'pointerdown',
      (event) => {
        const { pointerId: id, clientX: x, clientY: y } = event as PointerEvent
        el.setAttribute('data-press', JSON.stringify({ id, x, y }))
      },
      { once: true },
    )
  })
  await page.mouse.down()
  const results = []
  try {
    await grip.locator('.grip-scale').waitFor()
    const press = await grip.evaluate((el) => {
      const data = el.getAttribute('data-press')
      el.removeAttribute('data-press')
      if (!data) throw Error('Press did not reach the ball')
      return JSON.parse(data) as { id: number; x: number; y: number }
    })
    for (const action of ['hold', 'power', 'steer', 'both'] as const) {
      const result = await grip.evaluate(
        async (el, { action, press, frames, deadZone }) => {
          const { id, x, y } = press
          const world = document.querySelector<HTMLCanvasElement>('#world')!
          const start = [world.width, world.height],
            times: number[] = [],
            angle: number[] = [],
            power: number[] = []
          const scale = el.querySelector('.grip-scale')!
          const reach = parseFloat(getComputedStyle(scale).height)
          const sideways = action === 'steer' || action === 'both'
          const vertical = action === 'power' || action === 'both'
          const gl = world.getContext('webgl2')!
          const clear = gl.clear
          let painted = false,
            rendered = 0
          gl.clear = (mask) => {
            if (mask & gl.COLOR_BUFFER_BIT) painted = true
            clear.call(gl, mask)
          }
          try {
            for (let i = -25; i <= frames; i++) {
              // Centre the first press so the pull axis is the same in all cases.
              const a = (i * Math.PI * 2) / frames
              const clientX = x + (sideways ? Math.round(65 * Math.sin(3 * a)) : 0)
              const clientY =
                y + deadZone + (reach - deadZone) * (0.6 + (vertical ? 0.36 * Math.cos(2 * a) : 0))
              if (action !== 'hold' || i === -25)
                world.dispatchEvent(
                  new PointerEvent('pointermove', {
                    pointerId: id,
                    clientX,
                    clientY,
                    pointerType: 'mouse',
                    buttons: 1,
                    button: -1,
                    bubbles: true,
                    cancelable: true,
                    isPrimary: true,
                  }),
                )
              const t = await new Promise<number>((done) => requestAnimationFrame(done))
              if (i > 0 && painted) rendered++
              painted = false
              if (i < 0) continue
              times.push(t)
              angle.push(parseFloat(el.querySelector('.grip-heading')!.textContent!))
              power.push(parseFloat(el.querySelector('.grip-value')!.textContent!))
            }
          } finally {
            gl.clear = clear
          }
          if (!world.hasPointerCapture(id)) throw Error('Lost pointer capture on the game canvas')
          if (rendered < frames * 0.8)
            throw Error('Only ' + rendered + ' draws in ' + frames + ' frames')
          const yaw = [Math.min(...angle), Math.max(...angle)],
            level = [Math.min(...power), Math.max(...power)]
          if (sideways ? !(yaw[0] < -4 && yaw[1] > 4) : !(yaw[0] === 0 && yaw[1] === 0))
            throw Error('Unexpected angle range ' + yaw)
          if (vertical ? !(level[1] - level[0] > 65) : !(level[0] === level[1] && level[0] > 40))
            throw Error('Unexpected power range ' + level)
          return { action, start, end: [world.width, world.height], times, rendered, yaw, level }
        },
        { action, press, frames, deadZone },
      )
      results.push(result)
    }
  } finally {
    await page.keyboard.press('Escape')
    await page.mouse.up()
  }
  await grip.locator('.grip-value').waitFor({ state: 'detached' })
  if ((await page.getByTestId('strokes').textContent()) !== '0') throw Error('Charge did not cancel')
  return results
}
