import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Game } from '../game'
import type { StudioTab } from '../editor/studio'
import { isScenery } from '../course/objects'
import { isTool, nameOf } from '../editor/palette'
import { exportFile } from '../storage/courses'
import { BuildSets } from './BuildSets'
import { Layers } from './Layers'
import { customOrigin } from '../editor/sets'
import { SurfacePad } from './SurfacePad'
import { isShape } from '../course/contour'
import { LandscapePainter } from './LandscapePainter'
import { ShapeBar } from './ShapeBar'
import { SurveyPanel } from './SurveyPanel'
import { TimingPanel } from './TimingPanel'
import { ShotLab } from './ShotLab'
import { Lesson } from './Lesson'
import { DrawPath } from './DrawPath'
import { Inspector } from './Inspector'
import { Palette } from './Palette'
import { ToolGuide } from './ToolGuide'
import { Icon, type SymbolName } from './Icon'
import { TextField } from './Fields'
import { ScreenMode } from './ScreenMode'
import { fileMessage } from './Library'

export function Editor({ g }: { g: Game }) {
  const s = g.studio!,
    d = s.d,
    t = g.lang
  const ref = useRef<SVGSVGElement>(null)
  const [notice, setNotice] = useState('')
  const [guide, showGuide] = useState<'keyboard' | 'pointer'>()
  const small = s.small
  useLayoutEffect(() => {
    const root = ref.current?.parentElement
    if (!root || s.lesson) return
    if (s.survey?.inView) return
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
    // A resize can switch between the bottom sheet and the side inspector.
    // Wait for that layout to settle before notifying React. Reading during
    // observer delivery can otherwise trigger a second resize in WebKit.
    let pending = 0
    const observer = new ResizeObserver(() => {
      if (!pending)
        pending = requestAnimationFrame(() => {
          pending = 0
          measure()
        })
    })
    for (const element of [root, header, history, bar, parts, inspector])
      if (element) observer.observe(element)
    measure()
    return () => {
      cancelAnimationFrame(pending)
      observer.disconnect()
    }
  }, [
    s,
    small,
    s.drawer,
    s.lesson,
    s.sketch,
    s.sculpt,
    s.survey,
    s.survey?.inView,
    s.lab,
    s.timing,
    s.landscape,
    !!s.shapeKey,
  ])
  useEffect(() => {
    s.surface = ref.current ?? undefined
    let timeout: number | undefined
    d.onLocked = () => {
      window.clearTimeout(timeout)
      const msg = g.lang.layer.blocked
      setNotice(msg)
      timeout = window.setTimeout(() => setNotice((value) => (value === msg ? '' : value)), 3200)
    }
    const resize = () => s.cancel()
    const keyboard = (e: KeyboardEvent) => {
      if (e.defaultPrevented || (e.altKey && e.key === 'Enter')) return
      if ((e.target as HTMLElement).closest('input,select,textarea,dialog')) return
      if (s.lesson) {
        if (e.code === 'KeyF') s.fit()
        else if ((e.metaKey || e.ctrlKey) && (e.code === 'KeyZ' || e.code === 'KeyY')) {
          const redo = e.shiftKey || e.code === 'KeyY'
          if (s.sketch) {
            if (redo) s.sketch.redo()
            else s.sketch.undo()
          }
          if (s.landscape) s.refreshPlanting(redo ? 'redo' : 'undo')
        } else if (e.code === 'Enter' && !(e.target as HTMLElement).closest('button')) s.nextLesson()
        else return
        e.preventDefault()
        return
      }
      if (s.timing) {
        const m = s.timing
        const cmd = e.metaKey || e.ctrlKey
        if (cmd && e.code === 'KeyZ' && !e.shiftKey) m.back()
        else if (cmd && (e.code === 'KeyZ' || e.code === 'KeyY')) m.forward()
        else if (e.code === 'KeyF') s.fit()
        else if (e.code === 'KeyV') s.inspect()
        else if (e.code === 'Space' && !(e.target as HTMLElement).closest('button')) m.toggle()
        else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight')
          m.step((e.code === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 12 : 1))
        else if (e.code === 'Enter' && !(e.target as HTMLElement).closest('button,summary'))
          s.endTiming(true)
        else return
        e.preventDefault()
        return
      }
      if (s.survey) {
        const m = s.survey
        if (m.inView) {
          if (m.sky && (e.metaKey || e.ctrlKey) && (e.code === 'KeyZ' || e.code === 'KeyY')) {
            if (e.shiftKey || e.code === 'KeyY') m.sky.redo()
            else m.sky.undo()
          } else if (m.sky && e.code === 'Space' && !(e.target as HTMLElement).closest('button'))
            m.sky.play()
          else if (m.sky && e.code === 'Enter' && !(e.target as HTMLElement).closest('button'))
            s.endSky(true)
          else if (e.code === 'KeyW') {
            if (m.sky) s.endSky(false)
            else s.startSky(g.prefs.reduced)
          } else if (e.code === 'KeyV' && !m.sky) s.previewShot(false)
          else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight')
            m.heading += (e.code === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 5 : 0.25)
          else if (e.code === 'ArrowUp' || e.code === 'ArrowDown')
            s.zoom(e.code === 'ArrowUp' ? 0.94 : 1.06)
          else return
        } else if (e.code === 'KeyF') s.fit()
        else if (e.code === 'KeyV') s.inspect()
        else if (e.code === 'KeyA') m.select(0)
        else if (e.code === 'KeyB') m.select(1)
        else if (e.code === 'KeyI') s.closeSurvey()
        else if (e.code === 'KeyC') s.previewShot(true)
        else return
        s.invalidate()
        e.preventDefault()
        return
      }
      if (s.sculpt) {
        const cmd = e.metaKey || e.ctrlKey
        if (cmd && e.code === 'KeyZ' && !e.shiftKey) s.refreshSculpt('undo')
        else if (cmd && (e.code === 'KeyY' || e.code === 'KeyZ')) s.refreshSculpt('redo')
        else if (e.code === 'KeyF') s.fit()
        else if (e.code === 'KeyV') s.inspect()
        else if (e.key === 'Delete' || e.key === 'Backspace') s.refreshSculpt('remove')
        else if (e.key === 'Enter' && !(e.target as HTMLElement).closest('button,summary'))
          s.finishSculpt(true)
        else return
        e.preventDefault()
        return
      }
      if (s.landscape) {
        const cmd = e.metaKey || e.ctrlKey
        if (cmd && e.code === 'KeyZ' && !e.shiftKey) s.refreshPlanting('undo')
        else if (cmd && (e.code === 'KeyY' || e.code === 'KeyZ')) s.refreshPlanting('redo')
        else if (e.code === 'KeyF') s.fit()
        else if (e.code === 'KeyV') s.inspect()
        else if (e.key === 'Enter' && !(e.target as HTMLElement).closest('button,summary'))
          s.finishLandscape(true)
        else return
        e.preventDefault()
        return
      }
      if (s.lab) {
        if (e.metaKey || e.ctrlKey || (e.target as HTMLElement).closest('.spread-grid')) return
        if (e.code === 'KeyF') s.fit()
        else if (e.code === 'KeyV') s.inspect()
        else if (e.code === 'Space' && !(e.target as HTMLElement).closest('button')) s.lab.play()
        else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight')
          s.lab.set({
            yaw: s.lab.shot.yaw + (e.code === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : 0.1),
          })
        else return
        e.preventDefault()
        return
      }
      if (s.sketch) {
        const cmd = e.metaKey || e.ctrlKey
        if (cmd && e.code === 'KeyZ' && !e.shiftKey) s.sketch.undo()
        else if (cmd && (e.code === 'KeyY' || e.code === 'KeyZ')) s.sketch.redo()
        else if (e.key === 'Delete' || e.key === 'Backspace') s.sketch.remove()
        else if (e.code === 'KeyV') s.inspect()
        else if (e.code === 'KeyF') s.fit()
        else if (e.key === 'Enter' && !s.sketch.redraw && !(e.target as HTMLElement).closest('button'))
          s.finishPath(true)
        else return
        e.preventDefault()
        return
      }
      if (e.key === '?' || ((e.metaKey || e.ctrlKey) && e.code === 'KeyK')) {
        e.preventDefault()
        s.cancel()
        showGuide('keyboard')
        return
      }
      if ((s.tool || s.assembly) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const commit = e.key === 'Enter'
        if (commit && (e.target as Element).closest('button,summary,a')) return
        if (e.code === 'KeyR') {
          e.preventDefault()
          s.turnSet(e.shiftKey ? -15 : 15)
          return
        }
        if ((commit && e.repeat) || s.placementKey(e.code, e.shiftKey)) {
          e.preventDefault()
          return
        }
      }
      if (s.assembly) return
      if (e.metaKey || e.ctrlKey) {
        if (e.code === 'KeyG' && d.selected) {
          e.preventDefault()
          if (e.shiftKey) d.lock(!d.anyLocked)
          else s.nameLayer()
        }
        if (e.code === 'KeyA') {
          e.preventDefault()
          s.clearTool()
          d.selectMany(
            s.visible.hole.parts.filter((p) => s.showScenery || p.kind !== 'decor').map((p) => p.id),
          )
          s.tab = 'properties'
          s.invalidate()
        }
        if (e.code === 'KeyC' && d.ids.length) {
          e.preventDefault()
          g.clipboard = {
            name: d.hole.name,
            parts: structuredClone(d.group),
            origin: customOrigin(d.group),
          }
        }
        if (e.code === 'KeyV' && g.clipboard) {
          e.preventDefault()
          s.chooseSet(g.clipboard)
        }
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
      } else if (e.code === 'KeyM') s.multi()
      else if (e.code === 'KeyL') s.activate('layers')
      else if (e.code === 'KeyB') s.startPath(e.shiftKey)
      else if (e.code === 'KeyU')
        s.startSculpt(d.selected && isShape(d.selected) && !d.multiple ? d.selected : undefined)
      else if (e.code === 'KeyI') s.startSurvey()
      else if (e.code === 'KeyW') s.startSky(g.prefs.reduced)
      else if (e.code === 'KeyT') s.startTiming()
      else if (e.code === 'KeyJ') s.startLab()
      else if (e.code === 'KeyP') s.startLandscape(e.shiftKey && !!d.course.faces.length)
      else if (e.code === 'KeyG') s.toggleShape()
      else if (d.selected && e.code.startsWith('Arrow') && !e.altKey) {
        const f = e.shiftKey ? 0.5 : 0.05
        e.preventDefault()
        d.translate(
          e.code === 'ArrowRight' ? f : e.code === 'ArrowLeft' ? -f : 0,
          e.code === 'ArrowDown' ? f : e.code === 'ArrowUp' ? -f : 0,
        )
      } else if (e.code === 'KeyF') s.fit()
      else if (e.code === 'KeyV') s.inspect()
      else if (e.code === 'KeyD') s.toggleScenery()
    }
    const cancel = () => {
      s.cancel()
      s.lab?.pause()
      s.timing?.finish(true)
      s.timing?.pause()
    }
    window.addEventListener('keydown', keyboard)
    window.addEventListener('resize', resize)
    window.addEventListener('orientationchange', resize)
    document.addEventListener('visibilitychange', cancel)
    window.addEventListener('blur', cancel)
    s.invalidate()
    return () => {
      window.removeEventListener('keydown', keyboard)
      window.removeEventListener('resize', resize)
      window.removeEventListener('orientationchange', resize)
      document.removeEventListener('visibilitychange', cancel)
      window.removeEventListener('blur', cancel)
      s.surface = undefined
      d.onLocked = () => {}
      window.clearTimeout(timeout)
    }
  }, [s, d, g])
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
  const tabs: [StudioTab, SymbolName, string, string?][] = [
    ['parts', 'layers', t.parts],
    ['properties', 'sliders', t.inspector, t.edit],
    ['layers', 'list', t.selection.layers],
    ['conditions', 'scene', t.environment, t.selection.scene],
    ['validation', s.issues.length ? 'warning' : 'tick', t.validation],
    ['versions', 'clock', t.versions, t.selection.history],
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
        'editor ' +
        (s.timing
          ? 'drawing timing '
          : s.survey
            ? s.survey.inView
              ? 'photographing '
              : 'drawing measuring '
            : s.sculpt
              ? 'drawing sculpting '
              : s.landscape
                ? 'drawing planting '
                : s.lab
                  ? 'drawing studying '
                  : s.sketch
                    ? 'drawing '
                    : '') +
        (small ? 'mini ' : '') +
        (s.drawer ? 'expanded' : '')
      }
    >
      <svg
        className={
          'edit-surface ' +
          (s.pan || (s.timing && s.timing.tab !== 'path')
            ? 'panning'
            : s.timing ||
                s.survey ||
                s.tool ||
                s.lab ||
                s.sculpt ||
                s.landscape ||
                s.sketch ||
                s.assembly ||
                s.marquee
              ? 'placing'
              : '')
        }
        ref={ref}
        aria-label={s.tool || s.assembly ? 'Course Studio 3D · ' + t.keyPlace : 'Course Studio 3D'}
        tabIndex={s.tool || s.assembly ? 0 : -1}
        aria-keyshortcuts={
          s.tool || s.assembly
            ? 'ArrowLeft ArrowUp ArrowRight ArrowDown Home N R Enter Escape'
            : undefined
        }
        onPointerDown={(e) => s.down(e.nativeEvent)}
        onPointerUp={(e) => s.up(e.nativeEvent)}
        onPointerMove={(e) => s.move(e.nativeEvent)}
        onPointerLeave={() => s.leave()}
        onPointerCancel={() => s.cancel()}
        onLostPointerCapture={(e) => s.lost(e.pointerId)}
        onContextMenu={(e) => e.preventDefault()}
        onWheel={(e) => s.zoom(Math.exp(e.deltaY * 0.001))}
        onDragOver={(e) => {
          e.preventDefault()
          s.over({ x: e.clientX, y: e.clientY })
        }}
        onDragLeave={() => s.leave()}
        onDrop={(e) => {
          e.preventDefault()
          const kind = e.dataTransfer.getData('application/x-putt')
          if (isTool(kind)) s.drop(kind, e.clientX, e.clientY)
        }}
      />
      {s.lesson ? (
        <Lesson g={g} />
      ) : s.timing ? (
        <TimingPanel g={g} />
      ) : s.survey ? (
        <SurveyPanel g={g} />
      ) : s.sculpt ? (
        <SurfacePad g={g} />
      ) : s.landscape ? (
        <LandscapePainter g={g} />
      ) : s.lab ? (
        <ShotLab g={g} />
      ) : s.sketch ? (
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
              <button
                type="button"
                className="studio-btn studio-help"
                aria-haspopup="dialog"
                aria-label={t.tools.title}
                title={t.tools.title + ' (Ctrl / ⌘ K)'}
                onClick={() => showGuide('pointer')}
              >
                <Icon name="ask" size={21} />
                <span>{t.tools.title}</span>
              </button>
            </div>
            {!small && <ScreenMode t={t} surface="studio" />}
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
                .map(([id, symbol, label, compact]) => (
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
                    {small && <span>{compact ?? label}</span>}
                    {id === 'layers' && s.visibility.size > 0 && <Icon name="eyeOff" size={14} />}
                    {id === 'layers' && d.multiple && (
                      <em className="selection-count">{d.ids.length}</em>
                    )}
                    {id === 'validation' && s.issues.length > 0 && <em>{s.issues.length}</em>}
                  </button>
                ))}
              {small &&
                tool(
                  s.drawer ? 'down' : 'up',
                  s.drawer ? t.close : t.openPanel + ' · ' + current[2],
                  toggleDrawer,
                )}
            </nav>
            {(!small || s.drawer) && (
              <div className="studio-body" key={s.tab}>
                {!small && <header>{s.tab === 'parts' ? t.inspector : current[2]}</header>}
                {palette ? (
                  <Palette g={g} />
                ) : s.tab === 'layers' ? (
                  <Layers g={g} />
                ) : (
                  <Inspector g={g} />
                )}
              </div>
            )}
          </aside>
          {s.shapeKey ? (
            <ShapeBar g={g} />
          ) : (
            <div className="studio-viewbar">
              {tool(
                s.pan ? 'pan' : 'cursor',
                t.pan,
                () => {
                  const was = s.pan
                  s.clearTool()
                  s.pan = !was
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
          )}
          {s.setsOpen && <BuildSets g={g} />}
          {guide && (
            <ToolGuide g={g} keyboard={guide === 'keyboard'} dismiss={() => showGuide(undefined)} />
          )}
          {s.assembly ? (
            <div className="placement stamp-tray group-stamp">
              <span>
                <b>{s.assembly.name}</b>
                <small>{s.placementError ? t.selection.noRoom : t.stamp}</small>
                {!s.placementError && <small className="stamp-keys">{t.keyPlace}</small>}
              </span>
              <button className="studio-btn" aria-label={t.rotate} onClick={() => s.turnSet(15)}>
                <Icon name="refresh" size={17} />
                {s.stampYaw}°
              </button>
              <button className="studio-btn" aria-label={t.cancel} onClick={() => s.clearTool()}>
                <Icon name="close" size={17} />
              </button>
            </div>
          ) : s.marquee ? (
            <div className="placement stamp-tray group-stamp">
              <span>
                <b>
                  {t.selection.multi} · {d.ids.length}
                </b>
                <small>{t.selection.box}</small>
              </span>
              <button className="secondary" onClick={() => s.multi(false)}>
                <Icon name="tick" size={17} />
                {t.selection.finish}
              </button>
            </div>
          ) : s.tool ? (
            <div className="placement stamp-tray part-stamp">
              <span>
                <b>{nameOf(t, s.tool)}</b>
                <small>{isScenery(s.tool) ? (s.repeat ? t.brushHint : t.stamp) : t.chooseSpot}</small>
                <small className="stamp-keys">{t.keyPlace}</small>
              </span>
              {isScenery(s.tool) && (
                <button
                  type="button"
                  aria-pressed={s.repeat}
                  aria-label={t.brush}
                  title={t.brush}
                  onClick={() => {
                    s.repeat = !s.repeat
                    s.invalidate()
                  }}
                >
                  <Icon name="brush" size={17} />
                  <span>{t.brush}</span>
                </button>
              )}
              {s.tool !== 'cup' && (
                <button
                  type="button"
                  className="studio-btn yaw-tool"
                  aria-label={t.placeTurn}
                  title={t.placeTurn + ' (R)'}
                  onClick={() => s.turnSet(15)}
                >
                  <Icon name="refresh" size={17} />
                  {s.stampYaw}°
                </button>
              )}
              <button className="studio-btn" aria-label={t.close} onClick={() => s.selectTool(s.tool!)}>
                <Icon name="close" size={17} />
              </button>
            </div>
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
