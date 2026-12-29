import { useState, type ReactNode } from 'react'
import { songs, scoreFor, concert, theme, type Playlist } from '../audio/suite'
import { placeName, originals } from '../course/catalog'
import { Donate } from './Donate'
import { Privacy } from './Privacy'
import { KeyboardGuide } from './KeyboardGuide'
import type { Game } from '../game'
import type { Preferences } from '../storage/preferences'
import { Icon } from './Icon'
import { Logo } from './Home'
import { FrameIntervals } from '../render/intervals'
import { downloadJSON } from '../storage/courses'
type BoolSetting = 'muted' | 'reduced' | 'ghosts' | 'comments' | 'autoReplay' | 'autoNext' | 'tips'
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
}: {
  name: string
  compact?: Record<T, ReactNode>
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
  function options<K extends 'language' | 'quality' | 'controls' | 'side' | 'assist'>(
    key: K,
    label: string,
    values: [Preferences[K], string][],
  ) {
    return (
      <div className="setting">
        <span>{label}</span>
        <Choices name={label} values={values} value={p[key]} change={(v) => g.option(key, v)} />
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
              {toggle('reduced', t.reduced)}
              {toggle('ghosts', t.ghosts)}
              {toggle('comments', t.comments)}
              {toggle('autoReplay', t.autoReplay)}
              {toggle('autoNext', t.autoNext)}
              <Privacy t={t} place="settings" />
              <Measurements g={g} />
              {document.fullscreenEnabled && (
                <button
                  className="secondary"
                  onClick={() =>
                    void (
                      document.fullscreenElement
                        ? document.exitFullscreen()
                        : document.documentElement.requestFullscreen()
                    ).catch(() => {})
                  }
                >
                  {t.fullscreen}
                </button>
              )}
            </>
          )}
          {tab === 'controls' && (
            <>
              {options('controls', t.controls, [
                ['pull', t.pullMode],
                ['set', t.setMode],
              ])}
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
          {tab === 'help' && (
            <div className="instructions">
              <KeyboardGuide g={g} />
              {t.helpSections.map((p, i) => (
                <p key={i}>
                  <b>{String(i + 1).padStart(2, '0')}</b>
                  {p}
                </p>
              ))}
            </div>
          )}
          {tab === 'credits' && (
            <div className="credits-page">
              <Logo />
              <h2>Created by Johan Caripson</h2>
              <p>{t.tagline}</p>
              <small>{t.creditsBody}</small>
              <small>{t.artAttribution}</small>
              <small>NEXTGEN PUTT 1.3 · Three.js · React</small>
              <Donate t={t} />
              <a
                className="notice-link"
                href={import.meta.env.BASE_URL + 'THIRD_PARTY_NOTICES.md'}
                target="_blank"
                rel="noreferrer"
              >
                {t.thirdParty}
              </a>
            </div>
          )}
        </div>
      </section>
    </main>
  )
}
