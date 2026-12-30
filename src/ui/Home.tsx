import { useLayoutEffect, useRef } from 'react'
import type { Game } from '../game'
import { isTourPlace } from '../course/model'
import { cities, iso } from '../course/catalog'
import { Icon, type SymbolName } from './Icon'
import { Privacy } from './Privacy'
import { ScreenMode } from './ScreenMode'
import { LanguageButton } from './LanguageButton'
export function Logo() {
  return (
    <div className="brand" role="img" aria-label="NEXTGEN PUTT · Mini Golf World Tour">
      <div className="nextgen">NEXTGEN</div>
      <div className="putt">PUTT</div>
      <svg className="brand-flag" viewBox="0 0 60 58" aria-hidden="true">
        <path d="M7 53 24 5" fill="none" stroke="#fff9ee" strokeWidth="4.3" strokeLinecap="round" />
        <path d="M26 3C36 2 43 15 59 14Q46 28 20 22Z" fill="#ff6557" />
      </svg>
      <div className="tour-label">
        <i />
        MINI GOLF WORLD TOUR
      </div>
    </div>
  )
}
export function Location({ g }: { g: Game }) {
  const place = g.course?.hole.conditions.place
  if (place && !isTourPlace(place))
    return (
      <span className="location">
        <Icon name="studio" size={17} />
        {g.lang.studioLocations[place]}
      </span>
    )
  const n = g.placeNumber - 1
  const label = n === 7 ? cities[n] : cities[n] + ', ' + g.lang.countries[n]
  return (
    <span className="location">
      <span className={'country ' + iso[n]} />
      {label}
    </span>
  )
}
export function Home({
  g,
  saved = !!g.store.saved,
  onQuick,
  guide,
}: {
  g: Game
  saved?: boolean
  onQuick?: () => void
  guide?: () => void
}) {
  const t = g.lang
  const menu = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const node = menu.current
    if (!node || !onQuick) return
    const measure = () => {
      g.menuTop = node.getBoundingClientRect().top
    }
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    observer.observe(node.parentElement!)
    measure()
    return () => {
      observer.disconnect()
      g.menuTop = undefined
    }
  }, [g, !!onQuick])
  const actions: [string, SymbolName, () => void][] = [
    [t.tour, 'trophy', () => void g.configure(true)],
    [t.expedition.name, 'peaks', () => void g.configure('expedition')],
    [t.match, 'players', () => void g.configure()],
    [t.studio, 'studio', () => void g.openLibrary()],
    [t.replays, 'replay', () => void g.openReplays()],
    [t.settings, 'settings', () => g.settings()],
  ]
  return (
    <main className={'home ' + (saved ? 'has-save' : '')}>
      <div className="utilities">
        <a
          href={import.meta.env.BASE_URL}
          className="round glass guide-link"
          onClick={(e) => {
            if (
              !guide ||
              e.defaultPrevented ||
              e.button !== 0 ||
              e.altKey ||
              e.shiftKey ||
              e.ctrlKey ||
              e.metaKey
            )
              return
            e.preventDefault()
            guide()
          }}
          aria-label={t.welcome}
          title={t.welcome}
        >
          <Icon name="info" />
        </a>
        <ScreenMode t={t} surface="home" />
        <button
          className="round glass"
          aria-label={t.sound}
          aria-pressed={!g.prefs.muted}
          onClick={() => g.option('muted', !g.prefs.muted)}
        >
          <Icon name={g.prefs.muted ? 'mute' : 'sound'} />
        </button>
        <LanguageButton
          home
          code={g.prefs.language}
          change={() => g.option('language', g.prefs.language === 'en' ? 'sv' : 'en')}
        />
        {onQuick && <Privacy t={t} place="home" />}
      </div>
      <div className="menu">
        <Logo />
        <nav ref={menu} className="actions" aria-label="NEXTGEN PUTT">
          <button className="primary quick" onClick={onQuick}>
            <Icon name="play" size={23} />
            {t.quick}
            <Icon name="arrow" className="trailing" />
          </button>
          {saved && (
            <button className="menu-row resume" onClick={() => void g.continueRound()}>
              <Icon name="refresh" size={23} />
              {t.resume}
              <Icon name="chevron" size={16} className="trailing" />
            </button>
          )}
          <button className="online-entry" onClick={() => g.openOnline()}>
            <Icon name="globe" size={22} />
            {t.online.title}
            <Icon name="arrow" className="trailing" size={19} />
          </button>
          {actions.map(([label, icon, go]) => (
            <button key={icon} className={'menu-row ' + icon} onClick={go}>
              <Icon name={icon} size={23} />
              {label}
              <Icon name="chevron" size={16} className="trailing" />
            </button>
          ))}
        </nav>
      </div>
      <div className="spot">
        <Location g={g} />
        <b>{g.course?.hole.name}</b>
      </div>
      <small className="credit">Created by Johan Caripson</small>
    </main>
  )
}
