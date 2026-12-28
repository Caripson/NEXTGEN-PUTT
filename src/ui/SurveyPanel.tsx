import { SkyPanel } from './SkyPanel'
import { useState } from 'react'
import { DECK, WATER } from '../course/geometry'
import { swatches } from '../course/finishes'
import { normalAngle, surfaces } from '../course/model'
import type { Survey } from '../editor/survey'
import type { Game } from '../game'
import type { Language } from '../lang/en'
import { Icon, type SymbolName } from './Icon'
import './survey.css'

const metres = (n: number) => n.toFixed(2) + ' m'
const tilt = (n: number) => +(n * 100).toFixed(1) + '%'
const control = (
  icon: SymbolName,
  label: string,
  onClick: () => void,
  pressed?: boolean,
  disabled = false,
) => (
  <button
    type="button"
    className="studio-btn"
    aria-label={label}
    title={label}
    onClick={onClick}
    aria-pressed={pressed}
    disabled={disabled}
  >
    <Icon name={icon} size={19} />
  </button>
)

function Elevation({ m, t, refresh }: { m: Survey; t: Language; refresh: () => void }) {
  const cut = m.cut,
    at = m.at,
    b = t.survey
  const x = (t: number) => +(6 + 288 * t).toFixed(2)
  const span = Math.max(0.56, cut.high - cut.low)
  const y = (v: number) => +(83 - (68 * (v - cut.low)) / span).toFixed(2)
  const polygon = (s: number, e: number, a: number, d: number, h: number) =>
    'M' +
    x(s) +
    ' ' +
    y(a) +
    'L' +
    x(e) +
    ' ' +
    y(d) +
    'V' +
    y(d + h) +
    'L' +
    x(s) +
    ' ' +
    y(a + h) +
    'Z'
  const pointAt = (element: SVGSVGElement, clientX: number) => {
    const bounds = element.getBoundingClientRect()
    m.seek(((300 * (clientX - bounds.left)) / bounds.width - 6) / 288)
    refresh()
  }
  let ground = '',
    roofs = '',
    seams = '',
    walls = ''
  for (const s of cut.slices) {
    const deck = polygon(s.start, s.end, s.y0, s.y1, -DECK)
    if (s.roof) roofs += deck
    else {
      ground += deck
      seams += 'M' + x(s.start) + ' ' + y(s.y0) + 'L' + x(s.end) + ' ' + y(s.y1)
    }
  }
  for (const s of cut.rails) walls += polygon(s.start, s.end, s.y0, s.y1, s.height)
  return (
    <>
      <div className="section-title">
        <strong>{b.profile}</strong>
        <output>{metres(cut.length * m.progress)}</output>
      </div>
      <div className="section-chart">
        <svg
          viewBox="0 0 300 94"
          preserveAspectRatio="none"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            pointAt(e.currentTarget, e.clientX)
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) pointAt(e.currentTarget, e.clientX)
          }}
          role="img"
          aria-label={b.profile}
        >
          <path d="M6 22H294M6 48H294M6 74H294" fill="none" stroke="#92d7ef52" strokeDasharray="2 4" />
          {cut.gaps.map(([a, z], i) => (
            <g key={i}>
              <rect x={x(a)} y={8} width={x(z) - x(a)} height={77} fill="#e69f422d" />
              <path
                d={'M' + x(a) + ' ' + y(WATER) + 'H' + x(z)}
                fill="none"
                stroke="#49c6fe"
                strokeWidth="2"
              />
              <path d={'M' + x(a) + ' 86H' + x(z)} fill="none" stroke="#ffb562" strokeWidth="3" />
            </g>
          ))}
          <path d={ground} fill="#226d68" />
          <path d={roofs} fill="#7faaca" stroke="#a1d9e5" strokeWidth=".8" />
          <path d={seams} stroke="#8affce" strokeWidth="2.6" fill="none" />
          {([...surfaces, 'water'] as const).map((kind) => (
            <path
              key={kind}
              data-surface={kind}
              fill="none"
              strokeWidth="4"
              stroke={swatches[kind]}
              d={cut.patches
                .filter((q) => q.paint === kind)
                .map((s) => 'M' + x(s.start) + ' ' + y(s.y0) + 'L' + x(s.end) + ' ' + y(s.y1))
                .join('')}
            />
          ))}
          <path d={walls} fill="#ff827a" stroke="#ff827a" strokeWidth="1.4" />
          <path d={'M' + x(m.progress) + ' 3V91'} stroke="#ffffffb9" strokeWidth="1.4" />
          {at.floor && (
            <circle
              cx={x(m.progress)}
              cy={y(at.p.y)}
              r={4.5}
              fill="#fffdf3"
              stroke="#122d42"
              strokeWidth="2"
            />
          )}
        </svg>
        <input
          type="range"
          min="0"
          max="1"
          step=".001"
          aria-label={b.along}
          aria-valuetext={metres(cut.length * m.progress)}
          value={m.progress}
          onChange={(e) => {
            m.seek(+e.currentTarget.value)
            refresh()
          }}
        />
      </div>
    </>
  )
}

