/** Play one local file, on demand or on first entry. A decoder
 * failure can move to another codec without replaying the opening bars.
 * After a long stall, try each supported HD fallback at most once.
 */
import { afterStall, type Rendition } from './renditions'

interface Signals {
  source(file: Rendition): void
  muted(): void
  blocked(): void
  done(): void
}
export function project(
  video: HTMLVideoElement,
  files: Rendition[],
  signal: AbortSignal,
  events: Signals,
) {
  let index = -1
  let watchdog = 0
  let resume = false
  let pausedByUser = false
  let prompted = false
  let position = 0
  let started = false
  let attempts = 0
  let lastTime = -1
  const stopTimer = () => window.clearTimeout(watchdog)
  const finish = () => {
    if (!signal.aborted) events.done()
  }

  function alive() {
    stopTimer()
    if (signal.aborted || document.hidden || pausedByUser) return
    const here = video.currentTime
    watchdog = window.setTimeout(
      () => {
        // A long WebGL compilation can postpone delivery of an entire queue
        // of media events. Check actual media time before declaring a stall.
        if (video.ended || signal.aborted || pausedByUser) return
        if (video.currentTime > here + 0.02) alive()
        else next(true)
      },
      started ? 3900 : 5100,
    )
  }
  function play() {
    if (signal.aborted || pausedByUser) return
    if (document.hidden) {
      resume = true
      return
    }
    alive()
    const source = index
    void video.play().catch((err: Error) => {
      if (
        signal.aborted ||
        document.hidden ||
        pausedByUser ||
        source !== index ||
        err.name === 'AbortError'
      )
        return
      if (err.name !== 'NotAllowedError') {
        next(false)
        return
      }
      if (!video.muted) {
        video.muted = true
        events.muted()
        return play()
      }
      // Some browsers require a tap even for silent inline video. Offer a
      // single retry in a gesture, then release the game if still blocked.
      if (prompted || started) return finish()
      prompted = true
      events.blocked()
    })
  }
  function next(stalled: boolean) {
    if (signal.aborted) return
    // Bound attempts even if every URL is broken. Avoid preloading a second
    // file on a healthy device. Main game startup continues independently.
    const choice = stalled ? afterStall(files, index) : index + 1
    if (choice < 0 || !files[choice] || attempts >= 4) return finish()
    const file = files[choice]
    attempts++
    index = choice
    if (video.currentTime > 0) position = Math.max(position, video.currentTime)
    lastTime = -1
    video.pause()
    video.src = import.meta.env.BASE_URL + 'intro/' + file.name
    events.source(file)
    play()
  }
  video.addEventListener('ended', finish, { signal })
  video.addEventListener(
    'error',
    () => {
      // The rejection handler may already have selected another source.
      if (video.error) next(false)
    },
    { signal },
  )
  video.addEventListener(
    'loadedmetadata',
    () => {
      if (position > 0 && position < video.duration) {
        try {
          video.currentTime = position
        } catch {
          /* Leave an unseekable source at its start. */
        }
      }
    },
    { signal },
  )
  video.addEventListener(
    'playing',
    () => {
      started = true
      alive()
    },
    { signal },
  )
  video.addEventListener(
    'timeupdate',
    () => {
      if (video.currentTime === lastTime) return
      lastTime = video.currentTime
      alive()
    },
    { signal },
  )
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) {
        resume = !pausedByUser && !video.ended
        stopTimer()
        video.pause()
      } else if (resume) {
        resume = false
        play()
      }
    },
    { signal },
  )
  signal.addEventListener('abort', stopTimer, { once: true })
  next(false)
  return {
    play,
    setPaused(paused: boolean) {
      pausedByUser = paused
      if (paused) {
        resume = false
        stopTimer()
        video.pause()
      } else play()
    },
  }
}
