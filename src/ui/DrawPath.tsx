import { surfaces } from '../course/model'
import { MAX_PINS } from '../editor/sketch'
import type { Game } from '../game'
import { NumberField, SelectField } from './Fields'
import { Icon, type SymbolName } from './Icon'
import { Switch } from './Settings'
import './draw.css'

export function DrawPath({ g }: { g: Game }) {
  const s = g.studio!,
    d = s.d,
    sketch = s.sketch!,
    t = g.lang,
    b = t.draw
  const { active, pins, options: o, join, target } = sketch.data,
    plan = sketch.plan
  const toggle = () => {
    s.drawer = !s.drawer
    s.invalidate()
  }
  const title = sketch.rework ? b.revise : o.complete ? b.title : b.strip
  const button = (
    name: SymbolName,
    label: string,
    click: () => void,
    disabled = false,
    pressed?: boolean,
  ) => (
    <button
      className="studio-btn"
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      aria-pressed={pressed}
      onClick={click}
    >
      <Icon name={name} size={19} />
    </button>
  )
  const flag = (key: 'rails' | 'bank' | 'round' | 'cap', label: string) => (
    <div className="prop-field">
      {label}
      <Switch name={label} value={o[key]} change={(value) => sketch.options({ [key]: value })} />
    </div>
  )
  const problem = plan.problem
  const issue = problem && pins.length > 1
  const ports = sketch.connectable
  const canJoin = ports.length > 0 && (!pins.length || join)
  const ink = sketch.data.ink,
    pen = b.pen
  const adjustment = ink?.suggestion
  const remedy = adjustment
    ? [
        adjustment.width !== o.width ? pen.narrow + ' ' + adjustment.width.toFixed(1) + ' m' : '',
        adjustment.radius !== o.radius
          ? adjustment.radius
            ? pen.radius + ' ' + adjustment.radius.toFixed(1) + ' m'
            : pen.automatic
          : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : ''
  const startOver = () => {
    if (d.view.inspect) s.inspect()
    s.pan = false
    sketch.toggleRedraw()
    if (s.small && sketch.redraw) s.drawer = false
    s.invalidate()
  }
  const status = sketch.redraw
    ? pen.replacing
    : !pins.length
      ? o.complete
        ? b.prompt
        : canJoin
          ? b.open
          : pen.strip
      : pins.length === 1
        ? canJoin
          ? b.connectHint
          : o.complete
            ? b.more
            : b.problems.finish
        : problem
          ? adjustment && s.small && !s.drawer
            ? pen.fix
            : b.problems[problem]
          : plan.crossing
            ? b.crossing
            : pins.length >= MAX_PINS
              ? b.full
              : target
                ? b.connected + ' · ' + plan.length.toFixed(1) + ' m'
                : join
                  ? b.joined
                  : plan.length.toFixed(1) +
                    ' m · ' +
                    plan.pieces.length +
                    ' ' +
                    t.parts.toLocaleLowerCase() +
                    ' · ' +
                    Math.round(100 * plan.slope) +
                    '%'
  const p = pins[active]
  return (
    <>
      <header className="studio-header drawing-head">
        {button('close', t.cancel, () => s.finishPath(false))}
        <div className="studio-name">
          <small>COURSE STUDIO</small>
          <strong>{s.small && innerWidth < 410 ? b.short : title}</strong>
        </div>
        <span className="studio-save">
          {plan.pieces.length} / {sketch.capacity} · {d.hole.name}
        </span>
        <div className="history-tools">
          {button('undo', t.undo, () => sketch.undo(), !sketch.canUndo)}
          {button('redo', t.redo, () => sketch.redo(), !sketch.canRedo)}
        </div>
        {button('trash', b.remove, () => sketch.remove(), !p)}
        <button
          className="primary commit-path"
          disabled={!!problem || sketch.redraw}
          onClick={() => s.finishPath(true)}
        >
          <Icon name="tick" size={18} />
          {b.apply}
        </button>
      </header>
      <aside className="tools-panel panel-right drawing-controls" aria-label={b.adjust}>
        <div className="draw-status" data-issue={!!(issue || plan.crossing)} role="status">
          <Icon name={issue || plan.crossing ? 'warning' : p ? 'route' : 'pencil'} size={18} />
          <span>{status}</span>
          {s.small && button(s.drawer ? 'down' : 'sliders', b.adjust, toggle, false, s.drawer)}
        </div>
        {(!s.small || s.drawer) && (
          <div className="studio-body">
            <div className="properties">
              {sketch.rework && (
                <section className="pen-box revising">
                  <header>
                    <span>
                      <Icon name="route" size={16} />
                      {b.revise}
                    </span>
                  </header>
                  {sketch.rework.count > 0 && (
                    <div className="prop-field">
                      {b.carry} ({sketch.rework.count})
                      <Switch
                        name={b.carry}
                        value={!!sketch.data.carry}
                        change={(v) => sketch.carry(v)}
                      />
                    </div>
                  )}
                  <p>{sketch.rework.count > 0 ? b.anchored : b.reviseTip}</p>
                </section>
              )}
              {canJoin && (
                <section className="path-port">
                  <header>
                    <Icon name="link" size={17} />
                    {b.pair}
                  </header>
                  <label>
                    {join ? b.portB : b.portA}
                    <select
                      aria-label={join ? b.portB : b.portA}
                      value={target ? String(sketch.sockets.indexOf(target)) : ''}
                      onChange={(e) => {
                        const id = e.currentTarget.value
                        if (!id) sketch.detach()
                        else {
                          const port = sketch.sockets[Number(id)]
                          sketch.add(port, port)
                          if (s.small && join) s.drawer = false
                          s.invalidate()
                        }
                      }}
                    >
                      <option value="">{b.choose}</option>
                      {ports.map((q) => {
                        const i = sketch.sockets.indexOf(q)
                        const layer = d.hole.parts.findIndex((p) => p.id === q.id)
                        return (
                          <option key={i} value={i}>
                            {i + 1} · {t.partNames[d.hole.parts[layer].kind]} {layer + 1} ·{' '}
                            {+q.width.toFixed(2)} m · {Math.round(q.yaw)}°
                          </option>
                        )
                      })}
                    </select>
                  </label>
                  <p>{target ? b.connectEdit : b.portHelp}</p>
                </section>
              )}
              {!s.small && !canJoin && !ink && !sketch.rework && (
                <p>{o.complete ? b.tip : b.stripTip}</p>
              )}
              {p && !join && !s.lesson && (
                <section className="pen-box">
                  <header>
                    <span>
                      <Icon name="pencil" size={16} />
                      {pen.title}
                    </span>
                    <button
                      type="button"
                      className="secondary"
                      aria-pressed={sketch.redraw}
                      onClick={startOver}
                    >
                      {sketch.redraw ? t.cancel : pen.again}
                    </button>
                  </header>
                  {ink && (
                    <>
                      <div role="group" className="pen-fit" aria-label={pen.fit}>
                        {(['trace', 'flow', 'simple'] as const).map((f) => (
                          <button
                            type="button"
                            key={f}
                            onClick={() => sketch.refine(f)}
                            aria-pressed={f === ink.smoothing}
                          >
                            {pen[f]}
                          </button>
                        ))}
                      </div>
                      {adjustment && (
                        <button
                          className="pen-fix"
                          type="button"
                          onClick={() => sketch.options(adjustment)}
                        >
                          <Icon name="tick" size={16} />
                          {pen.use} · {remedy}
                        </button>
                      )}
                      {!ink.issue && (
                        <>
                          <div className="prop-field">
                            {pen.show}
                            <Switch
                              name={pen.show}
                              value={sketch.compare}
                              change={(v) => {
                                sketch.compare = v
                                s.invalidate()
                              }}
                            />
                          </div>
                          {sketch.compare && (
                            <div className="pen-offset">
                              <i />
                              {pen.error} · {Math.ceil(ink.error * 100)} cm
                            </div>
                          )}
                        </>
                      )}
                      <p>{pen.keep}</p>
                    </>
                  )}
                </section>
              )}
              {p && (
                <section className="path-station">
                  <div>
                    {button('left', b.point + ' −', () => sketch.select(active - 1), active === 0)}
                    <strong>
                      {b.point} {active + 1} / {pins.length}
                    </strong>
                    {button(
                      'chevron',
                      b.point + ' +',
                      () => sketch.select(active + 1),
                      active === pins.length - 1,
                    )}
                  </div>
                  {(active === 0 && join) || (active === pins.length - 1 && target) ? (
                    <p>
                      {b.joined} · {p.y.toFixed(2)} m
                    </p>
                  ) : (
                    <NumberField
                      name={t.elevation}
                      min={-0.75}
                      max={24}
                      unit="m"
                      step={0.1}
                      value={p.y}
                      change={(y) => sketch.change({ y })}
                    />
                  )}
                  {(!join || (target ? active > 0 && active < pins.length - 1 : active > 1)) && (
                    <details>
                      <summary>
                        X {+p.x.toFixed(2)} · Z {+p.z.toFixed(2)} m<Icon name="down" size={14} />
                      </summary>
                      <NumberField
                        name="X"
                        min={-80}
                        max={80}
                        unit="m"
                        step={0.1}
                        value={p.x}
                        change={(x) => sketch.change({ x })}
                      />
                      <NumberField
                        name="Z"
                        min={-80}
                        max={80}
                        unit="m"
                        step={0.1}
                        value={p.z}
                        change={(z) => sketch.change({ z })}
                      />
                    </details>
                  )}
                  <button
                    type="button"
                    className="secondary split-path"
                    disabled={pins.length < 2 || pins.length >= MAX_PINS}
                    onClick={() => sketch.split()}
                  >
                    <Icon name="plus" size={16} />
                    {b.split}
                  </button>
                </section>
              )}
              <h3>{b.adjust}</h3>
              {join ? (
                <div className="prop-field">
                  {t.width}{' '}
                  <b>
                    {join.width.toFixed(2)}
                    {target &&
                      Math.abs(join.width - target.width) > 0.001 &&
                      ' → ' + target.width.toFixed(2)}{' '}
                    m
                  </b>
                </div>
              ) : (
                <NumberField
                  name={t.width}
                  min={0.8}
                  max={5}
                  unit="m"
                  step={0.1}
                  value={o.width}
                  change={(width) => sketch.options({ width })}
                />
              )}
              <NumberField
                name={b.radius}
                min={0}
                max={10}
                unit="m"
                step={0.2}
                value={o.radius}
                change={(radius) => sketch.options({ radius })}
              />
              <SelectField
                name={t.surface}
                options={surfaces}
                labels={t.surfaces}
                value={o.surface}
                change={(surface) => sketch.options({ surface })}
              />
              {o.complete ? flag('round', b.green) : !target && o.rails && flag('cap', b.end)}
              {flag('bank', b.bank)}
              {flag('rails', t.rails)}
              <div className="prop-field">
                {t.snap}
                <Switch
                  name={t.snap}
                  value={d.snap}
                  change={(value) => {
                    d.snap = value
                    s.invalidate()
                  }}
                />
              </div>
              {plan.pieces.length > 0 && (
                <div className="path-report">
                  <span>
                    {t.length}
                    <b>{plan.length.toFixed(2)} m</b>
                  </span>
                  <span>
                    {b.grade}
                    <b>{Math.round(plan.slope * 100)}%</b>
                  </span>
                </div>
              )}
              {s.small && !canJoin && !ink && !sketch.rework && (
                <p>{o.complete ? b.tip : b.stripTip}</p>
              )}
              <p>{b.edit}</p>
            </div>
          </div>
        )}
      </aside>
      <div className="studio-viewbar">
        {button(
          'pencil',
          b.short,
          () => {
            if (d.view.inspect) s.inspect()
            s.pan = false
            s.invalidate()
          },
          false,
          !s.pan && !d.view.inspect,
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
        {button(
          'grid',
          t.grid,
          () => {
            d.grid = !d.grid
            s.invalidate()
          },
          false,
          d.grid,
        )}
        {button('focus', t.fit, () => s.fit())}
        {button('minus', t.zoomOut, () => s.zoom(1.24))}
        {button('plus', t.zoomIn, () => s.zoom(1 / 1.24))}
        {button('cube', '3D', () => s.inspect(), false, d.view.inspect)}
      </div>
    </>
  )
}
