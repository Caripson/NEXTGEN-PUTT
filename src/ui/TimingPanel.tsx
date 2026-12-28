import { MotionPanel } from './MotionPanel'
import { useMemo } from 'react'
import { phaseAt } from '../course/geometry'
import { normalAngle, type Part } from '../course/model'
import { clearance, openings, travel, type Timing } from '../editor/timing'
import type { Game } from '../game'
import type { Language } from '../lang/en'
import { HZ } from '../simulation/world'
import { Icon, type SymbolName } from './Icon'
import { PiecePreview } from './PiecePreview'
import { NumberField } from './Fields'
import './timing.css'

const button = (
  name: SymbolName,
  label: string,
  onClick: () => void,
  disabled = false,
  pressed?: boolean,
) => (
  <button
    type="button"
    className="studio-btn"
    aria-label={label}
    title={label}
    aria-pressed={pressed}
    {...{ onClick, disabled }}
  >
    <Icon name={name} size={19} />
  </button>
)

function Strip({ m, p }: { m: Timing; p: Part }) {
  const x = m.probe(p),
    span = m.span
  const bands = useMemo(() => openings(p, x, span), [p, x, span])
  return (
    <div className="drive-ruler" aria-hidden="true">
      {bands.map((r) => (
        <span
          key={r.start}
          style={{ left: r.start * 100 + '%', width: (r.end - r.start) * 100 + '%' }}
        />
      ))}
      <em style={{ left: (m.time * 100) / span + '%' }} />
    </div>
  )
}

function Track({
  p,
  m,
  t,
  order,
  select,
}: {
  p: Part
  m: Timing
  t: Language
  order: number
  select: () => void
}) {
  const x = m.probe(p),
    b = t.timing
  const open = clearance(p, m.time, x) > 0
  const label = order + ' · ' + t.partNames[p.kind]
  const active = p === m.active
  return (
    <div className="drive-row" data-active={active}>
      <button
        type="button"
        className="drive-target"
        onClick={select}
        aria-label={b.select + ' ' + label}
        aria-pressed={active}
      >
        <span className="drive-pic">
          <PiecePreview tool={p.kind} />
        </span>
        <span className="drive-title">
          <b>{label}</b>
          <small>
            <i data-open={open} />
            {open ? b.clear : b.blocked} · {Math.round(normalAngle(phaseAt(p, m.time)))}°
          </small>
        </span>
      </button>
      <Strip m={m} p={p} />
      {active ? (
        <span className="drive-current" title={b.from}>
          <Icon name="target" size={18} />
        </span>
      ) : (
        <button
          type="button"
          className="drive-join"
          title={b.follow}
          aria-label={b.follow + ' ' + label}
          disabled={!!p.locked}
          aria-pressed={m.checked.has(p.id)}
          onClick={() => m.choose(p.id)}
        >
          <span>{m.checked.has(p.id) && <Icon name="tick" size={14} />}</span>
        </button>
      )}
    </div>
  )
}

