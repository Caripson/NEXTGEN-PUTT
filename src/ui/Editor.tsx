import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Game } from '../game'
import type { StudioTab } from '../editor/studio'
import { isScenery } from '../course/objects'
import { isTool, nameOf } from '../editor/palette'
import { exportFile } from '../storage/courses'
import { DrawPath } from './DrawPath'
import { Inspector } from './Inspector'
import { Palette } from './Palette'
import { Icon, type SymbolName } from './Icon'
import { TextField } from './Fields'
import { fileMessage } from './Library'

export function Editor({ g }: { g: Game }) {
  const s = g.studio!,
    d = s.d,
    t = g.lang
  const ref = useRef<SVGSVGElement>(null)
  const [notice, setNotice] = useState('')
  const small = s.small
  useLayoutEffect(() => {
    const root = ref.current?.parentElement
    if (!root) return
    const header = root.querySelector('.studio-header')!
    const history = root.querySelector('.history-tools')!
    const bar = root.querySelector('.studio-viewbar')!
    const parts = root.querySelector('.panel-left')
    const inspector = root.querySelector('.panel-right')!
    const measure = () => {
      const panel = inspector.getBoundingClientRect()
      const side = !small || panel.width < root.clientWidth * 0.75
      s.viewport({
        width: root.clientWidth,
        height: root.clientHeight,
        left: parts?.getBoundingClientRect().right ?? 0,
        right: side ? panel.left : root.clientWidth,
        top: Math.max(
          header.getBoundingClientRect().bottom + (small ? 7 : 10),
          history.getBoundingClientRect().bottom + 6,
        ),
        bottom: bar.getBoundingClientRect().top - 6,
      })
    }
    const observer = new ResizeObserver(measure)
    for (const element of [root, header, history, bar, parts, inspector])
      if (element) observer.observe(element)
    measure()
    return () => observer.disconnect()
  }, [s, small, s.drawer, s.sketch])
  useEffect(() => {
    s.surface = ref.current ?? undefined
    const resize = () => s.cancel()
    const keyboard = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input,select,textarea,dialog')) return
      if (s.sketch) {
        const cmd = e.metaKey || e.ctrlKey
        if (cmd && e.code === 'KeyZ' && !e.shiftKey) s.sketch.undo()
        else if (cmd && (e.code === 'KeyY' || e.code === 'KeyZ')) s.sketch.redo()
        else if (e.key === 'Delete' || e.key === 'Backspace') s.sketch.remove()
        else if (e.code === 'KeyF') s.fit()
        else if (e.key === 'Enter' && !(e.target as HTMLElement).closest('button')) s.finishPath(true)
        else return
        e.preventDefault()
        return
      }
      if (e.metaKey || e.ctrlKey) {
        if (e.code === 'KeyZ') {
          e.preventDefault()
          if (e.shiftKey) d.redo()
          else d.undo()
        }
        if (e.code === 'KeyY') {
          e.preventDefault()
          d.redo()
        }
        if (e.code === 'KeyD') {
          e.preventDefault()
          d.duplicate()
        }
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        d.remove()
      } else if (e.code === 'KeyR') {
        e.preventDefault()
        d.rotate(e.shiftKey ? -15 : 15)
      } else if (e.code === 'KeyB') s.startPath()
      else if (e.code === 'KeyF') s.fit()
      else if (e.code === 'KeyV') s.inspect()
      else if (e.code === 'KeyD') s.toggleScenery()
    }
    const cancel = () => s.cancel()
    window.addEventListener('keydown', keyboard)
    window.addEventListener('resize', resize)
    window.addEventListener('blur', cancel)
    s.invalidate()
    return () => {
      window.removeEventListener('keydown', keyboard)
      window.removeEventListener('resize', resize)
      window.removeEventListener('blur', cancel)
      s.surface = undefined
    }
  }, [s, d])
  const tool = (
    symbol: SymbolName,
    label: string,
    action: () => void,
    pressed?: boolean,
    disabled = false,
  ) => (
    <button
      type="button"
      className="studio-btn"
      onClick={action}
      aria-pressed={pressed}
      aria-label={label}
      title={label}
      disabled={disabled}
    >
      <Icon name={symbol} size={20} />
    </button>
  )
  const trace =
    !!d.trace.length &&
    tool(
      'route',
      t.trace,
      () => {
        d.showTrace = !d.showTrace
        g.world?.setTrace(d.showTrace ? d.trace : [])
        s.invalidate()
      },
      d.showTrace,
    )
  const tabs: [StudioTab, SymbolName, string][] = [
    ['parts', 'layers', t.parts],
    ['properties', 'sliders', t.inspector],
    ['conditions', 'scene', t.environment],
    ['validation', s.issues.length ? 'warning' : 'tick', t.validation],
    ['versions', 'clock', t.versions],
  ]
  const current = tabs.find(([id]) => id === s.tab)!
  const palette = small && s.tab === 'parts'
  const toggleDrawer = () => {
    s.drawer = !s.drawer
    s.invalidate()
  }
  const inspect = () => s.inspect()
  const run = (cpu: boolean) => {
    if (s.issues.some((i) => i.fatal)) {
      s.activate('validation')
      return
    }
    void g.testDraft(cpu)
  }
  const exportNow = () => {
    try {
      exportFile([d.hole])
    } catch (e) {
      setNotice(fileMessage(g, e))
    }
  }
  return (
    <main
      className={
        'editor ' + (s.sketch ? 'drawing ' : '') + (small ? 'mini ' : '') + (s.drawer ? 'expanded' : '')
      }
    >
      <svg
        className={'edit-surface ' + (s.pan ? 'panning' : s.tool || s.sketch ? 'placing' : '')}
        ref={ref}
        aria-label="Course Studio 3D"
        onPointerDown={(e) => s.down(e.nativeEvent)}
        onPointerUp={(e) => s.up(e.nativeEvent)}
        onPointerMove={(e) => s.move(e.nativeEvent)}
        onPointerCancel={() => s.cancel()}
        onLostPointerCapture={(e) => s.lost(e.pointerId)}
        onContextMenu={(e) => e.preventDefault()}
        onWheel={(e) => s.zoom(Math.exp(e.deltaY * 0.001))}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          const kind = e.dataTransfer.getData('application/x-putt')
          if (isTool(kind)) s.drop(kind, e.clientX, e.clientY)
        }}
      />
      {s.sketch ? (
        <DrawPath g={g} />
      ) : (
        <>
          <header className="studio-header">
            {tool('back', t.back, () => void g.openLibrary())}
            <div className="studio-name">
              <small>COURSE STUDIO</small>
              <TextField name={t.holeName} value={d.hole.name} change={(name) => d.title(name)} />
            </div>
            <span className="studio-save">
              {g.storageError ? t.unsaved : g.saving ? t.saving : t.saved} · v{d.hole.revision}
            </span>
            <button
              className={'proof-tag ' + (d.verified ? 'mint' : '')}
              onClick={() => s.activate('validation')}
            >
              <Icon name={d.verified ? 'tick' : s.issues.length ? 'warning' : 'pencil'} size={16} />
              {d.verified ? t.verified : t.draft}
              {s.issues.length ? ' · ' + s.issues.length : ''}
            </button>
            <div className="history-tools">
              {tool('undo', t.undo, () => d.undo(), undefined, !d.canUndo)}
              {tool('redo', t.redo, () => d.redo(), undefined, !d.canRedo)}
              {small && trace}
            </div>
            {tool('download', t.saveFile, exportNow)}
            <button
              className="secondary ai-test"
              onClick={() => run(true)}
              title={t.aiTest}
              aria-label={t.aiTest}
            >
              <Icon name="cpu" size={19} />
              <span>{t.aiTest}</span>
            </button>
            <button className="primary playtest" onClick={() => run(false)}>
              <Icon name="play" size={18} />
              {t.test}
            </button>
          </header>
          {!small && (
            <aside className="tools-panel panel-left" aria-label={t.parts}>
              <header>
                <Icon name="layers" size={18} />
                {t.parts}
                <small>{d.hole.parts.length}/240</small>
              </header>
              <Palette g={g} />
            </aside>
          )}
          <aside
            className="tools-panel panel-right"
            aria-label={s.tab === 'parts' && !small ? t.inspector : current[2]}
          >
            <nav className="studio-tabs">
              {tabs
                .filter(([id]) => small || id !== 'parts')
                .map(([id, symbol, label]) => (
                  <button
                    key={id}
                    aria-label={label}
                    title={label}
                    aria-pressed={
                      (id === s.tab || (!small && s.tab === 'parts' && id === 'properties')) &&
                      (!small || s.drawer)
                    }
                    onClick={() => {
                      if (small && id === s.tab && s.drawer) toggleDrawer()
                      else s.activate(id)
                    }}
                  >
                    <Icon name={symbol} size={19} />
                    {small && <span>{label}</span>}
                    {id === 'validation' && s.issues.length > 0 && <em>{s.issues.length}</em>}
                  </button>
                ))}
              {small && tool(s.drawer ? 'down' : 'up', s.drawer ? t.close : t.parts, toggleDrawer)}
            </nav>
            {(!small || s.drawer) && (
              <div className="studio-body" key={s.tab}>
                {!small && <header>{s.tab === 'parts' ? t.inspector : current[2]}</header>}
                {palette ? <Palette g={g} /> : <Inspector g={g} />}
              </div>
            )}
          </aside>
          <div className="studio-viewbar">
            {tool(
              s.pan ? 'pan' : 'cursor',
              t.pan,
              () => {
                s.pan = !s.pan
                s.tool = undefined
                s.invalidate()
              },
              s.pan,
            )}
            {tool(
              'snap',
              t.snap,
              () => {
                d.snap = !d.snap
                s.invalidate()
              },
              d.snap,
            )}
            {tool(
              'grid',
              t.grid,
              () => {
                d.grid = !d.grid
                s.invalidate()
              },
              d.grid,
            )}
            {tool('focus', t.fit, () => s.fit())}
            {tool('minus', t.zoomOut, () => s.zoom(1.24))}
            {tool('plus', t.zoomIn, () => s.zoom(1 / 1.24))}
            {tool('cube', '3D', inspect, d.view.inspect)}
            {!small && trace}
          </div>
          {s.tool && isScenery(s.tool) ? (
            <div className="placement stamp-tray">
              <span>
                <b>{nameOf(t, s.tool)}</b>
                <small>{s.repeat ? t.brushHint : t.stamp}</small>
              </span>
              <button
                type="button"
                aria-pressed={s.repeat}
                onClick={() => {
                  s.repeat = !s.repeat
                  s.invalidate()
                }}
              >
                <Icon name="brush" size={17} />
                {t.brush}
              </button>
              <button className="studio-btn" aria-label={t.close} onClick={() => s.selectTool(s.tool!)}>
                <Icon name="close" size={17} />
              </button>
            </div>
          ) : s.tool ? (
            <button className="placement" onClick={() => s.selectTool(s.tool!)}>
              <b>{nameOf(t, s.tool)}</b>
              {t.chooseSpot}
              <Icon name="close" size={17} />
            </button>
          ) : (
            !s.showScenery && (
              <button className="placement" onClick={() => s.toggleScenery()} title={t.showScenery}>
                <Icon name="eyeOff" size={17} />
                {t.sceneryHidden}
              </button>
            )
          )}
          {notice && (
            <button className="placement" onClick={() => setNotice('')}>
              {notice}
              <Icon name="close" />
            </button>
          )}
          {g.storageError && <span className="notice studio-alert">{t.storage}</span>}
        </>
      )}
    </main>
  )
}
