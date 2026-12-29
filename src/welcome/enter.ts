import type { MouseEvent } from 'react'
import type { Root } from 'react-dom/client'
import type { Language } from '../lang/en'
import { preferences } from '../storage/preferences'
import { introSeen } from '../storage/consent'
import { screenTitle, stopFilm } from '../premiere/film'
import { play } from './shared'
import { fetchHole } from '../course/catalog'
import '../premiere/film.css'

let entering = false
/** Keep the document that owns the initiating gesture, including in Safari.
 * Direct links, modifier clicks and the footer always work with normal navigation.
 * The renderer starts building the real opening course while native video plays.
 */
export function enter(e: MouseEvent<HTMLAnchorElement>, t: Language, guide: Root) {
  if (e.defaultPrevented || e.button !== 0 || e.altKey || e.shiftKey || e.ctrlKey || e.metaKey) return
  const prefs = preferences()
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  const allowMovie = !prefs.reduced && !connection?.saveData
  e.preventDefault()
  if (entering) return
  entering = true
  try {
    history.pushState({ fromGuide: true }, '', play)
  } catch {
    location.assign(play)
    return
  }
  window.addEventListener('popstate', () => {
    if (location.pathname !== play) location.reload()
  })
  let context: AudioContext | undefined
  try {
    if (window.AudioContext && !prefs.muted) {
      context = new AudioContext({ latencyHint: 'interactive' })
      void context.resume().catch(() => {})
    }
  } catch {
    /* The game's next gesture can try again. */
  }
  if (allowMovie && !introSeen()) screenTitle(t, prefs, true)
  // Start only the first hole, in parallel with Three, React and the film.
  // Normal game startup observes these same promises, even on a slow connection.
  void fetchHole('krabi').catch(() => {})
  void import('../render/krabi').catch(() => {})
  const app = import('../app')
  const root = document.getElementById('root')!
  // Remove the guide and its scroll styles, closing the practice lab and poster.
  guide.unmount()
  document.documentElement.classList.remove('reduced')
  document.body.style.cssText = 'margin: 0; background:#092438; color:#fff8e9;'
  document.title = 'NEXTGEN PUTT · Mini Golf World Tour'
  root.textContent = t.loading
  void app
    .then(({ mountGame }) => mountGame(context))
    .catch(() => {
      stopFilm()
      if (context) void context.close().catch(() => {})
      // A cached guide can refer to an old, no longer available, hashed module.
      location.replace(play)
    })
}