function Speed({ t, m }: { t: Language; m: Timing }) {
  const p = m.active,
    b = t.timing
  const dial = (key: 'phase' | 'speed', name: string, max: number, step: number, unit: string) => (
    <div className="drive-dial">
      <NumberField
        name={name}
        min={-max}
        max={max}
        step={step}
        unit={unit}
        value={p[key] ?? 0}
        change={(n) => m.set({ [key]: n })}
      />
      <input
        type="range"
        min={-max}
        max={max}
        step={1}
        value={p[key] ?? 0}
        aria-label={name + ' · ' + b.adjust}
        onPointerDown={() => m.begin()}
        onPointerUp={() => m.finish()}
        onPointerCancel={() => m.finish(true)}
        onLostPointerCapture={() => m.finish()}
        onBlur={() => m.finish()}
        onChange={(e) => m.set({ [key]: Number(e.target.value) })}
      />
    </div>
  )
  const range = m.scenic ? 0 : travel(p)
  return (
    <>
      {p.locked ? (
        <p>
          <Icon name="lock" size={16} /> {t.layer.locked} · {p.speed ?? 0} °/s · {p.phase ?? 0}°
        </p>
      ) : (
        <>
          {dial('speed', t.speed, 240, 5, '°/s')}
          {p.kind === 'gate' && !p.speed && <p>{b.zero}</p>}
          {dial('phase', t.phase, 360, 5, '°')}
        </>
      )}
      {!m.scenic && (
        <>
          <h3>{b.line}</h3>
          <div className="drive-dial">
            <NumberField
              name={b.offset}
              value={m.probe()}
              min={-range}
              max={range}
              step={0.05}
              unit="m"
              change={(x) => m.line(x)}
            />
            <input
              type="range"
              min={-range}
              max={range}
              step={0.005}
              value={m.probe()}
              aria-label={b.line}
              onChange={(e) => m.line(Number(e.target.value))}
            />
          </div>
          <p>{b.lane}</p>
        </>
      )}
      <button type="button" className="secondary" onClick={() => m.reset()} disabled={!m.edits.length}>
        <Icon name="undo" size={16} />
        {b.reset}
      </button>
    </>
  )
}

