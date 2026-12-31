import { useState, useEffect, type ReactNode } from 'react'
import { license, source } from '../license'
import { songs, scoreFor, concert, theme, type Playlist } from '../audio/suite'
import { placeName, originals } from '../course/catalog'
import { ScreenMode, HomeScreenHelp } from './ScreenMode'
import { Donate } from './Donate'
import { acceptsMovies, screenTitle } from '../premiere/film'
import {
  display,
  resolution,
  qualityName,
  cutFor,
  sizesFor,
  type FilmQuality,
} from '../premiere/renditions'
import { Privacy } from './Privacy'
import { KeyboardGuide } from './KeyboardGuide'
import type { Game } from '../game'
import type { Preferences } from '../storage/preferences'
import { Icon } from './Icon'
import { Logo } from './Home'
import { FrameIntervals, resolutions } from '../render/intervals'
import { downloadJSON } from '../storage/courses'
type BoolSetting =
  | 'chase'
  | 'motionBlur'
  | 'shafts'
  | 'shotEffects'
  | 'muted'
  | 'cheer'
  | 'reduced'
  | 'ghosts'
  | 'comments'
  | 'autoReplay'
  | 'autoNext'
  | 'tips'
type ScaleSetting = 'sensitivity' | 'ambient' | 'effects' | 'music'
export function Switch({
  name,
  value,
  change,
}: {
  name: string
  value: boolean
  change: (v: boolean) => void
}) {
  return (
    <button
      role="switch"
      aria-label={name}
      aria-checked={value}
      className="switch"
      onClick={() => change(!value)}
    >
      <i />
    </button>
  )
}
export function Choices<T extends string>({
  name,
  values,
  value,
  change,
  compact,
  disabled,
}: {
  name: string
  compact?: Record<T, ReactNode>
  disabled?: T
  values: [T, string][]
  value: T
  change: (v: T) => void
}) {
  return (
    <div className="choices" aria-label={name} role="group">
      {values.map(([id, label]) => (
        <button
          key={id}
          onClick={() => change(id)}
          aria-pressed={id === value}
          disabled={id === disabled}
          title={compact && label}
          aria-label={compact && label}
        >
          {compact ? (
            <>
              <span className="choice-long">{label}</span>
              <span className="choice-short" aria-hidden="true">
                {compact[id]}
              </span>
            </>
          ) : (
            label
          )}
        </button>
      ))}
    </div>
  )
}
function Premiere({ g }: { g: Game }) {
  const [screen, setScreen] = useState(display)
  const [choice, choose] = useState<FilmQuality>('auto')
  const t = g.lang
  useEffect(() => {
    const update = () => setScreen(display())
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  const sizes = sizesFor(cutFor(screen))
  const value = choice === 'auto' || sizes.includes(choice) ? choice : 'auto'
  if (!acceptsMovies()) return null
  return (
    <div className="film-options">
      <select
        aria-label={t.film.quality}
        value={value}
        onChange={(e) => choose(sizes.find((n) => String(n) === e.currentTarget.value) ?? 'auto')}
      >
        <option value="auto">
          {t.auto} · {qualityName(resolution(screen))}
        </option>
        {sizes.map((n) => (
          <option value={n} key={n}>
            {n === 2160 ? '4K · 2160p' : qualityName(n)}
          </option>
        ))}
      </select>
      <button className="secondary" onClick={() => screenTitle(t, g.prefs, false, value)}>
        <Icon name="play" size={18} />
        {t.film.watch}
      </button>
    </div>
  )
}
function Measurements({ g }: { g: Game }) {
  const t = g.lang
  const report = g.intervals?.report()
  const set = (on: boolean) => {
    g.intervals = on ? new FrameIntervals() : undefined
    g.changed()
  }
  const format = (n: number) =>
    n.toLocaleString(g.prefs.language, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  return (
    <>
      <div className="setting">
        <span>{t.measure}</span>
        <Switch name={t.measure} value={!!g.intervals} change={set} />
      </div>
      {g.intervals && <small>{t.measureHelp}</small>}
      {report && (
        <div className="frame-report">
          <output>
            <strong>{format(report.fps)} fps</strong>
            <span>
              {report.n} {t.intervals}
            </span>
            <span>P95 · {format(report.p95)} ms</span>
            <span>
              {t.slowest} · {format(report.worst)} ms
            </span>
          </output>
          <button
            className="secondary"
            onClick={() => downloadJSON('nextgen-putt-frames.json', JSON.stringify(report))}
          >
            <Icon name="download" size={18} />
            {t.exportMeasure}
          </button>
          <button className="secondary" onClick={() => set(true)}>
            {t.resetMeasure}
          </button>
        </div>
      )}
    </>
  )
}
function WeatherStatus({ g }: { g: Game }) {
  const world = g.world
  const t = g.lang
  const [state, set] = useState(world?.particles.state ?? 'idle')
  const [resolution, describe] = useState('')
  useEffect(() => {
    if (!world) return
    const update = () => {
      set(world.particles.state)
      const { detail, skyWidth } = world.stats
      const { width, height } = world.canvas
      const hdri = skyWidth ? ' · HDRI ' + Math.round(skyWidth / 1024) + 'K' : ''
      describe(t[detail] + ' · ' + width + ' × ' + height + hdri)
    }
    update()
    // The drawing buffer can rotate while the settings backdrop is paused.
    // Read its actual dimensions immediately, even if a timer is throttled.
    const size = new MutationObserver(update)
    size.observe(world.canvas, { attributes: true, attributeFilter: ['width', 'height'] })
    const timer = window.setInterval(update, 400)
    return () => {
      size.disconnect()
      window.clearInterval(timer)
    }
  }, [world, t])
  return (
    <>
      {resolution && (
        <small className="active-raster">
          {t.activeGraphics} · {resolution}
        </small>
      )}
      <small data-engine={state} role="status">
        {t.particleStates[state]}
      </small>
    </>
  )
}
function Instructions({ g }: { g: Game }) {
  const t = g.lang
  const help = t.helpSections
  const start = g.keyboardHelp ? t.shortcuts.title : g.online?.table ? t.online.title : help.aim
  const topics: [string, ReactNode][] = [
    [help.aim, help[g.prefs.controls]],
    [t.online.title, help.online],
    [t.match, help.local],
    [help.view, help.camera],
    [help.rules, help.penalty],
    [t.studio, help.studio],
    [
      t.shortcuts.title,
      <>
        <p>{help.keys}</p>
        <KeyboardGuide inline g={g} />
      </>,
    ],
  ]
  return (
    <div className="instructions">
      {topics
        .sort(([a], [b]) => Number(b === start) - Number(a === start))
        .map(([title, body]) => (
          <details key={title} name="play-help" open={title === start}>
            <summary>{title}</summary>
            {typeof body === 'string' ? <p>{body}</p> : body}
          </details>
        ))}
    </div>
  )
}

export function Settings({ g }: { g: Game }) {
  const [tab, setTab] = useState<'general' | 'controls' | 'sounds' | 'help' | 'credits'>(
    g.keyboardHelp ? 'help' : 'general',
  )
  const t = g.lang,
    p = g.prefs
  const toggle = (key: BoolSetting, label: string, reverse = false) => (
    <div className="setting">
      <span>{label}</span>
      <Switch
        name={label}
        value={reverse ? !p[key] : p[key]}
        change={(v) => g.option(key, reverse ? !v : v)}
      />
    </div>
  )
  const scale = (key: ScaleSetting, label: string, min = 0, max = 100) => (
    <label className="setting">
      {label}
      <span className="scale">
        <input
          type="range"
          min={min}
          max={max}
          value={Math.round(p[key] * 100)}
          onChange={(e) => g.option(key, +e.target.value / 100)}
        />
        <output>{Math.round(p[key] * 100)}%</output>
      </span>
    </label>
  )
  function options<
    K extends 'language' | 'particles' | 'quality' | 'resolution' | 'controls' | 'side' | 'assist',
  >(key: K, label: string, values: [Preferences[K], string][]) {
    return (
      <div className="setting" data-choice={key}>
        <span>{label}</span>
        <Choices
          name={label}
          values={values}
          value={p[key]}
          disabled={
            key === 'particles' && g.world?.particles.single ? ('webgpu' as Preferences[K]) : undefined
          }
          change={(v) => g.option(key, v)}
        />
      </div>
    )
  }
  return (
    <main className="shade">
      <section className="panel settings-panel" role="dialog" aria-label={t.settings}>
        <header className="panel-heading">
          <h1>{t.settings}</h1>
          <button className="round secondary" aria-label={t.close} onClick={() => g.escape()}>
            <Icon name="close" />
          </button>
        </header>
        <nav className="tabs">
          {(['general', 'controls', 'sounds', 'help', 'credits'] as const).map((item) => (
            <button
              className={tab === item ? 'selected' : ''}
              key={item}
              aria-pressed={tab === item}
              onClick={() => setTab(item)}
            >
              {t[item]}
            </button>
          ))}
        </nav>
        <div className="settings-scroll" key={tab}>
          {tab === 'general' && (
            <>
              {options('language', t.language, [
                ['sv', 'Svenska'],
                ['en', 'English'],
              ])}
              {options('quality', t.graphics, [
                ['auto', t.auto],
                ['low', t.low],
                ['medium', t.medium],
                ['high', t.high],
              ])}
              <small>{t.qualityChange}</small>
              <details className="display-options">
                <summary>{t.sceneOptions}</summary>
                {options('particles', t.airEffects, [
                  ['auto', t.auto],
                  ['webgpu', 'WebGPU'],
                  ['webgl', 'WebGL'],
                  ['off', t.off],
                ])}
                {options(
                  'resolution',
                  t.resolution,
                  resolutions.map((value) => [value, value + '%']),
                )}
                <WeatherStatus g={g} />
                {toggle('chase', t.chase)}
                {toggle('shafts', t.shafts)}
                {toggle('motionBlur', t.motionBlur)}
                <small>{t.effectDetail}</small>
              </details>
              {toggle('reduced', t.reduced)}
              {toggle('shotEffects', t.shotEffects)}
              {toggle('ghosts', t.ghosts)}
              {toggle('comments', t.comments)}
              {toggle('autoReplay', t.autoReplay)}
              {toggle('autoNext', t.autoNext)}
              <Privacy t={t} place="settings" />
              <Measurements g={g} />
              <ScreenMode t={t} surface="settings" />
              <HomeScreenHelp t={t} />
            </>
          )}
          {tab === 'controls' && (
            <>
              {options('controls', t.controls, [
                ['pull', t.pullMode],
                ['swing', t.swingMode],
                ['set', t.setMode],
              ])}
              {p.controls === 'swing' && <small>{t.swingExplain}</small>}
              {options('side', t.side, [
                ['left', t.left],
                ['right', t.right],
              ])}
              {options('assist', t.assist, [
                ['off', t.off],
                ['line', t.line],
                ['bank', t.bank],
              ])}
              {scale('sensitivity', t.sensitivity, 25, 200)}
              {toggle('tips', t.tips)}
              <KeyboardGuide g={g} />
            </>
          )}
          {tab === 'sounds' && (
            <>
              {toggle('muted', t.sound, true)}
              {scale('effects', t.effects)}
              {toggle('cheer', t.cheer)}
              {scale('ambient', t.ambient)}
              {scale('music', t.music)}
              <label className="setting audio-score">
                {t.soundtrack}
                <select
                  aria-label={t.soundtrack}
                  value={p.soundtrack}
                  onChange={(e) => g.option('soundtrack', e.currentTarget.value as Playlist)}
                >
                  <option value="auto">{t.byLocation}</option>
                  <option value={theme}>{songs[theme]} · NEXTGEN PUTT</option>
                  {originals.map(({ place }) => (
                    <option key={place} value={concert[place]}>
                      {songs[concert[place]]} · {placeName(place, t.studioLocations)}
                    </option>
                  ))}
                </select>
              </label>
              <small className="audio-info">
                {p.soundtrack === 'auto' && g.course && (
                  <strong>{songs[scoreFor(g.course.hole.conditions, g.menuMusic)]} · </strong>
                )}
                {t.musicTip}
              </small>
            </>
          )}
          {tab === 'help' && <Instructions g={g} />}
          {tab === 'credits' && (
            <div className="credits-page">
              <Logo />
              <h2>Created by Johan Caripson</h2>
              <p>{t.tagline}</p>
              <small>{t.creditsBody}</small>
              <small>{t.licenseTerms}</small>
              <small>{t.artAttribution}</small>
              <small>NEXTGEN PUTT 1.3 · Three.js · React</small>
              <div className="credits-links">
                <a className="notice-link" href={license} target="_blank" rel="license noreferrer">
                  GPLv3
                </a>
                <a className="notice-link" href={source} target="_blank" rel="noreferrer">
                  {t.sourceCode}
                </a>
                <a
                  className="notice-link"
                  href={import.meta.env.BASE_URL + 'THIRD_PARTY_NOTICES.md'}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t.thirdParty}
                </a>
              </div>
              <Premiere g={g} />
              <Donate t={t} />
            </div>
          )}
        </div>
      </section>
    </main>
  )
}