function MarkActions({ g }: { g: Game }) {
  const s = g.studio!,
    m = s.survey!,
    t = g.lang,
    b = t.survey
  const { floor } = m.at
  const dry = floor && floor.surface !== 'water'
  return (
    <section className="probe-mark">
      <strong>{b.place}</strong>
      <div>
        <button type="button" disabled={!dry} onClick={() => s.closeSurvey('tee')}>
          {b.start}
        </button>
        <button type="button" disabled={!dry} onClick={() => s.closeSurvey('cup')}>
          {b.cup}
        </button>
      </div>
      {m.fault ? <p role="alert">{t.problems[m.fault]}</p> : <small>{b.direction}</small>}
    </section>
  )
}

function Lens({ g }: { g: Game }) {
  const s = g.studio!,
    m = s.survey!,
    t = g.lang,
    b = t.survey
  const [open, expand] = useState(false)
  const refresh = () => s.invalidate()
  const at = m.at
  return (
    <>
      <header className="shot-nav">
        {control('back', b.back, () => s.previewShot(false))}
        <span>
          {b.camera}
          <strong>{+normalAngle(m.heading).toFixed(1)}°</strong>
        </span>
        {control('refresh', t.reset, () => {
          m.heading = m.initialHeading
          m.zoom = 1
          m.pitch = 0
          refresh()
        })}
        {control('sliders', b.options, () => expand(!open), open)}
        <button
          className="save-photo"
          type="button"
          title={b.save}
          aria-label={b.save}
          onClick={() => g.takePhoto()}
        >
          <Icon name="picture" size={21} />
          <span>PNG</span>
        </button>
      </header>
      {m.photoError && (
        <span className="shot-error" role="alert">
          {b.failed}
        </span>
      )}
      {open && (
        <aside className="shot-settings" aria-label={b.options}>
          <div className="section-title">
            <b>{b.options}</b>
            {control('close', t.close, () => expand(false))}
          </div>
          <p>{b.hint}</p>
          <label>
            {t.daylight}
            <output>{Math.round(m.sunlight * 100)}%</output>
            <input
              aria-label={b.sky}
              type="range"
              value={m.sunlight}
              min=".03"
              max="1"
              step=".01"
              onChange={(e) => {
                m.sunlight = +e.currentTarget.value
                refresh()
              }}
            />
          </label>
          <button
            type="button"
            aria-pressed={m.showBall}
            onClick={() => {
              m.showBall = !m.showBall
              refresh()
            }}
          >
            <Icon name={m.showBall ? 'tick' : 'eyeOff'} size={18} />
            {b.show}
          </button>
          <button
            type="button"
            onClick={() => {
              m.heading = normalAngle(m.heading + 180)
              refresh()
            }}
          >
            <Icon name="swap" size={18} />
            {b.reverse}
          </button>
          <button type="button" onClick={() => s.startSky(g.prefs.reduced)}>
            <Icon name="sunshine" size={18} />
            {t.sky.title}
          </button>
          <MarkActions g={g} />
        </aside>
      )}
      <div className="shot-seat">
        {control('minus', t.zoomOut, () => s.zoom(1.13))}
        <label>
          <span>
            <b>A</b>
            <output>{at.floor ? metres(m.progress * m.cut.length) : b.air}</output>
            <b>B</b>
          </span>
          <input
            type="range"
            min="0"
            max="1"
            step=".001"
            aria-label={b.along}
            aria-valuetext={metres(m.progress * m.cut.length)}
            value={m.progress}
            onChange={(e) => {
              m.seek(+e.currentTarget.value)
              refresh()
            }}
          />
        </label>
        {control('plus', t.zoomIn, () => s.zoom(1 / 1.13))}
      </div>
    </>
  )
}

