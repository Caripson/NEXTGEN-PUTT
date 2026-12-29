import { useMemo } from 'react'
import type { Lab } from '../editor/lab'
import type { StudyPoint } from '../editor/study'
import type { Game } from '../game'
import type { Language } from '../lang/en'
import { lossKey } from '../replay/immersion'
import { speedOf } from '../simulation/physics'
import { HZ } from '../simulation/world'
import { Icon, type SymbolName } from './Icon'
import { NumberField } from './Fields'
import './lab.css'
import { ShotMap } from './ShotMap'

function plot(line: StudyPoint[], value: 'speed' | 'y') {
  const last = line.at(-1)!.frame || 1
  const base = Math.min(0, ...line.map((p) => p[value]))
  const max = Math.max(...line.map((p) => p[value])) - base
  return (
    'M' +
    line
      .map(
        (p) =>
          ((p.frame / last) * 300).toFixed(2) +
          ' ' +
          (72 - (66 * (p[value] - base)) / Math.max(0.05, max)).toFixed(2),
      )
      .join('L')
  )
}
function Plot({ l, t }: { l: Lab; t: Language }) {
  const line = l.result?.track.line
  const paths = useMemo(() => (line ? [plot(line, 'speed'), plot(line, 'y')] : ['', '']), [line])
  const max = l.result?.clip.length || 1
  const a = l.state
  const stamp = (l.cursor / HZ).toFixed(2)
  const d = t.lab
  return (
    <section className="lab-chart">
      <div>
        <span>
          {t.speed} <strong>{a ? speedOf(a.ball).toFixed(2) : '–'} m/s</strong>
        </span>
        <span>
          {d.height} <strong>{a ? a.ball.y.toFixed(2) : '–'} m</strong>
        </span>
      </div>
      <svg viewBox="0 0 300 78" preserveAspectRatio="none" role="img" aria-label={d.chart}>
        <path d="M75 0V78M150 0V78M225 0V78M0 26H300M0 52H300" stroke="#f1ffff21" />
        {paths.map((d, i) => (
          <path
            key={i}
            d={d}
            fill="none"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            stroke={i ? '#ffcd62' : '#6bffe1'}
          />
        ))}
        <path d={'M' + (l.cursor * 300) / max + ' 0V78'} stroke="#fff9dc" strokeWidth="2.4" />
      </svg>
      <div>
        <span>
          {stamp} / {(max / HZ).toFixed(2)} s
        </span>
        <span>
          <Icon name="wind" size={15} />{' '}
          {a ? a.time.wind.speed.toFixed(1) + ' m/s · ' + Math.round(a.time.wind.bearing) + '°' : '–'}
        </span>
      </div>
      <div className="lab-playback">
        <input
          aria-label={d.timeline}
          aria-valuetext={stamp + ' s'}
          type="range"
          min={0}
          step={1}
          max={max}
          value={Math.round(l.cursor)}
          disabled={!l.ready}
          onChange={(e) => l.seek(+e.currentTarget.value)}
        />
        <button
          type="button"
          className="studio-btn"
          aria-label={d.speed}
          aria-pressed={l.rate < 1}
          onClick={() => l.switchSpeed()}
        >
          {l.rate}×
        </button>
      </div>
    </section>
  )
}

