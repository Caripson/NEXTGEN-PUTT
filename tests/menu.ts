/** Text can wrap even when the button itself fits. Use actual glyph bounds
 * in both engines, including the point where the menu changes to two columns. */
export function menuLines() {
  const failures: string[] = []
  const home = document.querySelector('.home .actions')
  if (!home) return ['Missing main menu']
  for (const entry of home.querySelectorAll<HTMLButtonElement>(
    '.menu-row:not(.resume),.quick,.online-entry',
  )) {
    const name = entry.textContent?.trim() ?? ''
    if (entry.querySelector('small')) failures.push('Extra label in ' + name)
    const r = entry.getBoundingClientRect()
    const lines = new Set<number>()
    for (const node of entry.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      for (const rect of range.getClientRects()) {
        if (!rect.width || !rect.height) continue
        lines.add(Math.round(rect.top))
        if (
          rect.left < r.left - 0.6 ||
          rect.right > r.right + 0.6 ||
          rect.left < 0 ||
          rect.right > innerWidth
        )
          failures.push('Text outside ' + name)
      }
    }
    if (lines.size !== 1) failures.push(name + ' uses ' + lines.size + ' lines')
  }
  if (home.querySelectorAll('.menu-row:not(.resume),.online-entry').length !== 7)
    failures.push('Unexpected number of main menu options')
  return failures
}
