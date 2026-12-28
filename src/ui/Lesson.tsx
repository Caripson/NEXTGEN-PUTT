import { useLayoutEffect, useRef } from 'react'
import { obstacleChoices, roomForObstacle, stations } from '../editor/lesson'
import type { Game } from '../game'
import { Icon } from './Icon'
import { PiecePreview } from './PiecePreview'
import './lesson.css'

/** Only the toolbars change. The sketch, the brush and their undo stacks
 * stay live when a player opens the full inspector halfway through. */
export function Lesson({ g }: { g: Game }) {
  const s = g.studio!,
    t = g.lang,
    k = t.lesson,
    a = s.sketch,
    b = s.landscape
  const root = useRef<HTMLDivElement>(null)
  const step = a ? 0 : b ? 1 : 2
  useLayoutEffect(() => {
    const el = root.current!,
      view = el.querySelector('.lesson-stage')!
    const resize = () => {
      const r = view.getBoundingClientRect()
      s.viewport({
        width: el.clientWidth,
        height: el.clientHeight,
        top: r.top,
        bottom: r.bottom,
        left: r.left,
        right: r.right,
      })
    }
    let raf = 0
    const observer = new ResizeObserver(() => {
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0
          resize()
        })
    })
    observer.observe(view)
    observer.observe(el)
    resize()
    return () => {
      observer.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [s, step])
  const count = a?.data.pins.length ?? 0
  const problem = a && count >= 2 && a.plan.problem
  const available = step === 2 && roomForObstacle(s.d.course)
  const fatal = step === 2 && s.issues.some((i) => i.fatal)
  const help = a
    ? problem
      ? t.draw.problems[problem]
      : a.plan.crossing
        ? t.draw.crossing
        : k.draw[Math.min(count, 3)]
    : b
      ? b.missed
        ? k.miss
        : b.changed
          ? '+' + b.result.added.length + ' · ' + k.plants
          : t.paint.start
      : fatal
        ? k.check
        : available
          ? k.review
          : k.clear
  const play = (ai: boolean) => {
    s.leaveLesson()
    if (s.issues.some((i) => i.fatal)) s.activate('validation')
    else void g.testDraft(ai)
  }
  return (
    <div ref={root} className="lesson" data-step={step + 1}>
      <header>
        <div className="lesson-id">
          <strong>
            {step + 1}
            <small> / 3</small>
          </strong>
          <div>
            <small>{k.title}</small>
            <b>{s.fixture ? t.partNames[s.fixture.kind] : k.steps[step]}</b>
          </div>
        </div>
        {(a || b) && (
          <>
            <button
              aria-label={t.undo}
              title={t.undo}
              onClick={() => (a ? a.undo() : s.refreshPlanting('undo'))}
              disabled={!(a ?? b)!.canUndo}
            >
              <Icon name="undo" />
            </button>
            <button
              aria-label={t.redo}
              title={t.redo}
              onClick={() => (a ? a.redo() : s.refreshPlanting('redo'))}
              disabled={!(a ?? b)!.canRedo}
            >
              <Icon name="redo" />
            </button>
          </>
        )}
        <button aria-label={t.fit} title={t.fit} onClick={() => s.fit()}>
          <Icon name="focus" />
        </button>
        <button aria-label={k.all} title={k.all} onClick={() => s.leaveLesson()}>
          <Icon name="layers" />
          <span>{k.all}</span>
        </button>
      </header>
      <div className="lesson-stage" />
      <section>
        <p role="status" data-warn={!!(problem || fatal || b?.missed)}>
          {help}
        </p>
        {a ? (
          <div className="lesson-actions">
            {count < 3 && (
              <button className="lesson-station" onClick={() => a.add({ ...stations[count] })}>
                <Icon name="target" />
                {k.pins[count]}
              </button>
            )}
            <button className="primary" disabled={!!a.plan.problem} onClick={() => s.nextLesson()}>
              {t.draw.apply}
              <Icon name="arrow" />
            </button>
          </div>
        ) : b ? (
          <div className="lesson-actions">
            <button disabled={!b.canFill} onClick={() => s.refreshPlanting('fill')}>
              <Icon name="brush" />
              {t.paint.fill}
            </button>
            <button className="primary" onClick={() => s.nextLesson()}>
              {t.forge.next}
              <Icon name="arrow" />
            </button>
          </div>
        ) : (
          <>
            {available && !fatal && (
              <div className="lesson-objects" role="group" aria-label={t.obstacleParts}>
                <button
                  aria-label={t.forge.none}
                  aria-pressed={!s.fixture}
                  onClick={() => s.tryFixture()}
                >
                  <Icon name="close" />
                </button>
                {obstacleChoices.map((id) => (
                  <button
                    key={id}
                    title={t.partNames[id]}
                    aria-label={t.partNames[id]}
                    aria-pressed={s.fixture?.kind === id}
                    onClick={() => s.tryFixture(id)}
                  >
                    <PiecePreview tool={id} />
                    <span>{t.partNames[id]}</span>
                  </button>
                ))}
              </div>
            )}
            <div className="lesson-actions">
              {!fatal && (
                <button onClick={() => play(true)}>
                  <Icon name="cpu" />
                  {t.aiTest}
                </button>
              )}
              <button className="primary" onClick={() => play(false)}>
                <Icon name={fatal ? 'warning' : 'play'} />
                {fatal ? t.validation : t.test}
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  )
}
