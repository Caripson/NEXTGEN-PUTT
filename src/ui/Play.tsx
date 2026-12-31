import { useLayoutEffect, useRef, useState } from 'react'
import { LeaveMatch, OnlineScores, OnlineTurn, turnStatus } from './OnlineTurn'
import { NextHole } from './NextHole'
import { BallGrip } from './BallGrip'
import { playableArea } from '../render/framing'
import { readHud } from './hudLayout'
import { decimal, strokeCount } from '../lang/counts'
import { type Game } from '../game'
import { active } from '../rules/match'
import { MiniBall } from './BallPicker'
import { Icon } from './Icon'
import { Practice } from './Replay'
import { copyOf } from '../editor/draft'
import { ScreenMode } from './ScreenMode'
import { Location } from './Home'
export function Play({ g }: { g: Game }) {
  const t = g.lang,
    r = g.round!,
    c = g.course!,
    s = r.seats[g.displayTurn],
    p = r.players[g.displayTurn],
    w = g.wind
  const hud = useRef<HTMLElement>(null)
  const [scores, showScores] = useState(false)
  const series = g.online?.table?.series
  const ready = g.canHit
  useLayoutEffect(() => {
    const node = hud.current
    if (!node) return
    const measure = () => {
      // Keep the framing stable when a putt starts.
      if (
        (g.round?.stage === 'ready' && !g.transition && !g.flying) ||
        node.clientWidth !== g.area?.width ||
        node.clientHeight !== g.area.height
      )
        g.area = playableArea(readHud(node))
    }
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    for (const element of node.querySelectorAll(
      '.hud-top, .hud-top > *, .fine, .dial, .fast-cpu, .back-editor, .practice',
    ))
      observer.observe(element)
    measure()
    return () => observer.disconnect()
  }, [g, ready, g.prefs.controls, g.prefs.side, c, p])
  const charging = g.input?.charge.active
  const holed = g.toast === t.ace || g.toast === t.sunk
  const mode = g.view.mode === 'overview' ? t.overview : g.view.mode === 'top' ? t.top : t.shot
  const units = Math.round(g.power * 1000)
  const pct = units / 10
  const label = (g.prefs.language === 'sv' ? String(pct).replace('.', ',') : String(pct)) + '%'
  const pin =
    g.canHit && g.prefs.assist !== 'off' && g.view.mode === 'shot'
      ? (g.world?.rig.cupSide(c, s.ball, g.view.yaw) ?? 0)
      : 0
  const strokes = Math.min(8, s.strokes + (r.stage === 'moving' ? 1 : 0))
  return (
    <main
      ref={hud}
      className={
        'hud ' +
        g.prefs.side +
        ' ' +
        (g.prefs.controls === 'set' ? 'set-mode' : 'pull-mode') +
        (charging ? ' drawing-ball' : '') +
        (holed ? ' at-cup' : '')
      }
    >
      <div className="hud-top">
        {g.online && <OnlineTurn g={g} open={() => showScores(true)} />}
        <div className="course-title glass">
          {series && series.index >= series.holes.length ? (
            <strong title={t.playoff}>
              <Icon name="trophy" size={18} />
            </strong>
          ) : series && series.holes.length > 1 ? (
            <strong className="club-hole">
              {series.index + 1}/{series.holes.length}
            </strong>
          ) : (
            <strong>{String(g.number).padStart(2, '0')}</strong>
          )}
          <div>
            <b>{c.hole.name}</b>
            <span>
              <Location g={g} />{' '}
              <em>
                {t.par} {c.hole.par}
              </em>
              <span className="hole-numbers">
                <span>
                  {t.strokes} <strong data-testid="strokes">{strokes}</strong>
                </span>
                <span aria-label={t.distance}>{decimal(g.prefs.language, g.remaining)} m</span>
              </span>
            </span>
          </div>
        </div>
        <div className="wind glass" title={t.wind}>
          <span style={{ transform: `rotate(${w.bearing - g.view.yaw}deg)` }}>
            <Icon name="compass" size={20} />
          </span>
          {decimal(g.prefs.language, w.speed)} m/s
        </div>
        <ScreenMode t={t} surface="hud" disabled={charging || g.flying} />
        <button
          className="glass round"
          aria-label={t.camera}
          title={mode}
          disabled={charging || g.flying}
          onClick={() => g.cycle()}
        >
          <Icon name="camera" />
        </button>
        <button
          className="glass round"
          aria-label={t.reset}
          disabled={charging || g.flying}
          onClick={() => g.resetView()}
        >
          <Icon name="target" />
        </button>
        <button className="glass round" aria-label={t.pause} onClick={() => g.pause()}>
          <Icon name="pause" />
        </button>
      </div>
      {scores && g.online?.table && <OnlineScores g={g} close={() => showScores(false)} />}
      <div className="player on-course-name" role="status">
        <b>{p.name}</b>
      </div>
      {pin !== 0 && (
        <div className={'pin-hint glass ' + (pin < 0 ? 'to-left' : 'to-right')} aria-hidden="true">
          {pin < 0 && <Icon name="left" size={16} />}
          <Icon name="flag" size={17} />
          {pin > 0 && <Icon name="chevron" size={16} />}
        </div>
      )}
      {g.flying && (
        <div className="flyover glass">
          <span>{t.flyover}</span>
          <button className="secondary" onClick={() => g.skipIntro()}>
            {t.skip}
            <Icon name="skip" size={18} />
          </button>
        </div>
      )}
      {g.challenge && <Practice g={g} />}
      {r.mode === 'test' && (
        <button className="back-editor glass" onClick={() => g.returnToEditor()}>
          <Icon name="studio" />
          {t.backEditor}
        </button>
      )}
      {p.cpu && (
        <button
          className="fast-cpu glass"
          aria-label={g.opponent.fast ? t.normal : t.fast}
          aria-pressed={g.opponent.fast}
          onClick={() => g.toggleFast()}
        >
          <Icon name="fast" />
          <span>
            {p.cpu} · {r.stage === 'moving' ? t.stroke : g.opponent.planning ? t.planning : t.aiming}
          </span>
          <b>{g.opponent.fast ? '4×' : '1×'}</b>
        </button>
      )}
      {g.canHit && (
        <>
          {r.mode === 'online' && (
            <div className="club-your-turn" key={r.serial} aria-hidden="true">
              {t.online.turn}
            </div>
          )}
          {g.prefs.tips && !g.challenge && !charging && g.view.mode === 'shot' && (
            <div className="help glass">
              <Icon name="drag" />
              <div>
                <b>{g.prefs.controls === 'swing' ? t.swingMode : t.aim}</b>
                <span>
                  {g.prefs.controls === 'swing'
                    ? t.swingHelp
                    : g.prefs.controls === 'pull'
                      ? t.helpPull
                      : t.setHelp}
                </span>
              </div>
            </div>
          )}
          {g.prefs.controls !== 'set' && <BallGrip g={g} label={label} />}
          <div className="fine">
            <button
              aria-label={t.fineLeft}
              className="glass round"
              disabled={charging}
              onClick={() => g.nudge(-0.2)}
            >
              <Icon name="left" />
            </button>
            <span className="angle">{g.headingText}°</span>
            <button
              aria-label={t.fineRight}
              className="glass round"
              disabled={charging}
              onClick={() => g.nudge(0.2)}
            >
              <Icon name="chevron" />
            </button>
          </div>
          {g.prefs.controls === 'set' && (
            <div className="dial glass">
              <div className="dial-fine">
                <button
                  aria-label={t.power + ' −'}
                  disabled={units <= 1}
                  onClick={() => g.setDial(units - 1)}
                >
                  <Icon name="minus" size={18} />
                </button>
                <span>
                  <small>{t.power}</small>
                  {label}
                </span>
                <button
                  aria-label={t.power + ' +'}
                  disabled={units >= 1000}
                  onClick={() => g.setDial(units + 1)}
                >
                  <Icon name="plus" size={18} />
                </button>
              </div>
              <input
                aria-label={t.power}
                aria-valuetext={label}
                type="range"
                min="1"
                max="1000"
                value={units}
                onChange={(e) => g.setDial(e.target.valueAsNumber)}
              />
              <button className="primary" onClick={() => g.putt(g.dial)}>
                {t.shoot}
              </button>
            </div>
          )}
        </>
      )}
      {g.toast && (
        <div role="status" className={holed ? 'toast glass holed' : 'toast glass'}>
          {holed && <Icon name={g.toast === t.ace ? 'trophy' : 'tick'} size={23} />}
          {g.toast}
          {holed && (
            <button
              className="end-salute"
              aria-label={t.skip}
              title={t.skip}
              onClick={() => g.skipFinish()}
            >
              <Icon name="chevron" size={20} />
            </button>
          )}
        </div>
      )}
    </main>
  )
}
export function Pause({ g }: { g: Game }) {
  const t = g.lang
  const [scores, showScores] = useState(false)
  const table = g.online?.table
  const status = table ? turnStatus(g) : undefined
  if (scores && table) return <OnlineScores g={g} close={() => showScores(false)} />
  return (
    <main className="shade">
      <section className="panel compact">
        <h1 className={table ? 'club-menu-status' : undefined}>
          {!status ? (
            t.paused
          ) : status === 'retry' ? (
            t.online.offline
          ) : status === 'waitingFor' ? (
            <>
              {t.online.waitingFor} <bdi>{table!.players[g.displayTurn].name}</bdi>
            </>
          ) : status === 'shooting' ? (
            t.online.title
          ) : (
            t.online[status]
          )}
        </h1>
        {table && <p>{t.online.paused}</p>}
        {g.round && (
          <div className="paused-player">
            <MiniBall player={g.round.players[g.displayTurn]} />
            <strong>{g.round.players[g.displayTurn].name}</strong>
            <span>
              {strokeCount(t, g.round.seats[g.displayTurn].strokes)} ·{' '}
              {decimal(g.prefs.language, g.remaining)} m
            </span>
          </div>
        )}
        <button className="primary" onClick={() => g.resume()}>
          <Icon name="play" />
          {t.continue}
        </button>
        {g.online?.table && (
          <button className="secondary" aria-haspopup="dialog" onClick={() => showScores(true)}>
            <Icon name="list" />
            {t.score}
          </button>
        )}
        {g.online?.queued && (
          <button className="secondary" onClick={() => g.online?.leave()}>
            <Icon name="back" />
            {t.online.cancel}
          </button>
        )}
        {g.round?.mode === 'test' && (
          <button className="secondary" onClick={() => g.returnToEditor()}>
            <Icon name="studio" />
            {t.backEditor}
          </button>
        )}
        {g.challenge && (
          <button className="secondary" onClick={() => g.exitChallenge()}>
            {t.endChallenge}
          </button>
        )}
        <button className="secondary" onClick={() => g.settings()}>
          <Icon name="settings" />
          {t.settings}
        </button>
        {table ? (
          <LeaveMatch g={g} />
        ) : (
          <button className="secondary" onClick={() => void g.home()}>
            <Icon name="home" />
            {t.home}
          </button>
        )}
      </section>
    </main>
  )
}
export function End({ g }: { g: Game }) {
  const t = g.lang
  const seat = active(g.round!)
  const quick = g.round?.mode === 'quick'
  return (
    <main className="shade">
      <section className={'panel compact' + (quick ? ' finish' : '')}>
        <header>
          <h1>{seat.max ? t.limit : seat.strokes === 1 ? t.ace : t.sunk}</h1>
          <div>
            {g.course?.hole.name} · {strokeCount(t, seat.strokes)}
          </div>
        </header>
        {quick && <NextHole g={g} />}
        <div className={quick ? 'finish-tools' : 'test-tools'}>
          {g.round?.mode === 'test' && (
            <button className="primary" onClick={() => g.returnToEditor()}>
              <Icon name="studio" />
              {t.backEditor}
            </button>
          )}
          {g.round?.mode === 'test' && (
            <button className="secondary" onClick={() => void g.duel()}>
              <Icon name="players" />
              {t.duel}
            </button>
          )}
          <button className={quick ? 'secondary' : 'primary'} onClick={() => g.rematch()}>
            <Icon name="refresh" />
            {t.again}
          </button>
          {g.round?.mode === 'quick' && g.round.stage === 'final' && (
            <>
              {g.best && (
                <>
                  <button className="secondary" onClick={() => void g.watch(g.best!)}>
                    <Icon name="replay" />
                    {t.watch}
                  </button>
                  <button className="secondary" onClick={() => void g.beat(g.best!)}>
                    <Icon name="target" />
                    {t.beat}
                  </button>
                </>
              )}
              <button
                className="secondary"
                onClick={() =>
                  void g.edit({ hole: copyOf(g.course!.hole, g.course!.hole.name + ' · ' + t.copy) })
                }
              >
                <Icon name="studio" />
                {t.editCopy}
              </button>
            </>
          )}
          <button className="secondary" onClick={() => void g.home()}>
            <Icon name="home" />
            {t.home}
          </button>
        </div>
      </section>
    </main>
  )
}
