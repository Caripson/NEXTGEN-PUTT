import type { HudBox, HudGeometry } from '../render/framing'

/** Standalone so the gallery can measure the exact same rendered controls. */
export function readHud(root: Element): HudGeometry {
  const boxes: HudBox[] = []
  for (const [selector, group] of [
    ['.hud-top > *', 'header'],
    ['.back-editor,.practice', 'extra'],
    ['.stats,.dial,.pull,.fast-cpu', 'side'],
    ['.fine', 'footer'],
  ] as const) {
    for (const element of root.querySelectorAll(selector)) {
      const { top, right, bottom, left } = element.getBoundingClientRect()
      if (right > left && bottom > top) boxes.push({ top, right, bottom, left, group })
    }
  }
  return { width: root.clientWidth, height: root.clientHeight, boxes }
}
