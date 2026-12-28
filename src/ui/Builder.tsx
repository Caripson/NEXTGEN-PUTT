import { useLayoutEffect, useRef, type PointerEvent } from 'react'
import { placeName } from '../course/catalog'
import { places } from '../course/model'
import {
  buildSurfaces,
  challenges,
  layouts,
  lengths,
  type Layout,
  type Recipe,
} from '../editor/quickBuild'
import type { Game } from '../game'
import { NumberField, SelectField, TextField } from './Fields'
import { Icon } from './Icon'
import { landscapeCover } from './Landscapes'
import { Modal } from './Modal'
import { PiecePreview, tip } from './PiecePreview'
import './studio.css'
import './builder.css'

const marks: Record<Layout, [string, number, number]> = {
  line: ['M14 28L79 28', 79, 28],
  elbow: ['M14 41H48Q61 41 61 28L61 12', 61, 12],
  swing: ['M12 43H30C56 43 37 13 62 13H80', 80, 13],
  return: ['M17 43H61A15 15 0 0 0 61 13H17', 17, 13],
  fly: ['M12 28H37M55 28H80', 80, 28],
  loop: ['M12 41H61A14 14 0 0 0 61 13H46Q33 13 33 26V50', 33, 50],
}
function Mark({ layout }: { layout: Layout }) {
  const [path, x, y] = marks[layout]
  return (
    <svg viewBox="0 0 92 58" fill="none" aria-hidden="true">
      <path d={path} stroke="#092438" strokeWidth="15" strokeLinecap="round" />
      <path d={path} stroke="#5ac4a2" strokeWidth="10" strokeLinecap="round" />
      {layout === 'loop' && <path d="M22 35h23m-23 12h23" stroke="#092438" strokeWidth="2" />}
      {layout === 'loop' && <path d="M22 41h23" stroke="#5ac4a2" strokeWidth="10" />}
      {layout === 'fly' && (
        <path d="M31 28Q45 7 61 28" stroke="#fff9ed" strokeDasharray="3 3" strokeWidth="1.7" />
      )}
      <circle cx={Number(path.slice(1, 3))} cy={Number(path.slice(4, 6))} r="3.9" fill="#fff9ed" />
      <circle cx={x} cy={y} r="5.8" fill="#ff6456" stroke="#fff9ed" strokeWidth="1.5" />
    </svg>
  )
}

type XY = { x: number; y: number }
function span(a: XY, b: XY) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function Window({ g }: { g: Game }) {
  const s = g.builder!,
    t = g.lang,
    k = t.forge
  const ref = useRef<HTMLDivElement>(null)
  const fingers = useRef(new Map<number, XY>()).current
  useLayoutEffect(() => {
    const el = ref.current!
    const resize = () => {
      s.viewport(el.getBoundingClientRect())
      fingers.clear()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    resize()
    const stop = () => fingers.clear()
    window.addEventListener('blur', stop)
    return () => {
      observer.disconnect()
      window.removeEventListener('blur', stop)
    }
  }, [s, fingers])
  function move(e: PointerEvent<HTMLDivElement>) {
    const from = fingers.get(e.pointerId)
    if (!from) return
    const to = { x: e.clientX, y: e.clientY }
    const other = Array.from(fingers).find(([id]) => id !== e.pointerId)?.[1]
    if (other) {
      const size = span(other, from)
      if (size > 4) s.magnify(span(other, to) / size)
    } else s.rotate(to.x - from.x, to.y - from.y)
    fingers.set(e.pointerId, to)
    g.changed()
  }
  const release = (e: PointerEvent<HTMLDivElement>) => {
    fingers.delete(e.pointerId)
  }
  const modes = ['inspect', 'top', 'shot'] as const
  const switchView = (m: (typeof modes)[number]) => {
    s.reset()
    s.mode = m
    if (m === 'shot') {
      s.angle = 0
      s.tilt = 0
    }
    g.world?.rig.reset()
    g.changed()
  }
  return (
    <div className="build-stage">
      <div className="build-title">
        <button className="round" aria-label={t.back} onClick={() => g.escape()}>
          <Icon name="back" />
        </button>
        <div>
          <h1>{k.title}</h1>
          <span>
            {s.layout.length.toFixed(1)} m · {t.par} {s.layout.hole.par} · {s.layout.hole.parts.length}{' '}
            {t.parts.toLocaleLowerCase()}
          </span>
        </div>
      </div>
      <div
        className="build-window"
        ref={ref}
        aria-label={k.orbit}
        tabIndex={0}
        onPointerDown={(e) => {
          if (fingers.size > 1 || e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
        }}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        onWheel={(e) => s.magnify(Math.exp(-e.deltaY * 0.001))}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
            s.rotate(e.key === 'ArrowLeft' ? -18 : 18, 0)
          else if (e.key === 'ArrowUp' || e.key === 'ArrowDown')
            s.rotate(0, e.key === 'ArrowUp' ? -14 : 14)
          else return
          e.preventDefault()
          g.changed()
        }}
      />
      <div className="build-orbit">
        {modes.map((mode, i) => {
          const label = ['3D', t.top, t.shot][i]
          return (
            <button
              key={mode}
              title={label}
              aria-label={label}
              aria-pressed={s.mode === mode}
              onClick={() => switchView(mode)}
            >
              <Icon name={(['cube', 'grid', 'target'] as const)[i]} size={19} />
              <span>{label}</span>
            </button>
          )
        })}
        <button title={t.zoomOut} aria-label={t.zoomOut} onClick={() => s.magnify(0.82)}>
          <Icon name="minus" size={18} />
        </button>
        <button title={t.zoomIn} aria-label={t.zoomIn} onClick={() => s.magnify(1.2)}>
          <Icon name="plus" size={18} />
        </button>
        <button title={t.fit} aria-label={t.fit} onClick={() => switchView(s.mode)}>
          <Icon name="focus" size={18} />
        </button>
      </div>
    </div>
  )
}

