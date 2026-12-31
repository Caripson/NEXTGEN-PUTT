import { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { navigation } from '../input/navigation'
import { license, source } from '../license'
import { observeChoice } from '../storage/consent'
import { preferences, savePreferences } from '../storage/preferences'
import { sv as gameSv } from '../lang/sv'
import { en as gameEn } from '../lang/en'
import { Icon, type SymbolName } from '../ui/Icon'
import { kinds, scenery } from '../course/model'
import { sv, type WelcomeText } from './content/sv'
import { en } from './content/en'
import { HomeScreenHelp } from '../ui/ScreenMode'
import { Donate } from '../ui/Donate'
import { Privacy } from '../ui/Privacy'
import { BonusHoles } from './BonusHoles'
import { Develop } from './Develop'
import { Multiplayer } from './Multiplayer'
import { Expedition } from './Expedition'
import { Invitation, Mark } from './Invitation'
import { Practice } from './Practice'
import { photo, play } from './shared'
import { enter } from './enter'
import guideStyles from './page.css?inline'

const Parts = lazy(() => import('./Parts'))
function Steps({ items }: { items: string[][] }) {
  return (
    <ol className="steps">
      {items.map(([name, desc], i) => (
        <li key={i}>
          <b>{name}</b>
          <p>{desc}</p>
        </li>
      ))}
    </ol>
  )
}
function Modes({ t }: { t: WelcomeText }) {
  const modes: [SymbolName, string, string, string][] = [
    ['trophy', t.world, t.worldInfo, play + '?tour'],
    ['players', t.match, t.matchInfo, play + '?match'],
    ['replay', t.beat, t.beatInfo, play + '?replays'],
  ]
  return (
    <div className="modes">
      {modes.map(([icon, name, desc, url]) => (
        <a href={url} key={icon}>
          <Icon name={icon} size={29} />
          <h3>
            {name}
            <Icon name="arrow" size={18} />
          </h3>
          <p>{desc}</p>
        </a>
      ))}
    </div>
  )
}

function Workshop({ t, game, lang }: { t: WelcomeText; game: typeof gameEn; lang: string }) {
  const names = game.scenes
  const [catalogue, show] = useState(false)
  const browse = useRef<HTMLButtonElement>(null)
  function closeCatalogue() {
    show(false)
    requestAnimationFrame(() => browse.current?.focus({ preventScroll: true }))
  }
  const [id, pick] = useState<keyof typeof names>('lagoon')
  return (
    <section id="studio" className="build">
      <div className="wrap">
        <div className="copy">
          <div className="overline">
            <i />
            {t.studio}
          </div>
          <h2>{t.studioTitle}</h2>
          <p>{t.studioIntro}</p>
          <Steps items={t.build} />
          <div className="build-actions">
            <a className="action" href={play + '?studio=learn'}>
              {game.lesson.title}
              <Icon name="arrow" />
            </a>
            <div>
              <a href={play + '?studio=build'}>
                <Icon name="route" size={19} />
                {game.forge.title}
              </a>
              <a href={play + '?studio=round'}>
                <Icon name="list" size={19} />
                {game.arrange.title}
              </a>
              <a href={play + '?studio'}>
                <Icon name="layers" size={19} />
                {t.openStudio}
              </a>
            </div>
          </div>
        </div>
        <figure>
          <div className="studio-preview">
            <img
              alt={t.photo + ' · ' + names[id]}
              src={photo(id)}
              loading="lazy"
              width={1320}
              height={884}
            />
            <button ref={browse} className="count" aria-haspopup="dialog" onClick={() => show(true)}>
              <Icon name="layers" size={19} />
              {t.browse} {kinds.length - 1 + scenery.length} {t.available}
              <Icon name="arrow" size={16} />
            </button>
            {catalogue && (
              <Suspense
                fallback={
                  <div className="part-loader" role="status">
                    {t.catalogue}…
                  </div>
                }
              >
                <Parts lang={lang} t={t} game={game} scene={id} close={closeCatalogue} />
              </Suspense>
            )}
          </div>
          <figcaption>
            <div role="group" aria-label={t.template}>
              {(Object.keys(names) as (keyof typeof names)[]).map((key) => (
                <button key={key} onClick={() => pick(key)} aria-pressed={key === id}>
                  {names[key]}
                </button>
              ))}
            </div>
            <div className="template-tools">
              <a href={play + '?studio=' + id}>
                <Icon name="studio" size={19} />
                {t.editScene} {names[id]}
              </a>
              <a
                download
                href={import.meta.env.BASE_URL + 'examples/' + id + '.ngputt.json'}
                aria-label={t.getFile + ' · ' + names[id]}
              >
                <Icon name="download" size={19} />
                {t.getFile}
              </a>
            </div>
            <p>{t.storage}</p>
          </figcaption>
        </figure>
        <BonusHoles t={t} />
      </div>
    </section>
  )
}
function Welcome({ guide }: { guide: ReturnType<typeof createRoot> }) {
  const [prefs, setPrefs] = useState(preferences)
  const lang = prefs.language
  const game = lang === 'sv' ? gameSv : gameEn
  // Install Enter before the launch button is first painted. WebKit can
  // deliver a keydown while passive effects are still waiting for a turn.
  useLayoutEffect(() => navigation(), [])
  useEffect(() => observeChoice(() => setPrefs(preferences())), [])
  const t = lang === 'sv' ? sv : en
  function change() {
    const next = { ...preferences(), language: lang === 'sv' ? ('en' as const) : ('sv' as const) }
    savePreferences(next, 'language')
    setPrefs(next)
  }
  useEffect(() => {
    document.documentElement.lang = lang
    document.title = t.title
    const refresh = () => setPrefs(preferences())
    window.addEventListener('pageshow', refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener('pageshow', refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [lang, t.title])
  useEffect(() => {
    document.documentElement.classList.toggle('reduced', prefs.reduced)
  }, [prefs.reduced])
  useEffect(() => {
    if (location.hash)
      document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' })
  }, [])
  return (
    <>
      <style>{guideStyles}</style>
      <a className="skip" href="#play">
        {t.skip}
      </a>
      <Invitation enter={(e) => enter(e, game, guide)} t={t} game={game} lang={lang} change={change} />
      <Privacy t={game} place="small" />
      <main>
        <section id="play" className="play-guide wrap">
          <div className="guide-grid">
            <div className="copy">
              <div className="overline">
                <i />
                {t.how}
              </div>
              <h2>{t.gameTitle}</h2>
              <p>{t.start}</p>
            </div>
            <Practice t={t} reduced={prefs.reduced} />
            <div className="putt-tips">
              <Steps items={t.steps} />
              <p className="fine">{t.controls}</p>
            </div>
          </div>
          <Modes t={t} />
        </section>
        <Multiplayer t={t} game={game} />
        <Expedition t={t} game={game} />
        <Workshop lang={lang} t={t} game={game} />
        <Develop t={t} />
      </main>
      <footer>
        <div className="wrap">
          <div className="signature">
            <Mark />
            <div>
              <b>NEXTGEN PUTT</b>
              <span>Created by Johan Caripson</span>
              <span className="devices">{t.devices}</span>
            </div>
          </div>
          <a href={play}>{t.direct}</a>
          <Donate t={game} />
          <Privacy t={game} place="footer" />
          <a href={source}>GitHub</a>
          <a href={license} rel="license">
            GPLv3
          </a>
          <a href="#start" aria-label={t.top} title={t.top} className="to-top">
            <Icon name="up" />
          </a>
        </div>
        <div className="wrap">
          <HomeScreenHelp t={game} />
        </div>
      </footer>
    </>
  )
}
export function mountGuide() {
  document.body.style.cssText = ''
  const guide = createRoot(document.getElementById('root')!)
  guide.render(<Welcome guide={guide} />)
}