function Analysis({ l, t }: { l: Lab; t: Language }) {
  const a = l.result
  const b = t.lab
  const c = a?.clip
  let n = 0
  return (
    <>
      <Plot t={t} l={l} />
      {a && c && (
        <>
          <div className="lab-stats">
            <span>
              {b.path}
              <b>{a.track.metres.toFixed(2)} m</b>
            </span>
            <span>
              {b.peak}
              <b>{a.track.peak.toFixed(2)} m</b>
            </span>
            <span>
              {b.air}
              <b>{a.track.airborne.toFixed(2)} s</b>
            </span>
            <span>
              {b.event.bank}
              <b>{a.track.banks}</b>
            </span>
          </div>
          <h3>{b.events}</h3>
          <div className="lab-events">
            {c.events.map((e, i) => {
              const id = e.kind === 'bank' || e.kind === 'land' || e.kind === 'lip' ? ++n : undefined
              const frame = e.kind === 'hit' ? 0 : Math.min(c.length, e.tick - c.shot.tick + 1)
              return (
                <button
                  key={i}
                  type="button"
                  disabled={!l.ready}
                  data-event={e.kind}
                  onClick={() => l.seek(frame)}
                >
                  {id ? <b>{id}</b> : <Icon name="clock" size={17} />}
                  {b.event[e.kind]}
                  <span>{(frame / HZ).toFixed(2)} s</span>
                  <Icon name="chevron" size={16} />
                </button>
              )
            })}
          </div>
        </>
      )}
    </>
  )
}
function Controls({ l, t }: { l: Lab; t: Language }) {
  const b = t.lab
  const { yaw, power, tick } = l.shot
  const slider = (
    name: string,
    unit: string,
    value: number,
    min: number,
    max: number,
    step: number,
    change: (value: number) => void,
  ) => (
    <div className="lab-dial">
      <NumberField {...{ name, unit, value, min, max, step, change }} />
      <input
        aria-label={name + ' · ' + b.tune}
        aria-valuetext={+value.toFixed(3) + ' ' + unit}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => change(+e.currentTarget.value)}
      />
    </div>
  )
  return (
    <>
      {slider(t.power, '%', power * 100, 1, 100, 0.1, (n) => l.set({ power: n / 100 }))}
      {slider(t.heading, '°', yaw, -180, 180, 0.1, (n) => l.set({ yaw: n }))}
      {slider(b.time, 's', tick / HZ, 0, 30, 0.05, (n) => l.set({ tick: n * HZ }))}
      <details className="array-controls lab-seed">
        <summary>
          <Icon name="wind" size={17} />
          {b.seed} · {l.settings.seed}
          <Icon name="down" size={15} />
        </summary>
        {!l.history.length && (
          <NumberField
            name={b.seed}
            value={l.settings.seed}
            min={0}
            max={0xffffffff}
            step={1}
            change={(n) => l.seed(n)}
          />
        )}
        <p>{b.seedHelp}</p>
      </details>
      <p>{b.aim}</p>
      <div className="lab-key">
        <span>{b.ground}</span>
        <span>{b.air}</span>
      </div>
    </>
  )
}

