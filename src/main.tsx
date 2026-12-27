import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { Game } from './game'
import { Score, Handoff } from './ui/Score'
import { Home, Logo } from './ui/Home'
import { Play, Pause, End } from './ui/Play'
import { Watch, ReplayLibrary, ChallengeResult } from './ui/Replay'
import { Settings } from './ui/Settings'
import './ui/style.css'
const Configure = lazy(() => import('./ui/Setup').then((m) => ({ default: m.Configure })))
const Gallery = lazy(() => import('./ui/Library').then((m) => ({ default: m.Gallery })))
const Editor = lazy(() => import('./ui/Editor').then((m) => ({ default: m.Editor })))
function App() {
  const [dismissed, dismiss] = useState(false)
  const [departing, depart] = useState<boolean>()
  const [g] = useState(() => new Game())
  const canvas = useRef<HTMLCanvasElement>(null)
  useSyncExternalStore(g.subscribe, g.snapshot)
  useEffect(() => {
    g.init(canvas.current!)
    return () => g.dispose()
  }, [g])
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
      <canvas id="world" ref={canvas} aria-label="NEXTGEN PUTT 3D" />
      {g.error ? (
        <div className="splash">
          <Logo />
          <p>{g.error}</p>
          <button className="primary" onClick={() => location.reload()}>
            {t.retry}
          </button>
        </div>
      ) : g.loading ||
        (g.screen === 'game' && !g.round) ||
        (g.screen === 'setup' && !g.setup) ||
        (g.screen === 'studio' && !g.studio) ||
        (g.screen === 'watch' && !g.playback) ? (
        <div className="splash">
          <Logo />
          <progress max={1} value={g.progress} />
          <span>
            {t.loading} · {Math.round(g.progress * 100)}%
          </span>
        </div>
      ) : g.screen === 'home' ? (
        <Home g={g} onQuick={quick} />
      ) : g.screen === 'replays' ? (
        <ReplayLibrary g={g} />
      ) : g.screen === 'watch' && g.playback ? (
        <Watch g={g} />
      ) : g.screen === 'setup' ? (
        <Suspense fallback={<div className="shade">{t.loading}</div>}>
          <Configure g={g} />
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
      {g.storageError && !dismissed && g.screen !== 'studio' && (
        <button className="storage-issue" role="alert" onClick={() => dismiss(true)}>
          {t.storage}
          <span aria-hidden="true">×</span>
        </button>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