export function TimingPanel({ g }: { g: Game }) {
  const s = g.studio!,
    m = s.timing!,
    t = g.lang,
    b = t.timing,
    p = m.active
  const adjust = m.tab === 'adjust',
    path = m.tab === 'path'
  const open = m.scenic || clearance(p, m.time, m.probe()) > 0
  const heading = m.scenic ? t.motion.title : b.title
  const followers = m.parts.filter((q) => q !== p && m.checked.has(q.id)).length
  const stamp = m.time.toFixed(3) + ' s'
  const tabs = (selected: Timing['tab'], label: string, symbol: SymbolName) => (
    <button type="button" aria-pressed={selected === m.tab} onClick={() => s.timingTab(selected)}>
      <Icon name={symbol} size={17} />
      {label}
    </button>
  )
  const row = (q: Part, i: number) => (
    <Track key={q.id} p={q} t={t} m={m} order={i + 1} select={() => s.focusTiming(i)} />
  )
  return (
    <>
      <header className="studio-header drawing-head">
        {button('back', t.cancel, () => s.endTiming(false))}
        <div className="studio-name">
          <small>COURSE STUDIO</small>
          <strong>{!m.scenic && s.small && innerWidth < 470 ? b.short : heading}</strong>
        </div>
        <span className="studio-save">{s.d.hole.name}</span>
        <div className="history-tools">
          {button('undo', t.undo, () => m.back(), !m.canUndo)}
          {button('redo', t.redo, () => m.forward(), !m.canRedo)}
        </div>
        <button className="primary commit-path" type="button" onClick={() => s.endTiming(true)}>
          <Icon name="tick" size={16} />
          {t.done}
        </button>
      </header>
      <aside className="tools-panel panel-right drawing-controls" aria-label={heading}>
        <div className="draw-status" data-issue={path ? !!m.motion.issue : !open}>
          <Icon name="clock" size={18} />
          <span>
            <b>{m.scenic ? t.decors[p.decor!] : [m.index + 1, t.partNames[p.kind]].join(' · ')}</b>{' '}
            {path && m.motion.issue
              ? t.motion[m.motion.issue]
              : m.scenic
                ? ' · ' + stamp
                : (open ? b.clear : b.blocked) + ' · ' + stamp}
          </span>
          {s.small &&
            button(
              s.drawer ? 'down' : 'sliders',
              heading,
              () => {
                s.drawer = !s.drawer
                s.invalidate()
              },
              false,
              s.drawer,
            )}
        </div>
        {(!s.small || s.drawer) && (
          <>
            {!m.scenic && (
              <div className="lab-tabs">
                {tabs('tracks', b.tracks, 'clock')}
                {tabs('adjust', b.adjust, 'sliders')}
                {p.kind === 'orbit' && tabs('path', t.motion.tab, 'trajectory')}
              </div>
            )}
            <div className="studio-body" key={m.tab}>
              <div className="properties drive-controls">
                <div className="drive-seek">
                  {button('left', b.frameBack, () => m.step(-1), !m.tick)}
                  <div className="drive-scrub">
                    {m.scenic ? (
                      <div className="drive-ruler wildlife-ruler" aria-hidden="true" />
                    ) : (
                      <Strip m={m} p={p} />
                    )}
                    <input
                      type="range"
                      aria-label={b.tracks}
                      min={0}
                      max={m.span * HZ}
                      value={m.tick}
                      aria-valuetext={stamp}
                      onPointerDown={() => m.pause()}
                      onChange={(e) => m.seek(Number(e.target.value) / HZ)}
                    />
                  </div>
                  {button('chevron', b.frameNext, () => m.step(1), m.tick >= m.span * HZ)}
                </div>
                {!adjust && !path && (
                  <div className="drive-span" role="group" aria-label={b.window}>
                    {[3, 6, 12, 30].map((v) => (
                      <button
                        type="button"
                        key={v}
                        onClick={() => m.window(v)}
                        aria-pressed={v === m.span}
                      >
                        {v} s
                      </button>
                    ))}
                    <button
                      type="button"
                      aria-label={b.slow}
                      aria-pressed={m.rate < 1}
                      onClick={() => {
                        m.rate = m.rate < 1 ? 1 : 0.25
                        s.invalidate()
                      }}
                    >
                      ¼×
                    </button>
                  </div>
                )}
                {!path && (
                  <div className="drive-list">{adjust ? row(p, m.index) : m.parts.map(row)}</div>
                )}
                {path ? (
                  <MotionPanel t={t} m={m} focus={() => s.focusTiming(m.index)} />
                ) : adjust ? (
                  <Speed t={t} m={m} />
                ) : (
                  <>
                    <p>{b.help}</p>
                    <button
                      type="button"
                      className="secondary"
                      disabled={!m.tick || m.parts.some((q) => q.locked)}
                      title={m.parts.some((q) => q.locked) ? t.layer.blocked : undefined}
                      onClick={() => m.origin()}
                    >
                      <Icon name="flag" size={17} />
                      {b.origin}
                    </button>
                    {m.parts.length > 1 && (
                      <>
                        <h3>
                          {b.group} · {followers}
                        </h3>
                        <NumberField
                          name={b.delay}
                          value={m.delay}
                          min={0}
                          max={30}
                          unit="s"
                          step={0.05}
                          change={(n) => {
                            m.delay = n
                            s.invalidate()
                          }}
                        />
                        <div className="drive-link">
                          <button
                            className="secondary"
                            type="button"
                            disabled={!followers}
                            onClick={() => m.copy(0)}
                          >
                            {b.copy}
                          </button>
                          <button
                            className="secondary"
                            type="button"
                            disabled={!followers || !m.delay}
                            onClick={() => m.copy(m.delay)}
                          >
                            {b.stagger}
                          </button>
                        </div>
                        <p>{b.choose}</p>
                      </>
                    )}
                  </>
                )}
                {m.scenic ? (
                  <Speed t={t} m={m} />
                ) : (
                  <button
                    type="button"
                    className="lab-trigger"
                    onClick={() => s.endTiming(true, true)}
                    disabled={s.issues.some((i) => i.fatal)}
                  >
                    <Icon name="trajectory" size={20} />
                    <span>
                      {b.try}
                      <small>
                        {b.here} {stamp}
                      </small>
                    </span>
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </aside>
      <div className="studio-viewbar">
        {button(
          m.playing ? 'pause' : 'play',
          m.playing ? t.pause : t.play,
          () => m.toggle(),
          false,
          m.playing,
        )}
        {button('target', b.focused, () => s.focusTiming(m.index))}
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
