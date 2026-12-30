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
const Lobby = lazy(() => import('./ui/Online').then((m) => ({ default: m.Lobby })))
const OnlineResult = lazy(() => import('./ui/Online').then((m) => ({ default: m.OnlineResult })))
const SharedLink = lazy(() => import('./ui/Share').then((m) => ({ default: m.SharedLink })))
const Invitation = lazy(() => import('./ui/Share').then((m) => ({ default: m.Invitation })))
const Configure = lazy(() => import('./ui/Setup').then((m) => ({ default: m.Configure })))
const Builder = lazy(() => import('./ui/Builder').then((m) => ({ default: m.Builder })))
const Gallery = lazy(() => import('./ui/Library').then((m) => ({ default: m.Gallery })))
const Editor = lazy(() => import('./ui/Editor').then((m) => ({ default: m.Editor })))
function Retry({ g }: { g: Game }) {
  return (
    <div className="retry-buttons">
      <button className="primary" onClick={() => g.retry()}>
        {g.lang.retry}
      </button>
      {g.prefs.quality !== 'low' && g.world && (
        <button className="secondary" onClick={() => g.retry(true)}>
          {g.lang.retryLow}
        </button>
      )}
    </div>
  )
}
function Loading({ g }: { g: Game }) {
  const [slow, show] = useState(false)
  const progress = g.restoring ?? g.progress
  const label = g.restoring !== undefined ? g.lang.restoring : g.lang.loading
  useEffect(() => {
    const id = window.setTimeout(() => show(true), 12000)
    return () => window.clearTimeout(id)
  }, [])
  return (
    <main className={'splash' + (slow ? ' interrupted' : '')}>
      <Logo />
      <progress aria-label={label} max={1} value={progress} />
      <span>
        {progress >= 0.9 ? g.lang.firstFrame : label} · {Math.round(progress * 100)}%
      </span>
      {slow && (
        <>
          <p role="status">{g.lang.slowLoad}</p>
          <Retry g={g} />
        </>
      )}
    </main>
  )
}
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
    if (g.error || g.linkError) stopFilm()
    else titleProgress(g.loading ? g.progress : 1)
  }, [g, g.progress, g.loading, g.error, g.linkError])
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
      {g.restoring !== undefined ? (
        <Loading g={g} />
      ) : g.error ? (
        <main className="splash interrupted">
          <Logo />
          <p role="alert">{g.interrupted && g.online ? t.onlineInterrupted : g.error}</p>
          <Retry g={g} />
        </main>
      ) : g.online &&
        (g.screen === 'online' ||
          g.onlineStarting ||
          (g.screen === 'game' &&
            g.online.table?.match &&
            g.online.table.players.some((p) => !p.left && !p.ready))) ? (
        <Suspense fallback={<Loading g={g} />}>
          <Lobby g={g} />
        </Suspense>
      ) : g.loading ||
        (g.screen === 'game' && !g.round) ||
        (g.screen === 'setup' && !g.setup) ||
        (g.screen === 'studio' && !g.studio) ||
        (g.screen === 'watch' && !g.playback) ? (
        <Loading g={g} />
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
        g.round.mode === 'online' || g.round.mode === 'training' ? (
          <Suspense fallback={<Loading g={g} />}>
            <OnlineResult g={g} />
          </Suspense>
        ) : g.round.mode === 'challenge' ? (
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
      {g.replayUnavailable ? (
        <button
          className="storage-issue"
          role="alert"
          onClick={() => {
            g.replayUnavailable = false
            g.changed()
          }}
        >
          {t.reels.unavailable}
          <span aria-hidden="true">×</span>
        </button>
      ) : (
        g.storageError &&
        !dismissed &&
        g.screen !== 'studio' && (
          <button className="storage-issue" role="alert" onClick={() => dismiss(true)}>
            {t.storage}
            <span aria-hidden="true">×</span>
          </button>
        )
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
