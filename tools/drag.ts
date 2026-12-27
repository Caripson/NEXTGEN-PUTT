import type { Page } from '@playwright/test'

/** Actual mouse press and capture, then one synthetic move per rAF so the
 * Playwright transport between processes doesn't determine the sample rate. */
export async function dragProbe(page: Page, frames: number, orbit: boolean) {
  const view = page.locator('.edit-surface')
  const button = orbit ? 'right' : 'middle'
  const { x, y } = await view.evaluate((el) => {
    const x = Math.floor(innerWidth / 2)
    for (const fraction of [0.4, 0.3, 0.5, 0.2, 0.6]) {
      const y = Math.floor(innerHeight * fraction)
      if (document.elementFromPoint(x, y) === el) return { x, y }
    }
    throw Error('Could not find a clear path for the camera drag')
  })
  await page.mouse.move(x, y)
  await view.evaluate((el) => {
    el.addEventListener(
      'pointerdown',
      (e) => {
        el.setAttribute('data-probe-pointer', String((e as PointerEvent).pointerId))
      },
      { once: true },
    )
  })
  await page.mouse.down({ button })
  try {
    return await view.evaluate(
      async (el, { x, y, frames, orbit }) => {
        const captured = el.getAttribute('data-probe-pointer')
        el.removeAttribute('data-probe-pointer')
        if (captured === null) throw Error('Pointer press did not reach the editor')
        const id = Number(captured)
        if (!el.hasPointerCapture(id)) throw Error('Pointer not captured')
        const gl = document.querySelector<HTMLCanvasElement>('#world')!.getContext('webgl2')!
        let painted = false,
          rendered = 0
        const clear = gl.clear
        const times: number[] = []
        gl.clear = (mask) => {
          if (mask & gl.COLOR_BUFFER_BIT) painted = true
          clear.call(gl, mask)
        }
        try {
          for (let i = -10; i <= frames; i++) {
            const t = await new Promise<number>((resolve) => requestAnimationFrame(resolve))
            if (i > 0 && painted) rendered++
            if (i >= 0) times.push(t)
            painted = false
            const a = (i * 2 * Math.PI) / frames
            el.dispatchEvent(
              new PointerEvent('pointermove', {
                clientX: x + Math.round(Math.sin(a) * innerWidth * 0.2),
                clientY: y + Math.round(Math.sin(a * 2) * innerHeight * 0.08),
                pointerType: 'mouse',
                pointerId: id,
                isPrimary: true,
                buttons: orbit ? 2 : 4,
                button: -1,
                bubbles: true,
                cancelable: true,
              }),
            )
          }
          if (!el.hasPointerCapture(id) || rendered < frames * 0.8)
            throw Error(
              'Unexpected drag interruption or too few color clears ' + rendered + '/' + frames,
            )
          return { times, rendered }
        } finally {
          gl.clear = clear
        }
      },
      { x, y, frames, orbit },
    )
  } finally {
    await page.mouse.up({ button })
  }
}
