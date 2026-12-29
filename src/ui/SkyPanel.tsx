import { useState, useRef, useEffect, useLayoutEffect, type PointerEvent } from 'react'
import { daylightRig } from '../course/sky'
import {
  clamp,
  normalAngle,
  weatherEffects,
  panoramas,
  type Panorama,
  type Weather,
} from '../course/model'
import { dial, azimuth, lightingChoices, type SkyStudio } from '../editor/sky'
import { environments } from '../render/environments'
import type { Game } from '../game'
import { Icon, type SymbolName } from './Icon'
import './sky.css'

type Tab = 'light' | 'wind' | 'time'
const degrees = (n: number) => Math.round(n) + '°'
const percent = (n: number) => Math.round(n * 100) + '%'

function Compass({
  value,
  heading,
  title,
  change,
  studio,
  refresh,
}: {
  value: number
  heading: number
  title: string
  change: (n: number) => void
  studio: SkyStudio
  refresh: () => void
}) {
  const pointer = useRef<number | undefined>(undefined)
  const turn = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointer.current) return
    const box = e.currentTarget.getBoundingClientRect()
    const yaw = dial(
      ((e.clientX - box.left) * 2) / box.width - 1,
      ((e.clientY - box.top) * 2) / box.height - 1,
    )
    if (yaw !== undefined) change(yaw)
  }
  const done = (cancel: boolean, id?: number) => {
    if (pointer.current === undefined || (id !== undefined && pointer.current !== id)) return
    pointer.current = undefined
    studio.release(cancel)
    refresh()
  }
  useEffect(() => {
    const reset = () => done(true)
    window.addEventListener('blur', reset)
    window.addEventListener('orientationchange', reset)
    return () => {
      window.removeEventListener('blur', reset)
      window.removeEventListener('orientationchange', reset)
    }
  })
  return (
    <div
      tabIndex={0}
      role="slider"
      aria-label={title}
      aria-valuetext={degrees(value)}
      aria-valuemin={-180}
      aria-valuemax={180}
      aria-valuenow={Math.round(value)}
      className="wind-rose"
      onKeyDown={(e) => {
        const key = e.key
        const step = e.shiftKey ? 10 : 1
        if (key === 'ArrowLeft' || key === 'ArrowDown') change(normalAngle(Math.round(value) - step))
        else if (key === 'ArrowRight' || key === 'ArrowUp')
          change(normalAngle(Math.round(value) + step))
        else if (key === 'Home') change(0)
        else if (key === 'End') change(180)
        else return
        e.stopPropagation()
        e.preventDefault()
      }}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0 || pointer.current !== undefined) {
          done(true)
          return
        }
        e.currentTarget.setPointerCapture(e.pointerId)
        pointer.current = e.pointerId
        studio.begin()
        turn(e)
      }}
      onPointerMove={turn}
      onPointerUp={(e) => {
        turn(e)
        done(false, e.pointerId)
      }}
      onPointerCancel={(e) => done(true, e.pointerId)}
      onLostPointerCapture={(e) => done(true, e.pointerId)}
    >
      <svg viewBox="0 0 124 124" aria-hidden="true">
        <circle cx="62" cy="62" r="60" fill="#051c2e" stroke="#7196a678" />
        {Array.from({ length: 36 }, (_, i) => (
          <path
            key={i}
            d={i % 9 ? 'M62 7v4' : 'M62 6v10'}
            stroke={i % 9 ? '#537989' : '#c3d9d9'}
            strokeWidth={i % 9 ? 1 : 2}
            transform={`rotate(${i * 10},62,62)`}
          />
        ))}
        <path
          d="M56 19 62 13 68 19M62 13v48"
          stroke="#effcff"
          strokeDasharray="3 2"
          strokeWidth="1.75"
          fill="none"
          transform={`rotate(${heading},62,62)`}
        />
        <g transform={`rotate(${value},62,62)`}>
          <path
            d="M62 103V19M52 32 62 16 72 32"
            stroke="currentColor"
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="62" cy="17" r="6" fill="currentColor" />
        </g>
        <circle cx="62" cy="62" r="7" stroke="currentColor" strokeWidth="3" fill="#051c2e" />
      </svg>
    </div>
  )
}

