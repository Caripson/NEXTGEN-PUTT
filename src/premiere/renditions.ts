/** One independently composed cut for each orientation. The short-edge size
 * denotes actual video pixels and is independent of the WebGL render scale.
 * Nothing in this module fetches media.
 */
export const wideSizes = [720, 1080, 1440, 2160] as const
export const tallSizes = [720, 1080] as const
export type Resolution = (typeof wideSizes)[number]
export type FilmQuality = Resolution | 'auto'
export type FilmFormat = 'mp4' | 'webm'
export type Orientation = 'wide' | 'tall'
export const qualityName = (n: Resolution) => (n === 2160 ? '4K' : n + 'p')
export const dimensions = (layout: Orientation, n: Resolution) =>
  layout === 'wide' ? [(n * 16) / 9, n] : [n, (n * 16) / 9]
const levels = { 720: '1f', 1080: '28', 1440: '32', 2160: '33' }
export function mediaType(n: Resolution, type: FilmFormat) {
  return type === 'mp4'
    ? 'video/mp4; codecs="avc1.6400' + levels[n] + ', mp4a.40.2"'
    : 'video/webm; codecs="vp9, opus"'
}
export interface CinemaScreen {
  width: number
  height: number
  density: number
  downlink?: number
  effectiveType?: string
  saveData?: boolean
}
export function display(): CinemaScreen {
  const net = (
    navigator as Navigator & {
      connection?: Pick<CinemaScreen, 'downlink' | 'effectiveType' | 'saveData'>
    }
  ).connection
  return {
    width: innerWidth,
    height: innerHeight,
    density: devicePixelRatio || 1,
    downlink: net?.downlink,
    effectiveType: net?.effectiveType,
    saveData: net?.saveData,
  }
}
export function cutFor(screen: CinemaScreen): Orientation {
  return screen.width < screen.height ? 'tall' : 'wide'
}
export function sizesFor(layout: Orientation): readonly Resolution[] {
  return layout === 'wide' ? wideSizes : tallSizes
}
export function resolution(screen: CinemaScreen, choice: FilmQuality = 'auto'): Resolution {
  const { width, height, density, downlink, effectiveType, saveData } = screen
  const layout = cutFor(screen)
  const sizes = sizesFor(layout)
  const limit = sizes[sizes.length - 1]
  if (choice !== 'auto') return choice > limit ? limit : choice
  // Match the object-fit bounds in film.css. A 5K 27″ iMac normally reports
  // 2560 CSS pixels at 2x. A phone in portrait only ever receives the tall cut.
  const short =
    layout === 'wide'
      ? Math.min(height, (width * 1.19 * 9) / 16)
      : Math.min(width, (height * 1.3 * 9) / 16)
  const needed = short * density
  const link = downlink && downlink > 0 ? downlink : Infinity
  const slow = effectiveType && ['slow-2g', '2g', '3g'].includes(effectiveType)
  const budget = saveData || slow || link < 3.5 ? 720 : link < 6 ? 1080 : link < 9 ? 1440 : 2160
  // Avoid doubling the transfer for a few browser chrome or fractional pixels.
  const fit = sizes.find((n) => needed <= n * 1.08) ?? limit
  return fit < budget ? fit : budget
}
export interface Rendition {
  name: string
  size: Resolution
  format: FilmFormat
}
/** On a network stall prefer a smaller transfer. A playback stall at the
 * smallest resolution can still recover on a different native decoder. */
export function afterStall(files: readonly Rendition[], index: number) {
  const format = files[index]?.format
  const hd = files.findIndex((f, i) => i > index && f.size === 720 && f.format === format)
  return hd >= 0 ? hd : files.findIndex((f, i) => i > index && f.size === 720)
}
export function movieOrder(
  screen: CinemaScreen,
  choice: FilmQuality,
  supports: (type: string) => boolean,
): Rendition[] {
  const layout = cutFor(screen)
  const selected = resolution(screen, choice)
  const files: Rendition[] = []
  const sizes = [...sizesFor(layout)].reverse().filter((n) => n <= selected)
  for (const size of sizes) {
    for (const format of ['mp4', 'webm'] as const) {
      if (supports(mediaType(size, format)))
        files.push({ name: `${layout}-${size}.${format}`, size, format })
    }
  }
  // An advertised codec may still fail at runtime. Try the other codec at
  // the best reported size and keep a small baseline option for slow links.
  return files.filter((f) => f.size === files[0]?.size || f.size === 720)
}
