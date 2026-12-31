import type { Game } from '../game'

// Some Safari configurations cycle only text fields with Tab. Traverse the
// visible DOM in document order without trapping the user at either end.
const interactive = 'a[href],button,input:not([type="hidden"]),select,textarea,summary,[tabindex]'
function visible(el: HTMLElement) {
  if (el.closest('[inert],[hidden],:disabled,[aria-hidden="true"]') || !el.getClientRects().length)
    return false
  const style = getComputedStyle(el)
  return style.visibility !== 'hidden' && style.display !== 'none'
}
function visit(e: KeyboardEvent, root: Element) {
  const menu = e.key !== 'Tab'
  const all = Array.from(root.querySelectorAll<HTMLElement>(interactive)).filter(
    (el) => el.tabIndex >= 0 && visible(el),
  )
  const index = all.findIndex((el) => el === document.activeElement)
  const back = menu ? ['ArrowUp', 'ArrowLeft'].includes(e.key) : e.shiftKey
  const i = index + (back ? -1 : 1)
  if (!menu && (i < 0 || i >= all.length)) return
  const next = all[i < 0 ? all.length - 1 : i % all.length]
  if (!next) return
  e.preventDefault()
  next.focus({ preventScroll: true })
  next.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
}
function activate(e: KeyboardEvent, selector: string) {
  const node = Array.from(document.querySelectorAll<HTMLElement>(selector)).find(visible)
  if (!node) return false
  e.preventDefault()
  if (!e.repeat) node.click()
  return true
}

/** Use the very same buttons as a pointer. Never simulate a keyboard stroke
 * while a text editor, the file picker or a native dialog owns the focus. */
export function navigation(g?: Game) {
  const onKey = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.isComposing) return
    const dialogs = document.querySelectorAll('dialog[open]')
    const dialog = dialogs[dialogs.length - 1]
    if (e.altKey) {
      if (
        !dialog &&
        e.key === 'Enter' &&
        !g?.loading &&
        !g?.input?.charge.active &&
        !(
          e.target instanceof Element &&
          e.target.closest('input,textarea,select,[contenteditable=true]')
        )
      )
        activate(e, 'button.screen-mode:not([inert] *)')
      return
    }
    if (e.code === 'Tab') {
      if (g?.input?.charge.active) g.input.cancel()
      visit(e, dialog ?? document.body)
      return
    }
    if (
      dialog ||
      g?.loading ||
      g?.error ||
      !(e.target instanceof Element) ||
      e.target.closest('input,textarea,select,[contenteditable=true]')
    )
      return
    const focused = e.target.closest(interactive)
    const enter = e.key === 'Enter'
    if (!g) {
      if (enter && !focused && window.scrollY < window.innerHeight * 0.65)
        activate(e, '.launch .action')
      return
    }
    if (g.screen === 'studio') return
    if (e.key === '?' && (g.screen === 'home' || g.screen === 'game' || g.screen === 'pause')) {
      e.preventDefault()
      if (!e.repeat) {
        if (g.screen === 'game') g.pause()
        g.settings(true)
      }
      return
    }
    if (e.code === 'KeyM') {
      e.preventDefault()
      if (!e.repeat) g.option('muted', !g.prefs.muted)
      return
    }
    if (e.code === 'KeyP' && (g.screen === 'pause' || g.screen === 'game')) {
      e.preventDefault()
      if (!e.repeat) {
        if (g.screen === 'game') g.pause()
        else g.resume()
      }
      return
    }
    if (g.canHit) return
    if (g.screen === 'game' && e.code === 'KeyF' && activate(e, '.fast-cpu')) return
    if (e.code.startsWith('Arrow') && g.screen === 'home') {
      const menu = document.querySelector('.home:not([inert] *) .actions')
      if (menu) visit(e, menu)
      return
    }
    if (g.screen === 'watch' && !focused) {
      if (e.code === 'Space') activate(e, '.watch-controls .clip-buttons button:first-child')
      else if (e.code === 'KeyC') activate(e, '.watch-controls .clip-buttons button:nth-child(3)')
      else if (enter) activate(e, '.watch-skip')
      return
    }
    if (focused || !enter) return
    if (g.screen === 'home') activate(e, '.home .quick')
    else if (g.screen === 'setup') activate(e, '.setup-go .primary')
    else if (g.screen === 'pause') activate(e, '.compact .primary')
    else if (g.screen === 'game')
      activate(
        e,
        '.handoff .primary,.flyover button,.end-salute,.next-actions .primary,.practice-summary .primary',
      )
  }
  document.addEventListener('keydown', onKey)
  return () => document.removeEventListener('keydown', onKey)
}
