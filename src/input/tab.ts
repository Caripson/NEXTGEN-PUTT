/** Preserve the tab, fullscreen state and user activation across the guide /
 * course boundary. Only one history listener can own a document at a time.
 * A real back/forward traversal must still restore the destination document,
 * including its fragment or deep link. */
let listening = false
let current: string
function traverse() {
  if (location.pathname !== current) location.reload()
}
export function switchTab(href: string) {
  try {
    history.pushState(null, '', href)
  } catch {
    location.assign(href)
    return false
  }
  current = location.pathname
  if (!listening) window.addEventListener('popstate', traverse)
  listening = true
  return true
}
