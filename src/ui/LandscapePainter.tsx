import { MAX_PARTS } from '../course/format'
import { scenery, collections, objects } from '../course/objects'
import { mixNames, type Mix } from '../editor/landscape'
import type { Game } from '../game'
import { MaterialBrush } from './MaterialBrush'
import { Switch } from './Settings'
import { NumberField } from './Fields'
import { Icon, type SymbolName } from './Icon'
import { PiecePreview } from './PiecePreview'
import './paint.css'

export function LandscapePainter({ g }: { g: Game }) {
  const s = g.studio!,
    l = s.landscape!,
    o = l.style,
    t = g.lang,
    b = t.paint
  const tool = (
    name: SymbolName,
    label: string,
    onClick: () => void,
    disabled = false,
    pressed?: boolean,
  ) => (
    <button
      className="studio-btn"
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      {...{ onClick, disabled }}
    >
      <Icon name={name} size={19} />
    </button>
  )
  const toggle = () => {
    s.drawer = !s.drawer
    s.invalidate()
  }
  const painting = !s.pan && !s.paintOrbit
  const select = (erase: boolean) => {
    s.pan = false
    s.paintOrbit = false
    o.erase = erase
    l.missed = false
    s.invalidate()
  }
  const field = (
    k: 'radius' | 'margin' | 'level' | 'size' | 'density' | 'variation' | 'seed',
    label: string,
    min: number,
    max: number,
    step: number,
    unit = 'm',
  ) => (
    <NumberField
      name={label}
      value={o[k]}
      min={min}
      max={max}
      step={step}
      unit={unit}
      change={(n) => {
        o[k] = k === 'seed' ? Math.round(n) : n
        l.missed = false
        s.invalidate()
      }}
    />
  )
  const ink = o.nib
  const hints = ink ? t.coat : b
  const title = hints.title
  const toggleKind = (on: boolean) => {
    if (!!ink === on) return
    const reset = l.nib.target
    l.setDeck(on)
    select(false)
    if (reset) {
      s.refreshPlanting()
      s.fit()
    }
  }
  const status =
    ink && l.exhausted && l.missed
      ? t.coat.limit
      : l.missed
        ? o.erase
          ? hints.unpainted
          : hints.nothing
        : l.total >= MAX_PARTS && !o.erase
          ? t.courseLimit
          : o.erase
            ? hints.prompt
            : !l.changed
              ? hints.start
              : '+' +
                l.result.added.length +
                ' / −' +
                l.result.removed.size +
                ' · ' +
                l.total +
                ' / ' +
                MAX_PARTS
  return (
    <>
      <header className="studio-header drawing-head">
        {tool('close', t.cancel, () => s.finishLandscape(false))}
        <div className="studio-name">
          <small>COURSE STUDIO</small>
          <strong>{s.small && innerWidth < 390 ? b.short : title}</strong>
        </div>
        <span className="studio-save">
          {l.total} / {MAX_PARTS} · {s.d.hole.name}
        </span>
        <div className="history-tools">
          {tool('undo', t.undo, () => s.refreshPlanting('undo'), !l.canUndo)}
          {tool('redo', t.redo, () => s.refreshPlanting('redo'), !l.canRedo)}
        </div>
        <button
          type="button"
          className="primary commit-path"
          disabled={!l.changed || !!l.stroke}
          onClick={() => s.finishLandscape(true)}
        >
          <Icon name="tick" size={18} />
          {b.add}
        </button>
      </header>
      <aside className="tools-panel panel-right drawing-controls" aria-label={title}>
        <div className="draw-status" role="status" data-issue={l.missed || l.total === MAX_PARTS}>
          <Icon name={o.erase ? 'erase' : 'brush'} size={18} />
          <span>{status}</span>
          {s.small && tool(s.drawer ? 'down' : 'sliders', b.options, toggle, false, s.drawer)}
        </div>
        {(!s.small || s.drawer) && (
          <div className="studio-body">
            <div className="properties paint-panel">
              {l.course.faces.length > 0 && (
                <div className="paint-mode">
                  <button type="button" aria-pressed={!ink} onClick={() => toggleKind(false)}>
                    <Icon name="scene" size={16} />
                    {t.coat.bank}
                  </button>
                  <button type="button" aria-pressed={!!ink} onClick={() => toggleKind(true)}>
                    <Icon name="brush" size={16} />
                    {t.coat.mode}
                  </button>
                </div>
              )}
              {ink ? (
                <MaterialBrush g={g} select={() => select(false)} />
              ) : (
                <>
                  <label className="paint-preset">
                    {b.profile}
                    <select
                      aria-label={b.profile}
                      value={l.mix ?? 'custom'}
                      onChange={(e) => {
                        const v = e.currentTarget.value as Mix
                        if (mixNames.includes(v)) {
                          l.choose(v)
                          select(false)
                        }
                      }}
                    >
                      {!l.mix && <option value="custom">{t.custom}</option>}
                      {mixNames.map((m) => (
                        <option key={m} value={m}>
                          {b.mixes[m]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="plant-actions">
                    <button
                      type="button"
                      disabled={!l.canFill}
                      onClick={() => {
                        s.refreshPlanting('fill')
                        s.fit()
                      }}
                    >
                      <Icon name="scene" size={17} />
                      {b.fill}
                    </button>
                    <button
                      type="button"
                      disabled={!l.canVary}
                      onClick={() => s.refreshPlanting('vary')}
                    >
                      <Icon name="shuffle" size={17} />
                      {b.variant}
                    </button>
                  </div>
                  <details className="array-controls paint-picker">
                    <summary>
                      <Icon name="layers" size={16} />
                      {b.palette} · {o.palette.length}/10
                      <Icon name="down" size={14} />
                    </summary>
                    <div className="paint-pocket" aria-hidden="true">
                      {o.palette.map((id) => (
                        <PiecePreview key={id} tool={id} />
                      ))}
                    </div>
                    <p>{b.more}</p>
                    {collections.map((section) => (
                      <section key={section}>
                        <h3>{t.collections[section]}</h3>
                        <div className="paint-objects">
                          {scenery
                            .filter((id) => objects[id].group === section)
                            .map((id) => {
                              const picked = o.palette.includes(id)
                              return (
                                <button
                                  key={id}
                                  type="button"
                                  aria-pressed={picked}
                                  disabled={picked ? o.palette.length === 1 : o.palette.length === 10}
                                  onClick={() => {
                                    l.toggle(id)
                                    select(false)
                                  }}
                                >
                                  <PiecePreview tool={id} />
                                  <span>{t.decors[id]}</span>
                                  {picked && <Icon name="tick" size={14} />}
                                </button>
                              )
                            })}
                        </div>
                      </section>
                    ))}
                  </details>
                  <div className="paint-row">
                    {o.palette.map((id) => (
                      <PiecePreview key={id} tool={id} />
                    ))}
                  </div>
                  {field('radius', b.radius, 0.25, 9, 0.25)}
                  {field('size', b.scale, 0.2, 2.4, 0.1, '×')}
                  {field('density', b.density, 0.05, 1, 0.05, '')}
                  {field('variation', b.jitter, 0, 0.8, 0.05, '')}
                  {field('margin', b.margin, 0.1, 4, 0.1)}
                  {l.course.hole.parts.some((p) => p.kind === 'island') && (
                    <label className="prop-field">
                      {b.dry}
                      <Switch
                        name={b.dry}
                        value={o.dry}
                        change={(dry) => {
                          o.dry = dry
                          s.invalidate()
                        }}
                      />
                    </label>
                  )}
                  {!o.dry && field('level', t.elevation, -0.8, 20, 0.1)}
                  {field('seed', b.seed, 0, 0xffffffff, 1, '')}
                  <p>{b.desc}</p>
                </>
              )}
            </div>
          </div>
        )}
      </aside>
      <div className="studio-viewbar">
        {tool('brush', hints.brush, () => select(false), false, painting && !o.erase)}
        {tool('erase', hints.erase, () => select(true), false, painting && o.erase)}
        {tool(
          'pan',
          t.pan,
          () => {
            s.pan = !s.pan
            s.paintOrbit = false
            s.invalidate()
          },
          false,
          s.pan,
        )}
        {tool('focus', t.fit, () => s.fit())}
        {tool('minus', t.zoomOut, () => s.zoom(1.24))}
        {tool('plus', t.zoomIn, () => s.zoom(1 / 1.24))}
        {tool(
          'cube',
          '3D',
          () => {
            if (s.d.view.inspect && !s.paintOrbit) {
              s.paintOrbit = true
              s.pan = false
              s.invalidate()
            } else s.inspect()
          },
          false,
          s.d.view.inspect,
        )}
      </div>
    </>
  )
}