export function SurveyPanel({ g }: { g: Game }) {
  const s = g.studio!,
    m = s.survey!,
    t = g.lang,
    b = t.survey
  if (m.sky) return <SkyPanel g={g} />
  if (m.inView) return <Lens g={g} />
  const { cut, at } = m
  const { floor, layers } = at
  const refresh = () => s.invalidate()
  const ready = floor && floor.surface !== 'water'
  const material = !floor
    ? b.air
    : floor.surface === 'water'
      ? b.water
      : t.surfaces[surfaces.indexOf(floor.surface)]
  const info = (name: string, value: string) => (
    <span>
      {name}
      <strong>{value}</strong>
    </span>
  )
  return (
    <>
      <header className="studio-header drawing-head">
        {control('back', b.close, () => s.closeSurvey())}
        <div className="studio-name">
          <small>COURSE STUDIO</small>
          <strong>{s.small && innerWidth < 390 ? b.short : b.title}</strong>
        </div>
        <span className="studio-save">{s.d.hole.name}</span>
        <div className="history-tools">
          {control('refresh', b.preset, () => {
            m.reset()
            refresh()
          })}
          {control('swap', b.flip, () => {
            m.swap()
            refresh()
          })}
        </div>
        <button
          type="button"
          className="primary commit-path"
          disabled={!ready}
          onClick={() => s.previewShot(true)}
        >
          <Icon name="camera" size={18} />
          {b.camera}
        </button>
      </header>
      <aside className="tools-panel panel-right drawing-controls" aria-label={b.title}>
        <div className="draw-status">
          <Icon name="section" size={20} />
          <span>
            {metres(cut.length)} · {+m.yaw.toFixed(1)}°
          </span>
          {s.small &&
            control(
              s.drawer ? 'down' : 'sliders',
              b.map,
              () => {
                s.drawer = !s.drawer
                refresh()
              },
              s.drawer,
            )}
        </div>
        {(!s.small || s.drawer) && (
          <div className="studio-body">
            <div className="properties ruler-body">
              <div className="pin-select">
                {([0, 1] as const).map((i) => (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={m.active === i}
                    aria-label={b.station + (i ? ' B' : ' A')}
                    onClick={() => {
                      m.select(i)
                      refresh()
                    }}
                  >
                    <b>{i ? 'B' : 'A'}</b>
                    <span>
                      X {+m.pins[i].x.toFixed(2)}
                      <br />Z {+m.pins[i].z.toFixed(2)}
                    </span>
                  </button>
                ))}
              </div>
              <small>{b.pick}</small>
              <Elevation {...{ t, m, refresh }} />
              {layers.length > 1 && (
                <label className="prop-field">
                  {b.switch}
                  <select
                    aria-label={b.switch}
                    value={floor?.y}
                    onChange={(e) => {
                      m.level(+e.target.value)
                      refresh()
                    }}
                  >
                    {layers.map((q) => (
                      <option key={q.id + '-' + q.y} value={q.y}>
                        {metres(q.y)} ·{' '}
                        {q.surface === 'water' ? b.water : t.surfaces[surfaces.indexOf(q.surface)]}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className="probe-data">
                {info(b.length, metres(cut.length))}
                {info(b.rise, metres(cut.rise))}
                {info(b.gap, metres(cut.gap))}
                {info(b.headroom, floor?.clearance == null ? '—' : metres(floor.clearance))}
                {info(b.level, floor ? metres(floor.y) : '—')}
                {info(b.grade, floor ? tilt(floor.grade) : '—')}
              </div>
              <div className="section-title">
                <strong>{b.ground}</strong>
                <b>{material}</b>
              </div>
              <small>{b.legend}</small>
              <MarkActions g={g} />
            </div>
          </div>
        )}
      </aside>
      <div className="studio-viewbar">
        {control(
          'contour',
          b.arrows,
          () => {
            m.lines = !m.lines
            refresh()
          },
          m.lines,
          s.d.view.inspect,
        )}
        {control(
          'pan',
          t.pan,
          () => {
            s.pan = !s.pan
            refresh()
          },
          s.pan,
        )}
        {control('focus', t.fit, () => s.fit())}
        {control('minus', t.zoomOut, () => s.zoom(1.24))}
        {control('plus', t.zoomIn, () => s.zoom(1 / 1.24))}
        {control('cube', '3D', () => s.inspect(), s.d.view.inspect)}
      </div>
    </>
  )
}
