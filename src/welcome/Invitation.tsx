import { useEffect, useRef, useState, useSyncExternalStore, type MouseEventHandler } from 'react'
import { cities, pars, titles } from '../course/catalog'
import { tourPlaces } from '../course/model'
import type { Language } from '../lang/en'
import { Icon } from '../ui/Icon'
import { Privacy } from '../ui/Privacy'
import { ScreenMode } from '../ui/ScreenMode'
import { LanguageButton } from '../ui/LanguageButton'
import { anchors, digits, photo, play } from './shared'
import type { WelcomeText } from './content/sv'

export function Mark() {
  return (
    <svg className="emblem" width="46" height="48" viewBox="0 0 46 48" fill="none" aria-hidden="true">
      <path
        d="M27 33c8 .6 13 3.2 12.4 6.1-.7 3.3-9.4 6-19.7 5.7S1.6 41.5 2.4 38.1c.7-2.7 6.3-5.3 13-5.6"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path d="M19 38 24 4" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M25 4c7-3 12 6 20 4-5 9-14 3-22 8Z" fill="#ff6555" />
      <circle cx="7" cy="27" r="3" fill="currentColor" />
    </svg>
  )
}
function Header({
  t,
  lang,
  change,
  game,
}: {
  game: Language
  t: WelcomeText
  lang: string
  change: () => void
}) {
  const [open, toggle] = useState(false)
  const menu = useRef<HTMLElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    menu.current?.querySelector('a')?.focus({ preventScroll: true })
    const dismiss = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        toggle(false)
        trigger.current?.focus({ preventScroll: true })
      }
    }
    const outside = (e: Event) => {
      const target = e.target as Node
      if (!menu.current?.contains(target) && !trigger.current?.contains(target)) toggle(false)
    }
    window.addEventListener('keydown', dismiss)
    window.addEventListener('pointerdown', outside)
    window.addEventListener('focusin', outside)
    return () => {
      window.removeEventListener('keydown', dismiss)
      window.removeEventListener('pointerdown', outside)
      window.removeEventListener('focusin', outside)
    }
  }, [open])
  return (
    <header className="mast wrap">
      <a className="tour-brand" href="#start" aria-label="Mini Golf World Tour">
        <Mark />
        <span>
          Mini Golf
          <br />
          World Tour
        </span>
      </a>
      <nav ref={menu} className={open ? 'opened' : ''} id="mast-nav" aria-label={t.menu}>
        {t.nav.map((label, i) => (
          <a key={i} href={'#' + anchors[i]} onClick={() => toggle(false)}>
            {label}
          </a>
        ))}
      </nav>
      <Privacy t={game} place="welcome" />
      <LanguageButton code={lang} change={change} />
      <ScreenMode t={game} surface="welcome" />
      <button
        ref={trigger}
        className="toggle"
        aria-expanded={open}
        aria-label={t.menu}
        aria-controls="mast-nav"
        onClick={() => toggle(!open)}
      >
        {open ? (
          <Icon name="close" />
        ) : (
          <svg width="23" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M2 5h20M2 12h20M2 19h20"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        )}
      </button>
    </header>
  )
}
// A React-created <picture> can start the fallback download before WebKit
// attaches its <source>. Choose once on the very first render instead.
const portrait = matchMedia('(max-width: 720px) and (orientation: portrait)')
function watchPortrait(change: () => void) {
  portrait.addEventListener('change', change)
  return () => portrait.removeEventListener('change', change)
}
export function Invitation({
  enter,
  t,
  game,
  lang,
  change,
}: {
  t: WelcomeText
  enter: MouseEventHandler<HTMLAnchorElement>
  game: Language
  lang: string
  change: () => void
}) {
  const [i, choose] = useState(tourPlaces.length - 1)
  const narrow = useSyncExternalStore(watchPortrait, () => portrait.matches)
  const id = tourPlaces[i]
  const location = cities[i] + (id === 'singapore' ? '' : ', ' + game.countries[i])
  const slide = (n: number) =>
    choose((current) => (current + n + tourPlaces.length) % tourPlaces.length)
  return (
    <section className="hero" id="start" aria-label="Mini Golf World Tour">
      <div className="poster" title={t.scene}>
        <img
          alt={t.photo + ' · ' + titles[i] + ', ' + location}
          fetchPriority="high"
          src={photo(narrow ? id + '-small' : id)}
        />
      </div>
      <Header game={game} t={t} change={change} lang={lang} />
      <div className="cover wrap">
        <div className="intro">
          <h1 className="wordmark" aria-label="NEXTGEN PUTT">
            <span>NEXTGEN</span>
            <strong>PUTT</strong>
            <svg viewBox="0 0 84 78" aria-hidden="true">
              <path d="m9 69 22-62" stroke="currentColor" strokeWidth="5.6" strokeLinecap="round" />
              <path d="M31 4c15-5 29 14 51 9-13 22-34 11-59 17Z" fill="#ff624f" />
            </svg>
          </h1>
          <p>{t.intro}</p>
          <div className="launch">
            <a className="action" href={play} onClick={enter}>
              <Icon name="play" size={19} />
              {t.play}
            </a>
            <a className="text-link" href="#play">
              {t.how}
              <Icon name="down" size={19} />
            </a>
          </div>
        </div>
      </div>
      <div className="tour-bar wrap">
        <a className="tour-photo" href={play + '?match=' + id} aria-live="polite" aria-atomic="true">
          <span className="sr-only">{t.playHere} · </span>
          <div className="pin">
            <svg viewBox="0 0 28 28" width="26" height="26" fill="none" aria-hidden="true">
              <path
                d="M23 11c0 6-9 14-9 14S5 17 5 11a9 9 0 0 1 18 0Z"
                stroke="currentColor"
                strokeWidth="2"
              />
              <circle cx="14" cy="11" r="3.3" stroke="currentColor" strokeWidth="2" />
            </svg>
          </div>
          <div>
            <h2>
              {cities[i]}
              {id !== 'singapore' && <span className="tour-country">, {game.countries[i]}</span>}{' '}
              <Icon name="arrow" size={15} />
            </h2>
            <p>
              {t.hole} {digits(i + 1)}
              <i /> <span className="tour-title">{titles[i]}</span> <i /> Par {pars[i]}
            </p>
          </div>
        </a>
        <a
          className="tour-remix"
          href={play + '?studio=' + id}
          aria-label={game.editCopy + ' · ' + titles[i]}
          title={game.editCopy + ' · ' + titles[i]}
        >
          <Icon name="studio" size={20} />
          <span>{game.editCopy}</span>
        </a>
        <div className="gallery-controls">
          <div className="markers" aria-hidden="true">
            {tourPlaces.map((s) => (
              <i key={s} className={s === id ? 'active' : ''} />
            ))}
          </div>
          <button aria-label={t.previous} onClick={() => slide(-1)}>
            <Icon name="arrow" className="back" />
          </button>
          <button aria-label={t.next} onClick={() => slide(1)}>
            <Icon name="arrow" />
          </button>
        </div>
      </div>
    </section>
  )
}
