import { useEffect, useState, useSyncExternalStore } from 'react'
import type { Language } from '../lang/en'
import {
  currentDevice,
  isFullscreen,
  observeFullscreen,
  standalone,
  supportsFullscreen,
  toggleFullscreen,
} from '../input/display'
import { Icon } from './Icon'
import './screen-mode.css'

type Surface = 'welcome' | 'home' | 'hud' | 'settings' | 'studio'

export function ScreenMode({
  t,
  surface,
  disabled,
}: {
  t: Language
  surface: Surface
  disabled?: boolean
}) {
  const active = useSyncExternalStore(observeFullscreen, isFullscreen)
  const [unavailable, setUnavailable] = useState(false)
  useEffect(() => {
    if (!unavailable) return
    const id = setTimeout(() => setUnavailable(false), 4100)
    return () => clearTimeout(id)
  }, [unavailable])
  if (!supportsFullscreen()) return null
  const title = active ? t.leaveFullscreen : t.fullscreen
  return (
    <button
      type="button"
      data-screen={surface}
      aria-label={title}
      aria-pressed={active}
      aria-keyshortcuts="Alt+Enter"
      title={title + ' · Alt + Enter'}
      className={
        'screen-mode ' +
        (surface === 'studio'
          ? 'studio-btn'
          : surface === 'settings'
            ? 'secondary'
            : surface === 'welcome'
              ? 'mast-screen'
              : 'round glass')
      }
      disabled={disabled}
      onClick={(event) => {
        if (event.detail > 0) event.currentTarget.blur()
        setUnavailable(false)
        void toggleFullscreen().catch(() => setUnavailable(true))
      }}
    >
      <Icon name={active ? 'contract' : 'expand'} size={21} />
      {surface === 'home' || surface === 'settings' ? (
        <span className="screen-title">{title}</span>
      ) : null}
      {unavailable && (
        <span className="screen-failure" role="status">
          {t.screenFailure}
        </span>
      )}
    </button>
  )
}

/** Installation belongs to the browser. The app supplies the icon, scope,
 * standalone launch target and a short guide, without a vendor prompt.
 */
export function HomeScreenHelp({ t }: { t: Language }) {
  const kind = currentDevice()
  if (kind === 'desktop' || standalone()) return null
  return (
    <details className="install-guide">
      <summary>{t.homeScreen}</summary>
      <p>{kind === 'apple' ? t.appleInstall : t.androidInstall}</p>
    </details>
  )
}
