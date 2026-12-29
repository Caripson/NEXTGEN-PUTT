import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { createRoot } from 'react-dom/client'
import { Game } from './game'
import { titleProgress, stopFilm } from './premiere/film'
import { navigation } from './input/navigation'
import { Score, Handoff } from './ui/Score'
import { Home, Logo } from './ui/Home'
import { Play, Pause, End } from './ui/Play'
import { Watch, ReplayLibrary, ChallengeResult } from './ui/Replay'
import { Settings } from './ui/Settings'
import playStyles from './ui/style.css?inline'
import { switchTab } from './input/tab'
import './premiere/film.css'
const SharedLink = lazy(() => import('./ui/Share').then((m) => ({ default: m.SharedLink })))
const Invitation = lazy(() => import('./ui/Share').then((m) => ({ default: m.Invitation })))
const Configure = lazy(() => import('./ui/Setup').then((m) => ({ default: m.Configure })))
const Builder = lazy(() => import('./ui/Builder').then((m) => ({ default: m.Builder })))
const Gallery = lazy(() => import('./ui/Library').then((m) => ({ default: m.Gallery })))
const Editor = lazy(() => import('./ui/Editor').then((m) => ({ default: m.Editor })))
function App({ context, guide }: { context?: AudioContext; guide: () => void }) {
  const [dismissed, dismiss] = useState(false)
  const [departing, depart] = useState<boolean>()
  const [g] = useState(() => new Game())
  const canvas = useRef<HTMLCanvasElement>(null)
  useSyncExternalStore(g.subscribe, g.snapshot)
  useLayoutEffect(() => navigation(g), [g])
  useEffect(() => {
    g.init(canvas.current!, context)
    return () => g.dispose()
  }, [g, context])
  useEffect(() => {
    if (g.error) stopFilm()
    else titleProgress(g.loading ? g.progress : 1)
  }, [g, g.progress, g.loading, g.error])
  useEffect(() => {
    if (departing === undefined) return
    const handle = window.setTimeout(() => depart(undefined), 350)
    return () => window.clearTimeout(handle)
  }, [departing])
  const quick = () => {
    if (!g.prefs.reduced && (!g.store.last || g.store.last.id === g.course?.hole.id))
      depart(!!g.store.saved)
    g.quick()
  }
  const t = g.lang
  return (
    <div className={g.prefs.reduced ? 'reduce' : ''}>
      <style>{playStyles}</style>
      <section className="viewport" aria-label="NEXTGEN PUTT 3D">
        <canvas id="world" ref={canvas} aria-label={g.course?.hole.name ?? t.loading} />
      </section>
      {g.error ? (
        <main className="splash interrupted">
          <Logo />
          <p role="alert">{g.interrupted ? t.interrupted : g.error}</p>
          <div className="retry-buttons">
            <button className="primary" onClick={() => location.reload()}>
              {t.retry}
            </button>
            {g.interrupted && g.prefs.quality !== 'low' && (
              <button className="secondary" onClick={() => g.restartLow()}>
                {t.retryLow}
              </button>
            )}
          </div>
        </main>
      ) : g.loading ||
        (g.screen === 'game' && !g.round) ||
        (g.screen === 'setup' && !g.setup) ||
        (g.screen === 'studio' && !g.studio) ||
        (g.screen === 'watch' && !g.playback) ? (
        <main className="splash">
          <Logo />
          <progress aria-label={t.loading} max={1} value={g.progress} />
          <span>
            {t.loading} · {Math.round(g.progress * 100)}%
          </span>
        </main>
      ) : g.screen === 'invitation' && g.invitation ? (
        <Suspense fallback={<div className="shade">{t.loading}</div>}>
          <Invitation g={g} />
        </Suspense>
      ) : g.screen === 'home' ? (
        <Home g={g} onQuick={quick} guide={guide} />
      ) : g.screen === 'replays' ? (
        <ReplayLibrary g={g} />
      ) : g.screen === 'watch' && g.playback ? (
        <Watch g={g} />
      ) : g.screen === 'setup' ? (
        <Suspense fallback={<div className="shade">{t.loading}</div>}>
          <Configure g={g} />
        </Suspense>
      ) : g.screen === 'builder' && g.builder ? (
        <Suspense fallback={<div className="shade">{t.loading}</div>}>
          <Builder g={g} />
        </Suspense>
      ) : g.screen === 'library' ? (
        <Suspense fallback={<div className="shade">{t.loading}</div>}>
          <Gallery g={g} />
        </Suspense>
      ) : g.screen === 'studio' ? (
        <Suspense fallback={<div className="shade">{t.loading}</div>}>
          <Editor g={g} />
        </Suspense>
      ) : g.screen === 'pause' ? (
        <Pause g={g} />
      ) : g.screen === 'settings' ? (
        <Settings g={g} />
      ) : !g.transition && g.round?.stage === 'handoff' ? (
        <Handoff g={g} />
      ) : !g.transition && (g.round?.stage === 'score' || g.round?.stage === 'final') ? (
        g.round.mode === 'challenge' ? (
          <ChallengeResult g={g} />
        ) : g.round.mode === 'quick' || g.round.mode === 'test' ? (
          <End g={g} />
        ) : (
          <Score g={g} />
        )
      ) : (
        <Play g={g} />
      )}
      {departing !== undefined && g.screen === 'game' && (
        <div className="menu-fade" inert aria-hidden="true">
          <Home g={g} saved={departing} />
        </div>
      )}
      {(g.sharing || g.linkError) && (
        <Suspense fallback={null}>
          <SharedLink g={g} />
        </Suspense>
      )}
      {g.storageError && !dismissed && g.screen !== 'studio' && (
        <button className="storage-issue" role="alert" onClick={() => dismiss(true)}>
          {t.storage}
          <span aria-hidden="true">×</span>
        </button>
      )}
    </div>
  )
}
export function mountGame(context?: AudioContext) {
  const root = createRoot(document.getElementById('root')!)
  let leaving = false
  // Do not race a decoding movie / active GL canvas against destruction of
  // the document. Let React release the game before restoring the guide.
  function guide() {
    if (leaving) return
    leaving = true
    const base = import.meta.env.BASE_URL
    void import('./welcome/index')
      .then(({ mountGuide }) => {
        if (!switchTab(base)) return
        stopFilm()
        root.unmount()
        mountGuide()
        window.scrollTo({ top: 0, behavior: 'instant' })
      })
      .catch(() => location.assign(base))
  }
  root.render(<App context={context} guide={guide} />)
}