export function SkyPanel({ g }: { g: Game }) {
  const s = g.studio!,
    m = s.survey!,
    studio = m.sky!,
    t = g.lang,
    b = t.sky
  const [tab, go] = useState<Tab>('light')
  const [hidden, hide] = useState(false)
  const top = useRef<HTMLElement>(null)
  const panel = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const cap = top.current,
      sheet = panel.current
    if (!cap || !sheet) {
      studio.framing = undefined
      return
    }
    const fit = () => {
      const tools = cap.getBoundingClientRect()
      const box = sheet.getBoundingClientRect()
      const w = innerWidth,
        h = innerHeight
      // Frame the playable scene between the real, safe-area-aware toolbars.
      const wide = box.left > w * 0.38
      const strip = tools.height > tools.width
      const left = strip ? tools.right : 0,
        right = wide ? box.left : w
      const limit = wide ? h : box.top
      const start = strip || wide ? 0 : tools.bottom
      const ratio = clamp((limit - start) / h, 0.32, 1)
      studio.framing = {
        shotHeight: wide ? clamp((right - left) / h, 0.64, 1) : Math.min(0.68, ratio * 1.235),
        offsetX: 0.5 - (left + right) / (2 * w),
        offsetY: wide ? (strip ? 0.071 : 0.024) : 0.5 - (start + 0.491 * (limit - start)) / h,
      }
    }
    const observer = new ResizeObserver(fit)
    observer.observe(cap)
    observer.observe(sheet)
    window.addEventListener('resize', fit)
    fit()
    return () => {
      window.removeEventListener('resize', fit)
      observer.disconnect()
      studio.framing = undefined
    }
  }, [studio, hidden])
  const { edited: env, sample } = studio
  const rig = daylightRig(
    env,
    environments[env.place].palette[4],
    innerWidth / innerHeight,
    env.daylight,
  )
  const refresh = () => s.invalidate()
  const run = (action: () => void) => () => {
    action()
    refresh()
  }
  const button = (
    name: SymbolName,
    label: string,
    onClick: () => void,
    pressed?: boolean,
    disabled = false,
  ) => (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={run(onClick)}
    >
      <Icon name={name} size={19} />
    </button>
  )
  const slider = (
    title: string,
    value: number,
    max: number,
    step: number,
    unit: string,
    change: (v: number) => void,
    record = true,
  ) => (
    <label className="sky-slider">
      <span>
        {title}
        <output>{unit}</output>
      </span>
      <input
        type="range"
        min="0"
        max={max}
        step={step}
        value={clamp(value, 0, max)}
        aria-label={title}
        aria-valuetext={unit}
        onChange={(e) => {
          change(e.currentTarget.valueAsNumber)
          refresh()
        }}
        onPointerDown={() => record && studio.begin()}
        onPointerUp={() => record && studio.release()}
        onPointerCancel={() => {
          if (record) studio.release(true)
          refresh()
        }}
        onLostPointerCapture={() => record && studio.release()}
        onBlur={() => record && studio.release()}
      />
    </label>
  )
  const compass = (wind: boolean) => {
    const angle = wind ? normalAngle(env.bearing) : rig.yaw
    const change = (n?: number) => {
      if (wind) studio.set({ bearing: normalAngle(n ?? 0) })
      else studio.set({ sky: azimuth(env, n) })
      refresh()
    }
    const label = wind ? t.windDir : b.direction
    return (
      <>
        <div className={'sky-compass ' + (wind ? 'flow' : 'lamp')}>
          <Compass
            value={angle}
            heading={m.heading}
            title={label}
            change={change}
            studio={studio}
            refresh={refresh}
          />
          <div>
            <span>
              {label} <output>{degrees(angle)}</output>
            </span>
            <button type="button" onClick={() => change(normalAngle(Math.round(m.heading)))}>
              {wind ? b.same : b.face}
            </button>
            <button
              type="button"
              onClick={() => change(wind ? normalAngle(Math.round(m.heading) + 180) : undefined)}
            >
              {wind ? b.against : b.local}
            </button>
          </div>
        </div>
        <small>{wind ? b.windHelp : b.faceHelp}</small>
      </>
    )
  }
  const wind = sample.wind
  return (
    <>
      <header ref={top} className="sky-cap">
        {button('close', t.cancel, () => s.endSky(false))}
        <button
          type="button"
          className="sky-compare"
          aria-label={b.compare}
          aria-pressed={studio.compare}
          disabled={!studio.changed}
          onClick={run(() => {
            studio.compare = !studio.compare
          })}
        >
          <Icon name="swap" size={18} />
          {studio.compare ? b.original : b.after}
        </button>
        {button(hidden ? 'sliders' : 'eyeOff', hidden ? b.show : b.hide, () => hide(!hidden))}
        {button('picture', b.photo, () => g.takePhoto())}
        <button type="button" className="sky-apply" aria-label={b.save} onClick={() => s.endSky(true)}>
          <Icon name="tick" size={19} />
          <span>{t.draw.apply}</span>
        </button>
      </header>
      {m.photoError && (
        <span role="alert" className="shot-error">
          {t.survey.failed}
        </span>
      )}
      {!hidden && (
        <aside ref={panel} className="sky-panel" aria-label={b.title}>
          <div className="sky-caption">
            <h2>{b.title}</h2>
            {button('undo', t.undo, () => studio.undo(), undefined, !studio.canUndo)}
            {button('redo', t.redo, () => studio.redo(), undefined, !studio.canRedo)}
            {button('refresh', b.return, () => studio.reset(), undefined, !studio.changed)}
          </div>
          <div className="sky-tabs">
            {(['light', 'wind', 'time'] as const).map((id, i) => (
              <button type="button" key={id} aria-pressed={id === tab} onClick={() => go(id)}>
                <Icon name={(['sunshine', 'wind', 'clock'] as const)[i]} size={17} />
                {[b.light, t.wind, b.time][i]}
              </button>
            ))}
          </div>
          <div className="sky-scroll" key={tab}>
            {studio.compare && (
              <button
                type="button"
                className="sky-original"
                onClick={run(() => {
                  studio.compare = false
                })}
              >
                <Icon name="swap" size={18} />
                {b.original} → {b.after}
              </button>
            )}
            {tab === 'light' && (
              <>
                <div className="sky-swatches" role="group" aria-label={b.presets}>
                  {lightingChoices.map((choice, i) => (
                    <button
                      key={choice}
                      type="button"
                      data-choice={choice}
                      aria-pressed={studio.preset === choice}
                      onClick={run(() => studio.choose(choice, m.heading))}
                    >
                      <span aria-hidden="true" />
                      {b.choices[i]}
                    </button>
                  ))}
                </div>
                <label className="sky-select">
                  {b.panorama}
                  <select
                    data-sky-map=""
                    value={env.sky?.panorama ?? ''}
                    onChange={(e) => {
                      studio.panorama((e.currentTarget.value || undefined) as Panorama | undefined)
                      refresh()
                    }}
                  >
                    <option value="">{b.localSky}</option>
                    {panoramas.map((id) => (
                      <option value={id} key={id}>
                        {b.captures[id]}
                      </option>
                    ))}
                  </select>
                </label>
                {slider(t.daylight, env.daylight, 1, 0.001, percent(env.daylight), (daylight) =>
                  studio.set({ daylight }),
                )}
                {compass(false)}
                {env.sky && env.sky.mode !== 'local' && (
                  <>
                    {slider(
                      b.phase,
                      env.sky.phase ?? 0.5,
                      1,
                      0.01,
                      percent(env.sky.phase ?? 0.5),
                      (phase) => studio.set({ sky: { ...env.sky!, phase } }),
                    )}
                    <small>
                      {b.moon} · {percent(rig.illumination)}. {b.night}
                    </small>
                  </>
                )}
                {slider(t.lights, env.lights, 2, 0.05, percent(env.lights), (lights) =>
                  studio.set({ lights }),
                )}
                <label className="sky-select">
                  {t.effectLabel}
                  <select
                    value={env.weather ?? ''}
                    onChange={(e) => {
                      const effect = e.currentTarget.value as Weather
                      studio.set({ weather: effect || undefined })
                      refresh()
                    }}
                  >
                    <option value="">{t.localWeather}</option>
                    {weatherEffects.map((effect) => (
                      <option key={effect} value={effect}>
                        {t.effectsByName[effect]}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
            {tab === 'wind' && (
              <>
                <div className="sky-actual">
                  <Icon name="wind" size={20} />
                  {b.actual}
                  <b>
                    {wind.speed.toFixed(1)} m/s · {degrees(normalAngle(wind.bearing))}
                  </b>
                </div>
                {compass(true)}
                {slider(b.speed, env.wind, 16, 0.05, env.wind.toFixed(2) + ' m/s', (wind) =>
                  studio.set({ wind }),
                )}
                {slider(t.windGust, env.gust, 1, 0.01, percent(env.gust), (gust) =>
                  studio.set({ gust }),
                )}
                <small>
                  {b.playSeed} · {studio.seed}
                </small>
              </>
            )}
            {tab === 'time' && (
              <>
                <div className="sky-timeline">
                  {button(studio.running ? 'pause' : 'play', studio.running ? t.pause : b.run, () =>
                    studio.play(),
                  )}
                  {slider(
                    b.preview,
                    studio.seconds,
                    132,
                    0.01,
                    sample.seconds.toFixed(1) + ' s',
                    (pos) => studio.seek(pos),
                    false,
                  )}
                </div>
                <div className="sky-rates" role="group" aria-label={b.rate}>
                  {[1, 4, 12].map((rate) => (
                    <button
                      type="button"
                      key={rate}
                      aria-pressed={studio.rate === rate}
                      onClick={run(() => {
                        studio.rate = rate
                      })}
                    >
                      {rate}×
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="sky-toggle"
                  aria-pressed={env.cycle}
                  onClick={run(() => studio.set({ cycle: !env.cycle }))}
                >
                  <Icon name="sunshine" size={19} />
                  {b.clock}
                  <output>{percent(sample.daylight)}</output>
                </button>
                <small>{b.timestamp}</small>
                {slider(b.camera, m.progress, 1, 0.001, percent(m.progress), (v) => m.seek(v), false)}
                <button
                  type="button"
                  className="sky-toggle"
                  aria-pressed={m.showBall}
                  onClick={run(() => {
                    m.showBall = !m.showBall
                  })}
                >
                  <Icon name={m.showBall ? 'eye' : 'eyeOff'} size={19} />
                  {b.showBall}
                </button>
              </>
            )}
          </div>
        </aside>
      )}
    </>
  )
}
