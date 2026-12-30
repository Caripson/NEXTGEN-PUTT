/** NEXTGEN PUTT · First Flight · Created by Johan Caripson.
 * Native playback starts independently of the WebGL context.
 * One local rendition is selected. An absent decoder must never block the game.
 */
import { cutFor, display, movieOrder, qualityName, type FilmQuality } from './renditions'
import { project } from './projection'
import type { Language } from '../lang/en'
import { introSeen, rememberIntro } from '../storage/consent'
import type { Preferences } from '../storage/preferences'

interface Projection {
  stop(): void
  progress(value: number): void
}
let current: Projection | undefined
export const isShowing = () => current !== undefined
export const titleProgress = (value: number) => current?.progress(value)
export const stopFilm = () => current?.stop()

function element<K extends keyof HTMLElementTagNameMap>(
  parent: HTMLElement,
  tag: K,
  name: string,
  text?: string,
) {
  const node = document.createElement(tag)
  node.className = name
  if (text) node.textContent = text
  parent.append(node)
  return node
}

function candidates(video: HTMLVideoElement, quality: FilmQuality) {
  return movieOrder(display(), quality, (type) => !!video.canPlayType(type))
}
export function acceptsMovies() {
  return candidates(document.createElement('video'), 'auto').length > 0
}

export function screenEntry(t: Language, prefs: Preferences, source: 'play' | 'link') {
  if (introSeen() || prefs.reduced || display().saveData) return
  // A new document has no initiating gesture. Mute just the film so the
  // browser can autoplay it without changing the player's audio settings.
  screenTitle(t, source === 'link' ? { ...prefs, muted: true } : prefs, true)
}

export function screenTitle(
  t: Language,
  prefs: Preferences,
  onEntry = false,
  quality: FilmQuality = 'auto',
) {
  if (current) return
  const video = document.createElement('video')
  const files = candidates(video, quality)
  if (!files.length) return
  const dialog = element(document.body, 'dialog', 'first-flight ' + cutFor(display()))
  dialog.setAttribute('aria-label', t.film.label)
  const description = element(dialog, 'p', 'film-description', t.film.description)
  description.id = 'first-flight-story'
  dialog.setAttribute('aria-describedby', description.id)
  video.className = 'film-frame'
  dialog.append(video)
  video.playsInline = true
  video.disablePictureInPicture = true
  video.setAttribute('aria-hidden', 'true')
  video.muted = prefs.muted || prefs.music === 0
  // iOS controls volume itself. The mute setting is honoured independently.
  try {
    video.volume = Math.min(1, Math.max(0.05, prefs.music * 2))
  } catch {
    /* device volume */
  }
  const panel = element(dialog, 'div', 'film-panel')
  const skip = element(panel, 'button', 'film-skip', t.film.skip)
  skip.setAttribute('aria-label', t.film.skip)
  const captions = element(panel, 'button', 'film-cc', 'CC')
  captions.setAttribute('aria-label', t.film.captions)
  captions.title = t.film.captions + ' · C'
  captions.setAttribute('aria-pressed', 'false')
  const caption = element(dialog, 'div', 'film-caption')
  caption.hidden = true
  const pause = element(panel, 'button', 'film-pause')
  pause.setAttribute('aria-keyshortcuts', 'P')
  const volume = element(panel, 'button', 'film-sound')
  const badge = element(dialog, 'span', 'film-definition')
  let playback: ReturnType<typeof project> | undefined
  let paused = false
  const pauseLabel = (prompt = false) => {
    const name = prompt ? t.film.watch : paused ? t.film.resume : t.film.pause
    pause.textContent = prompt ? name : ''
    pause.classList.toggle('film-start', prompt)
    pause.setAttribute('aria-label', name)
    pause.title = name + ' · P'
    pause.classList.toggle('held', paused)
  }
  pauseLabel()
  const togglePause = () => {
    if (!playback) return
    paused = !paused
    playback.setPaused(paused)
    pauseLabel()
  }
  const subtitle = () => {
    const time = video.currentTime
    const text = time < 2.8 ? t.film.chimes : time < 8.6 ? t.film.fanfare : ''
    caption.hidden = !text || captions.getAttribute('aria-pressed') !== 'true'
    if (text !== caption.textContent) caption.textContent = text
  }
  const toggleCC = () => {
    captions.setAttribute('aria-pressed', String(captions.getAttribute('aria-pressed') !== 'true'))
    subtitle()
  }
  const updateLabel = () => {
    volume.setAttribute('aria-label', t.film.sound)
    volume.setAttribute('aria-pressed', String(!video.muted))
    volume.textContent = video.muted ? t.film.off : t.film.on
  }
  updateLabel()
  const loading = element(dialog, 'div', 'film-loading')
  loading.hidden = !onEntry
  const status = element(loading, 'span', 'film-status', t.loading)
  const bar = element(loading, 'progress', 'film-progress')
  bar.max = 1
  bar.setAttribute('aria-label', t.loading)
  const lifetime = new AbortController()
  const { signal } = lifetime
  const end = () => {
    if (signal.aborted) return
    lifetime.abort()
    video.pause()
    video.removeAttribute('src')
    video.load()
    current = undefined
    dialog.close()
    dialog.remove()
    document.getElementById('root')?.removeAttribute('inert')
  }
  const skipIntro = () => {
    rememberIntro()
    end()
  }
  const toggle = () => {
    video.muted = !video.muted
    updateLabel()
    if (video.paused && !paused) playback?.play()
  }
  current = {
    stop: end,
    progress(value) {
      if (!onEntry) return
      bar.value = value
      status.textContent = value >= 1 ? t.film.ready : t.loading + ' · ' + Math.round(value * 100) + '%'
    },
  }
  pause.addEventListener('click', togglePause, { signal })
  captions.addEventListener('click', toggleCC, { signal })
  video.addEventListener('timeupdate', subtitle, { signal })
  video.addEventListener(
    'playing',
    () => {
      rememberIntro()
      dialog.classList.add('rolling')
    },
    { signal },
  )
  dialog.addEventListener(
    'cancel',
    (e) => {
      e.preventDefault()
      skipIntro()
    },
    { signal },
  )
  dialog.addEventListener(
    'keydown',
    (e) => {
      if (e.metaKey || e.altKey || e.ctrlKey) return
      if (
        e.key === 'Escape' ||
        e.code === 'KeyM' ||
        e.code === 'KeyC' ||
        e.code === 'KeyP' ||
        (e.target !== volume &&
          e.target !== captions &&
          e.target !== pause &&
          ['Enter', 'NumpadEnter', 'Space'].includes(e.code))
      ) {
        e.stopPropagation()
        e.preventDefault()
        if (e.repeat) return
        if (e.code === 'KeyM') toggle()
        else if (e.code === 'KeyC') toggleCC()
        else if (e.code === 'KeyP') togglePause()
        else skipIntro()
      }
    },
    { signal },
  )
  skip.addEventListener('click', skipIntro, { signal })
  volume.addEventListener('click', toggle, { signal })
  window.addEventListener('pagehide', end, { signal })
  try {
    dialog.showModal()
    document.getElementById('root')?.setAttribute('inert', '')
    skip.focus({ preventScroll: true })
    playback = project(video, files, signal, {
      source: (file) => {
        badge.textContent = qualityName(file.size) + ' · ' + (file.format === 'mp4' ? 'MP4' : 'WebM')
      },
      muted: updateLabel,
      blocked() {
        paused = true
        playback?.setPaused(true)
        pauseLabel(true)
        pause.focus({ preventScroll: true })
      },
      done: end,
    })
  } catch {
    end()
  }
}
