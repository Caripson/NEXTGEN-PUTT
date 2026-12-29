/** Safari on iPad can advertise the desktop Mac user agent even with a
 * trackpad. Match it before inspecting the availability of Fullscreen.
 */
export interface Device {
  userAgent: string
  platform: string
  maxTouchPoints: number
  userAgentData?: { mobile?: boolean }
}
export function deviceKind(device: Device, touchOnly = false): 'apple' | 'handheld' | 'desktop' {
  const { userAgent, platform, maxTouchPoints } = device
  if (
    /iPhone|iPad|iPod/i.test(userAgent + ' ' + platform) ||
    (/MacIntel|Macintosh/i.test(platform + ' ' + userAgent) &&
      (maxTouchPoints > 1 || (touchOnly && maxTouchPoints > 0)))
  )
    return 'apple'
  if (
    (touchOnly && maxTouchPoints > 0) ||
    device.userAgentData?.mobile ||
    /Mobi|Tablet|Android|Silk|Kindle|webOS/i.test(userAgent)
  )
    return 'handheld'
  return 'desktop'
}
export function currentDevice() {
  // Desktop-mode Android tablets may omit every handheld token. Preserve
  // fullscreen for a desktop that has a touchscreen as well as a mouse.
  return deviceKind(
    navigator,
    matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches,
  )
}
interface LegacySafari extends Document {
  webkitFullscreenEnabled?: boolean
  webkitFullscreenElement?: Element
  webkitExitFullscreen?(): Promise<void> | void
}
interface LegacyRoot extends HTMLElement {
  webkitRequestFullscreen?(): Promise<void> | void
}
export function standalone() {
  return (
    !!(navigator as Navigator & { standalone?: boolean }).standalone ||
    matchMedia('(display-mode: standalone)').matches
  )
}
export function supportsFullscreen() {
  const doc = document as LegacySafari
  if (currentDevice() !== 'desktop') return false
  return (
    !!(
      doc.fullscreenEnabled &&
      typeof doc.documentElement.requestFullscreen === 'function' &&
      typeof doc.exitFullscreen === 'function'
    ) ||
    !!(
      doc.webkitFullscreenEnabled &&
      (doc.documentElement as LegacyRoot).webkitRequestFullscreen &&
      doc.webkitExitFullscreen
    )
  )
}
export const isFullscreen = () =>
  !!(document.fullscreenElement || (document as LegacySafari).webkitFullscreenElement)
export function observeFullscreen(update: () => void) {
  document.addEventListener('fullscreenchange', update)
  document.addEventListener('webkitfullscreenchange', update)
  return () => {
    document.removeEventListener('fullscreenchange', update)
    document.removeEventListener('webkitfullscreenchange', update)
  }
}
export async function toggleFullscreen() {
  if (!supportsFullscreen()) return
  const doc = document as LegacySafari
  const root = doc.documentElement as LegacyRoot
  // Use the entire document. The welcome page, film, HUD and Studio are
  // separate roots and remain visible when moving between them.
  if (doc.fullscreenElement) await doc.exitFullscreen()
  else if (doc.webkitFullscreenElement) await doc.webkitExitFullscreen?.()
  else if (doc.fullscreenEnabled && typeof root.requestFullscreen === 'function')
    await root.requestFullscreen()
  else await root.webkitRequestFullscreen?.()
}