export function ShotLab({ g }: { g: Game }) {
  const s = g.studio!,
    l = s.lab!,
    t = g.lang,
    b = t.lab
  const tab = l.tab
  const ref = l.settings.reference
  const a = l.result
  const p = a?.clip
  const outcome = l.failed
    ? b.error
    : !p
      ? b.calculate
      : p.outcome === 'sunk'
        ? t.sunk
        : p.outcome === 'water'
          ? t[lossKey(p)]
          : p.outcome === 'fault'
            ? t.fault
            : a?.done
              ? t.limit
              : b.left + ' ' + p.remaining.toFixed(2) + ' m'
  const button = (
    name: SymbolName,
    label: string,
    onClick: () => void,
    disabled = false,
    pressed?: boolean,
  ) => (
    <button
      className="studio-btn"
      {...{ onClick, disabled }}
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
    >
      <Icon name={name} size={19} />
    </button>
  )
  const toggle = () => {
    s.drawer = !s.drawer
    s.invalidate()
  }
  return (
    <>
      <header className="studio-header drawing-head">
        {button('back', b.edit, () => s.closeLab())}
        <div className="studio-name">
          <small>COURSE STUDIO</small>
          <strong>{s.small && innerWidth < 390 ? b.short : b.title}</strong>
        </div>
        <span className="studio-save">{s.d.hole.name}</span>
        <div className="history-tools">
          {button('flag', b.tee, () => l.back(true), !l.history.length)}
          {button('undo', b.previous, () => l.back(), !l.history.length)}
        </div>
        <button
          type="button"
          className="primary commit-path"
          onClick={() => {
            s.closeLab()
            void g.testDraft()
          }}
        >
          <Icon name="play" size={17} />
          {t.test}
        </button>
      </header>
      <aside className="tools-panel panel-right drawing-controls" aria-label={b.title}>
        <div
          className="draw-status"
          role="status"
          aria-busy={l.pending}
          data-issue={l.failed || p?.outcome === 'water' || p?.outcome === 'fault'}
        >
          <span>
            {b.stroke} {l.lie.strokes + 1} · {outcome}
          </span>
          {s.small && button(s.drawer ? 'down' : 'sliders', b.adjust, toggle, false, s.drawer)}
        </div>
        {(!s.small || s.drawer) && (
          <>
            <div className="lab-tabs">
              <button type="button" aria-pressed={tab === 'tune'} onClick={() => l.show('tune')}>
                <Icon name="sliders" size={18} />
                {b.tune}
              </button>
              <button type="button" aria-pressed={tab === 'data'} onClick={() => l.show('data')}>
                <Icon name="trajectory" size={18} />
                {b.data}
              </button>
              <button type="button" aria-pressed={tab === 'map'} onClick={() => l.show('map')}>
                <Icon name="grid" size={18} />
                {t.map.title}
              </button>
            </div>
            <div className="studio-body" key={tab}>
              <div className="properties lab-body">
                {tab === 'tune' && <Controls l={l} t={t} />}
                {tab === 'data' && <Analysis l={l} t={t} />}
                {tab === 'map' && <ShotMap l={l} t={t} />}
                <div className="lab-actions">
                  <button
                    type="button"
                    disabled={!ref && !l.ready}
                    aria-pressed={!!ref}
                    onClick={() => l.toggleReference()}
                  >
                    <Icon name="save" size={16} />
                    {ref ? b.pinned : b.pin}
                  </button>
                  <button
                    type="button"
                    disabled={!l.ready || a?.done}
                    onClick={() => {
                      l.next()
                      l.show('tune')
                    }}
                  >
                    {b.from}
                    <Icon name="chevron" size={16} />
                  </button>
                </div>
                {ref && (
                  <div className="lab-comparison">
                    <b>
                      {b.compare} · {b.stroke} {ref.stroke} · v{ref.revision}
                    </b>
                    <span>
                      {+(ref.shot.power * 100).toFixed(2)}% · {+ref.shot.yaw.toFixed(2)}° ·{' '}
                      {(ref.shot.tick / HZ).toFixed(2)} s
                    </span>
                    <span>
                      {b.path} {ref.metres.toFixed(2)} m
                    </span>
                    <span>
                      {b.seed} {ref.seed} ·{' '}
                      {ref.outcome === 'sunk'
                        ? t.sunk
                        : ref.outcome === 'water'
                          ? t[lossKey(ref)]
                          : ref.outcome === 'fault'
                            ? t.fault
                            : b.left + ' ' + ref.remaining.toFixed(2) + ' m'}
                    </span>
                  </div>
                )}
                <p>{b.note}</p>
              </div>
            </div>
          </>
        )}
      </aside>
      <div className="studio-viewbar">
        {button(
          l.playing ? 'pause' : 'play',
          l.playing ? t.pause : t.play,
          () => l.play(),
          !l.ready,
          l.playing,
        )}
        {button(
          'pan',
          t.pan,
          () => {
            s.pan = !s.pan
            s.invalidate()
          },
          false,
          s.pan,
        )}
        {button('focus', t.fit, () => s.fit())}
        {button('minus', t.zoomOut, () => s.zoom(1.24))}
        {button('plus', t.zoomIn, () => s.zoom(1 / 1.24))}
        {button('cube', '3D', () => s.inspect(), false, s.d.view.inspect)}
      </div>
    </>
  )
}
