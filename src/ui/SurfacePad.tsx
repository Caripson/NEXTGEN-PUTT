import type { Game } from '../game'
import { distance, MAX_KNOTS, MAX_MOUNDS, surfaces } from '../course/model'
import { effectiveMound } from '../course/contour'
import { IslandFields } from './IslandFields'
import { groundTools, patterns, type Pattern } from '../editor/sculpt'
import { NumberField, SelectField } from './Fields'
import { Switch } from './Settings'
import { Icon, type SymbolName } from './Icon'
import './surface-pad.css'

const profiles: Record<Pattern, string> = {
  rectangle: 'M4 3H40V25H4Z',
  oval: 'M4 14a18 11 0 1 0 36 0a18 11 0 1 0 -36 0',
  kidney: 'M5 6C12 -1 33 4 38 12S40 26 29 25S24 13 17 18S-2 17 5 6Z',
  dogleg: 'M4 16H23V3H40V25H4Z',
}

export function SurfacePad({ g }: { g: Game }) {
  const s = g.studio!,
    pad = s.sculpt!,
    a = pad.data,
    t = g.lang,
    b = t.sculpt
  const state = pad.plan,
    problem = state.problem
  const island = a.kind === 'island',
    field = a.kind === 'contour',
    earth = pad.mode === 'earth',
    rails = pad.mode === 'rail'
  const node = pad.selected
  const list = earth ? a.peaks : a.nodes
  const index = earth ? a.peak : a.active
  const view = s.d.view
  const change = (work: () => void) => {
    work()
    s.refreshSculpt()
  }
  const select = (i: number) => {
    pad.seek(i)
    s.invalidate()
  }
  const project = (id: Pattern) => {
    change(() => pad.pattern(id, view.focus))
    s.fit()
  }
  const tool = (
    name: SymbolName,
    label: string,
    onClick: () => void,
    disabled = false,
    pressed?: boolean,
  ) => (
    <button
      type="button"
      className="studio-btn"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      {...{ onClick, disabled }}
    >
      <Icon name={name} size={19} />
    </button>
  )
  const actual = state.part?.mounds?.[a.peak]
  const effective = state.part && actual ? effectiveMound(state.part, actual) : undefined
  const info = pad.noRound
    ? b.noRound
    : pad.missed
      ? b.limit
      : problem
        ? b.error[problem]
        : view.inspect
          ? b.plan
          : a.nodes.length +
            ' / ' +
            MAX_KNOTS +
            ' · ' +
            pad.size.toFixed(1) +
            ' m²' +
            (a.peaks.length && (field || island) ? ' · ' + a.peaks.length + ' / ' + MAX_MOUNDS : '')
  const title = pad.source && !s.small ? b.edit : b.title
  const level = (key: 'radius' | 'height', label: string, min: number, max: number, step: number) => (
    <NumberField
      name={label}
      value={pad.elevation?.[key] ?? pad[key]}
      {...{ min, max, step }}
      unit="m"
      change={(v) => change(() => pad.adjust(key, v))}
    />
  )
  const hint = view.inspect
    ? b.plan
    : !a.nodes.length
      ? b.draw
      : earth
        ? island
          ? b.islandHint
          : b.brush
        : rails
          ? b.curb
          : b.corner
  const controls = (
    <div className="point-navigation">
      {tool('left', t.previous, () => select((index + list.length - 1) % list.length), !list.length)}
      <strong>
        {earth ? b.peaks : rails ? b.side : b.vertex} {index >= 0 ? index + 1 : '–'} / {list.length}
      </strong>
      {tool('chevron', b.next, () => select((index + 1) % list.length), !list.length)}
      {!rails && tool('trash', t.remove, () => s.refreshSculpt('remove'), !node)}
    </div>
  )
  return (
    <>
      <header className="studio-header drawing-head">
        {tool('close', t.cancel, () => s.finishSculpt(false))}
        <div className="studio-name">
          <small>COURSE STUDIO</small>
          <strong>{title}</strong>
        </div>
        <span className="studio-save">
          {a.kind === 'contour' ? b.field : t.partNames[a.kind]} · {s.d.hole.name}
        </span>
        <div className="history-tools">
          {tool('undo', t.undo, () => s.refreshSculpt('undo'), !pad.canUndo)}
          {tool('redo', t.redo, () => s.refreshSculpt('redo'), !pad.canRedo)}
        </div>
        <button
          type="button"
          className="primary commit-path"
          disabled={!!problem || pad.dragging}
          onClick={() => s.finishSculpt(true)}
        >
          <Icon name="tick" size={18} />
          {t.paint.add}
        </button>
      </header>
      <aside className="tools-panel panel-right drawing-controls" aria-label={b.options}>
        <div
          className="draw-status"
          role="status"
          data-issue={pad.noRound || pad.missed || (!!problem && problem !== 'points')}
        >
          <Icon name="contour" size={18} />
          <span>{info}</span>
          {s.small &&
            tool(
              s.drawer ? 'down' : 'sliders',
              b.options,
              () => {
                s.drawer = !s.drawer
                s.invalidate()
              },
              false,
              s.drawer,
            )}
        </div>
        {(!s.small || s.drawer) && (
          <div className="studio-body">
            <div className="properties surface-pad">
              <div className="soil-kinds">
                {groundTools.map((k) => (
                  <button
                    type="button"
                    key={k}
                    aria-pressed={a.kind === k}
                    data-ground={k}
                    onClick={() => change(() => pad.change({ kind: k }))}
                  >
                    <i />
                    {k === 'contour' ? b.field : t.partNames[k]}
                  </button>
                ))}
              </div>
              {(field || island) && (
                <div className="pad-modes">
                  {(['rim', 'rail', 'earth'] as const)
                    .filter((mode) => field || mode !== 'rail')
                    .map((mode) => (
                      <button
                        type="button"
                        key={mode}
                        aria-pressed={!view.inspect && !s.pan && mode === pad.mode}
                        disabled={mode !== 'rim' && a.nodes.length < 3}
                        onClick={() => {
                          if (view.inspect) s.inspect()
                          s.pan = false
                          pad.switchMode(mode)
                          s.invalidate()
                        }}
                      >
                        {b[mode]}
                      </button>
                    ))}
                </div>
              )}
              {!view.inspect && a.nodes.length > 0 && <p>{hint}</p>}
              {island && (
                <>
                  {!earth && pad.course.faces.length > 0 && (
                    <>
                      <button
                        type="button"
                        className="area-trigger"
                        onClick={() => {
                          change(() => pad.coast())
                          if (!pad.noCoast) s.fit()
                        }}
                      >
                        <Icon name="island" size={18} />
                        {b.coast}
                      </button>
                      {pad.noCoast && <p role="status">{b.noCoast}</p>}
                      <button
                        className="area-trigger"
                        type="button"
                        onClick={() => {
                          change(() => pad.wrap())
                          s.fit()
                        }}
                      >
                        <Icon name="contour" size={18} />
                        {b.wrap}
                      </button>
                    </>
                  )}
                  {!a.nodes.length && <p>{b.scenery}</p>}
                  {!earth && (
                    <IslandFields
                      g={g}
                      soil={a.soil}
                      beach={a.beach}
                      update={(patch) => change(() => pad.change(patch))}
                    />
                  )}
                </>
              )}
              {!field && !island && (
                <>
                  <label className="prop-field">
                    {b.drape}
                    <Switch
                      name={b.drape}
                      value={a.drape}
                      change={(drape) => change(() => pad.change({ drape }))}
                    />
                  </label>
                  {a.drape && <p>{b.follow}</p>}
                </>
              )}
              {a.nodes.length > 0 && controls}
              {earth ? (
                <>
                  <div className="area-actions">
                    {([1, -1] as const).map((sign) => (
                      <button
                        key={sign}
                        type="button"
                        aria-pressed={Math.sign(pad.elevation?.height ?? pad.height) === sign}
                        onClick={() =>
                          change(() =>
                            pad.adjust(
                              'height',
                              sign * Math.max(0.04, Math.abs(pad.elevation?.height ?? pad.height)),
                            ),
                          )
                        }
                      >
                        <Icon name={sign > 0 ? 'plus' : 'minus'} size={16} />
                        {sign > 0 ? b.hill : b.valley}
                      </button>
                    ))}
                  </div>
                  {level('height', b.lift, -3, 3, 0.01)}
                  {level('radius', b.radius, 0.1, 10, 0.05)}
                  {effective &&
                    actual &&
                    (Math.abs(effective.height - actual.height) > 0.001 ||
                      Math.abs(effective.radius - actual.radius) > 0.001) && (
                      <p>
                        {b.adjusted} {b.radius} {effective.radius.toFixed(2)} m · {b.lift}{' '}
                        {effective.height.toFixed(2)} m
                      </p>
                    )}
                  <button
                    type="button"
                    className="area-trigger"
                    disabled={list.length >= MAX_MOUNDS}
                    onClick={() => select(-1)}
                  >
                    <Icon name="plus" size={16} />
                    {b.start}
                  </button>
                </>
              ) : rails ? (
                <>
                  {a.nodes[a.active] && (
                    <button
                      type="button"
                      className="area-trigger"
                      aria-pressed={!!a.nodes[a.active].rail}
                      onClick={() => change(() => pad.rail(a.active))}
                    >
                      <Icon name="line" size={19} />
                      {b.toggle} ·{' '}
                      {distance(
                        pad.at(a.nodes[a.active]),
                        pad.at(a.nodes[(a.active + 1) % a.nodes.length]),
                      ).toFixed(2)}{' '}
                      m
                    </button>
                  )}
                  <button
                    className="secondary"
                    type="button"
                    onClick={() => change(() => pad.closeAll())}
                  >
                    {pad.allClosed ? b.open : b.closed}
                  </button>
                </>
              ) : (
                <>
                  {!!a.nodes.length && (
                    <div className="area-actions">
                      <button
                        type="button"
                        disabled={a.nodes.length < 2 || a.nodes.length >= MAX_KNOTS}
                        onClick={() => change(() => pad.split())}
                      >
                        {b.split}
                      </button>
                      <button
                        type="button"
                        disabled={!pad.canRound}
                        onClick={() => change(() => pad.round())}
                      >
                        {b.round}
                      </button>
                    </div>
                  )}
                  <h3>{b.shapes}</h3>
                  <div className="area-patterns">
                    {patterns.map((id) => (
                      <button
                        key={id}
                        type="button"
                        aria-label={b.patterns[id]}
                        title={b.patterns[id]}
                        onClick={() => project(id)}
                      >
                        <svg viewBox="0 0 44 28" aria-hidden="true">
                          <path d={profiles[id]} />
                        </svg>
                      </button>
                    ))}
                  </div>
                </>
              )}
              {field && pad.automatic && (
                <label className="prop-field">
                  {b.auto}
                  <Switch
                    name={b.auto}
                    value={a.markers}
                    change={(markers) => change(() => pad.change({ markers }))}
                  />
                </label>
              )}
              {(field || a.kind === 'inlay') && (
                <SelectField
                  name={t.surface}
                  options={surfaces}
                  labels={t.surfaces}
                  value={a.surface}
                  change={(surface) => change(() => pad.change({ surface }))}
                />
              )}
              <NumberField
                name={t.elevation}
                value={a.level}
                min={-8}
                max={24}
                step={0.05}
                unit="m"
                change={(level) => change(() => pad.change({ level }))}
              />
              {node && !rails && (
                <>
                  <h3>{b.move}</h3>
                  {(['x', 'z'] as const).map((axis) => (
                    <NumberField
                      key={axis}
                      name={axis.toUpperCase()}
                      value={node[axis]}
                      min={-110}
                      max={110}
                      step={0.05}
                      unit="m"
                      change={(n) => change(() => pad.move({ ...node, [axis]: n }))}
                    />
                  ))}
                </>
              )}
              <button
                type="button"
                className="secondary"
                disabled={!a.nodes.length}
                onClick={() => change(() => pad.reset())}
              >
                <Icon name="refresh" size={17} />
                {b.clear}
              </button>
            </div>
          </div>
        )}
      </aside>
      <div className="studio-viewbar">
        {tool(
          'pencil',
          b.title,
          () => {
            if (view.inspect) s.inspect()
            s.pan = false
            pad.switchMode('rim')
            s.invalidate()
          },
          false,
          !s.pan && !view.inspect && pad.mode === 'rim',
        )}
        {tool(
          'pan',
          t.pan,
          () => {
            s.pan = !s.pan
            s.invalidate()
          },
          false,
          s.pan,
        )}
        {tool(
          'grid',
          t.grid,
          () => {
            s.d.grid = !s.d.grid
            s.invalidate()
          },
          false,
          s.d.grid,
        )}
        {tool('focus', t.fit, () => s.fit())}
        {tool('minus', t.zoomOut, () => s.zoom(1.24))}
        {tool('plus', t.zoomIn, () => s.zoom(1 / 1.24))}
        {tool('cube', '3D', () => s.inspect(), false, view.inspect)}
      </div>
    </>
  )
}