export function Builder({ g }: { g: Game }) {
  const s = g.builder!,
    t = g.lang,
    k = t.forge,
    r = s.choice
  const { hole } = s.layout
  const update = (patch: Partial<Recipe>) => void g.design(patch)
  const step = (index: number) => {
    s.step = index
    g.changed()
  }
  const toggle = (key: 'mirror' | 'bank' | 'island' | 'scenery', label: string) => (
    <button
      type="button"
      className="build-option"
      aria-pressed={r[key]}
      onClick={() => update({ [key]: !r[key] })}
    >
      <Icon name={r[key] ? 'tick' : 'plus'} size={18} />
      {label}
    </button>
  )
  const atEnd = s.step === 3
  const busy = s.progress < 1
  return (
    <main className="quick-build">
      <Window g={g} />
      <aside className="build-settings" aria-label={k.title} aria-busy={busy}>
        <nav inert={busy}>
          {k.steps.map((label, i) => (
            <button
              key={label}
              aria-label={label}
              aria-current={s.step === i ? 'step' : undefined}
              onClick={() => step(i)}
            >
              <span>{i + 1}</span>
              {label}
            </button>
          ))}
        </nav>
        <section className="build-fields" key={s.step} inert={busy}>
          <h2>{k.headings[s.step]}</h2>
          {s.step === 0 ? (
            <>
              <div className="build-routes">
                {layouts.map((id) => (
                  <button
                    key={id}
                    aria-pressed={r.layout === id}
                    onClick={() => {
                      if (r.layout !== id) update({ layout: id, par: undefined })
                    }}
                  >
                    <Mark layout={id} />
                    {k.names[id]}
                  </button>
                ))}
              </div>
              <div className="build-segments">
                <span>{t.length}</span>
                {lengths.map((length, i) => (
                  <button
                    key={length}
                    aria-pressed={r.length === length}
                    onClick={() => update({ length })}
                  >
                    {k.lengths[i]}
                  </button>
                ))}
              </div>
              <div className="build-segments">
                <span>{t.width}</span>
                {([1.8, 2.4, 3] as const).map((width) => (
                  <button
                    key={width}
                    aria-pressed={r.width === width}
                    onClick={() => update({ width })}
                  >
                    {width} m
                  </button>
                ))}
              </div>
              {r.layout === 'fly' ? (
                <p>{k.jumpHint}</p>
              ) : (
                r.layout !== 'line' && (
                  <>
                    <div className="build-options">
                      {toggle('mirror', t.mirror)}
                      {toggle('bank', t.draw.bank)}
                    </div>
                    <p>{r.layout === 'loop' ? k.loopHint : k.shapeHint}</p>
                  </>
                )
              )}
              <SelectField
                name={t.surface}
                options={buildSurfaces}
                labels={t.surfaces}
                value={r.surface}
                change={(surface) => update({ surface })}
              />
              <div className="build-variant">
                <NumberField
                  name={t.paint.seed}
                  value={r.seed}
                  change={(seed) => update({ seed: Math.round(seed) })}
                  min={1}
                  max={999999}
                  step={1}
                />
                <button
                  className="secondary"
                  title={t.paint.variant}
                  aria-label={t.paint.variant}
                  onClick={() => update({ seed: ((r.seed * 48271) % 999983) + 1 })}
                >
                  <Icon name="shuffle" />
                </button>
              </div>
            </>
          ) : s.step === 1 ? (
            <>
              <div className="build-obstacles">
                {challenges.map((challenge) => (
                  <button
                    key={challenge}
                    aria-pressed={r.challenge === challenge}
                    onClick={() => update({ challenge })}
                  >
                    {challenge === 'none' ? (
                      <Icon name="arrow" size={30} />
                    ) : (
                      <PiecePreview tool={challenge} />
                    )}
                    {challenge === 'none' ? k.none : t.partNames[challenge]}
                  </button>
                ))}
              </div>
              <p>{r.challenge === 'none' ? k.noneHint : tip(r.challenge, g.prefs.language, '')}</p>
            </>
          ) : s.step === 2 ? (
            <>
              <div className="build-options">
                {toggle('island', t.partNames.island)}
                {toggle('scenery', k.decor)}
              </div>
              <SelectField
                name={k.light}
                options={['local', 'day', 'gold', 'night'] as const}
                labels={k.lights}
                value={r.light}
                change={(light) => update({ light })}
              />
              <div className="build-places">
                {places.map((place) => (
                  <button
                    key={place}
                    aria-pressed={r.place === place}
                    onClick={() => update({ place })}
                  >
                    <img src={landscapeCover(place)} loading="lazy" decoding="async" alt="" />
                    <span>{placeName(place, t.studioLocations)}</span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <TextField
                name={t.holeName}
                value={hole.name}
                change={(name) => {
                  hole.name = name
                  s.touched = true
                  g.changed()
                }}
              />
              <NumberField
                name={t.par}
                value={hole.par}
                change={(n) => update({ par: Math.round(n) })}
                min={1}
                max={8}
                step={1}
              />
              <NumberField
                name={t.wind}
                value={r.wind}
                change={(wind) => update({ wind })}
                min={0}
                max={10}
                step={0.5}
                unit="m/s"
              />
              <div className="build-review">
                {[
                  k.names[r.layout],
                  r.challenge === 'none' ? k.none : t.partNames[r.challenge],
                  placeName(r.place, t.studioLocations),
                ].map((text, i) => (
                  <button key={i} onClick={() => step(i)}>
                    <span>{k.steps[i]}</span>
                    {text}
                    <Icon name="pencil" size={18} />
                  </button>
                ))}
              </div>
              <p>{k.finish}</p>
              <button className="secondary" onClick={() => void g.keepDesign('ai')}>
                <Icon name="cpu" size={19} />
                {t.aiTest}
              </button>
            </>
          )}
        </section>
        <footer inert={busy}>
          <button className="secondary" onClick={() => void g.keepDesign('play')}>
            <Icon name="play" size={18} />
            {t.test}
          </button>
          <button
            className="primary"
            onClick={() => {
              if (atEnd) void g.keepDesign('edit')
              else step(s.step + 1)
            }}
          >
            {atEnd ? k.edit : k.next}
            <Icon name={atEnd ? 'studio' : 'arrow'} size={18} />
          </button>
        </footer>
        {busy && (
          <div className="build-loading">
            <progress value={s.progress} max={1} aria-label={t.loading} />
            {t.loading} · {Math.round(s.progress * 100)}%
          </div>
        )}
      </aside>
      {s.confirmLeave && (
        <Modal label={k.title} dismiss={() => g.escape()} confirm>
          <section className="panel build-leave">
            <h2>{k.title}</h2>
            <p>{k.warning}</p>
            <button className="primary" data-initial-focus onClick={() => g.escape()}>
              {k.builder}
            </button>
            <button className="secondary" onClick={() => void g.openLibrary()}>
              {k.leave}
            </button>
          </section>
        </Modal>
      )}
    </main>
  )
}
