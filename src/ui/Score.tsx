import { isExpedition, singleFlag, originalIds } from '../course/model'
import { strokeCount } from '../lang/counts'
import { useLayoutEffect, useRef, useState } from 'react'
import type { Game } from '../game'
import { active, current, leaders, total, type Round } from '../rules/match'
import { copyOf } from '../editor/draft'
import { MiniBall } from './BallPicker'
import { NextHole } from './NextHole'
import { Icon } from './Icon'
import './match.css'
function relative(r: Round, id: number) {
  const par = r.holes.slice(0, r.scores[id].length).reduce((sum, h) => sum + h.par, 0)
  const n = total(r, id) - par
  return n > 0 ? '+' + n : String(n)
}
export function Handoff({ g }: { g: Game }) {
  const p = current(g.round!),
    t = g.lang
  return (
    <main className="shade handoff">
      <section className="panel compact">
        <MiniBall player={p} />
        <small>{t.pass}</small>
        <h1>{p.name}</h1>
        <p>
          {g.course?.hole.name} · {t.stroke} {active(g.round!).strokes + 1}
        </p>
        <button className="primary" onClick={() => g.handoff()}>
          {t.ready}
          <Icon name="arrow" />
        </button>
        <button onClick={() => g.pause()}>{t.pause}</button>
      </section>
    </main>
  )
}
export function Score({ g }: { g: Game }) {
  const r = g.round!,
    t = g.lang,
    last = r.stage === 'final'
  const first = leaders(r),
    tie = first.length > 1
  const winner = first.map((i) => r.players[i].name).join(' · ')
  const [regulation, setRegulation] = useState(false)
  const board = regulation && g.parentRound ? g.parentRound : r
  const reel = last && g.matchReel
  // Keep the totals and names on screen even in a 27-hole playlist. Centre the
  // first page on the current hole and retain the inspected hole on rotation.
  const table = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(820)
  const [focus, setFocus] = useState<number>()
  useLayoutEffect(() => {
    const node = table.current!
    const measure = () => setWidth(node.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  const compact = width < 440
  const nameBudget = Math.min(208, Math.max(108, Math.floor(width * 0.39)))
  const sumWidth = compact ? 53 : 68
  const deltaWidth = compact ? 43 : 54
  const available = width - sumWidth - deltaWidth
  const space = available - nameBudget
  const count = Math.min(9, Math.max(1, Math.floor(space / (compact ? 32 : 41))))
  const picked = Math.min(board.holes.length - 1, focus ?? board.index)
  const start = Math.floor(picked / count) * count
  const shown = board.holes.slice(start, start + count)
  // Spare column width goes to long names. Reserve at least two digits for
  // each score, including 8* and hole 27 on narrow screens.
  const identity = Math.min(208, Math.max(70, available - shown.length * (compact ? 25 : 39)))
  const pages = Math.ceil(board.holes.length / count)
  const rows = [...board.order].sort((a, b) => total(board, a) - total(board, b))
  const leading = leaders(board)
  const showTie = tie && !g.shareWinner
  const single = r.players.length === 1
  const par = board.holes.slice(0, board.index + 1).reduce((s, h) => s + h.par, 0)
  const edit = () => void g.edit({ hole: copyOf(g.course!.hole, g.course!.hole.name + ' · ' + t.copy) })
  return (
    <main className="shade results">
      <section
        className={
          'panel scoreboard' +
          (last ? ' complete' : '') +
          (rows.length >= 6 ? ' large-field' : '') +
          (compact ? ' narrow' : '')
        }
      >
        <div className="score-main">
          <header className="panel-heading">
            <div>
              <small>
                {r.mode === 'playoff'
                  ? t.playoff
                  : r.mode === 'tour'
                    ? r.holes.length === originalIds.length
                      ? 'Grand Tour'
                      : isExpedition(r.holes[0].id)
                        ? t.expedition.name
                        : t.tour
                    : t.match}{' '}
                · {t.hole} {r.index + 1}/{r.holes.length}
              </small>
              <h1>{last && !single ? (tie ? (showTie ? t.tie : t.winners) : t.winner) : t.score}</h1>
              {last && !single && (
                <h2 className="mint">
                  {tie && winner.length > 49
                    ? first.length +
                      ' ' +
                      t.players.toLowerCase() +
                      ' · ' +
                      strokeCount(t, total(r, first[0]))
                    : winner}
                </h2>
              )}
            </div>
            {last ? (
              <Icon name="trophy" size={40} />
            ) : (
              <button className="round secondary" aria-label={t.pause} onClick={() => g.pause()}>
                <Icon name="pause" />
              </button>
            )}
          </header>
          {r.mode === 'playoff' && g.parentRound && (
            <button
              className="secondary"
              onClick={() => {
                setFocus(undefined)
                setRegulation((v) => !v)
              }}
            >
              {regulation ? t.playoffScore : t.regulation}
            </button>
          )}
          {pages > 1 && (
            <nav className="score-pages" aria-label={t.score}>
              <button
                type="button"
                className="secondary"
                disabled={start === 0}
                onClick={() => setFocus(start - count)}
                aria-label={t.previous}
              >
                <Icon name="left" size={18} />
              </button>
              <label className="select-course">
                <select aria-label={t.choose} value={start} onChange={(e) => setFocus(+e.target.value)}>
                  {Array.from({ length: pages }, (_, i) => {
                    const from = i * count,
                      end = Math.min(from + count, board.holes.length)
                    return (
                      <option value={from} key={from}>
                        {t.hole} {from + 1}
                        {end > from + 1 ? '–' + end : ''} / {board.holes.length}
                      </option>
                    )
                  })}
                </select>
                <Icon name="down" size={18} />
              </label>
              <button
                type="button"
                className="secondary"
                disabled={start + count >= board.holes.length}
                onClick={() => setFocus(start + count)}
                aria-label={t.nextPreview}
              >
                <Icon name="chevron" size={18} />
              </button>
            </nav>
          )}
          <div className="table-scroll" tabIndex={0} ref={table} role="region" aria-label={t.score}>
            <table aria-label={t.score}>
              <colgroup>
                <col style={{ width: identity }} />
                <col span={shown.length} />
                <col style={{ width: sumWidth }} />
                <col style={{ width: deltaWidth }} />
              </colgroup>
              <thead>
                <tr>
                  <th>{t.hole}</th>
                  {shown.map((h, i) => (
                    <th scope="col" key={i} title={h.name}>
                      {board.mode === 'tour' ? singleFlag(h) : start + i + 1}
                    </th>
                  ))}
                  <th scope="col">{t.total}</th>
                  <th scope="col" aria-label={t.difference}>
                    +/−
                  </th>
                </tr>
                <tr>
                  <th scope="row">{t.par}</th>
                  {shown.map((h, i) => (
                    <td key={i}>{h.par}</td>
                  ))}
                  <td>{par}</td>
                  <td>—</td>
                </tr>
              </thead>
              <tbody>
                {rows.map((n, i) => {
                  const p = board.players[n]
                  return (
                    <tr
                      key={n}
                      className={leading.includes(n) ? 'leading' : ''}
                      style={{ animationDelay: i * 38 + 'ms' }}
                    >
                      <th scope="row">
                        <span>
                          <MiniBall player={p} />
                          <b>{p.name}</b>
                        </span>
                      </th>
                      {shown.map((h, k) => {
                        const score = board.scores[n][start + k]
                        return (
                          <td
                            key={k}
                            className={
                              score?.max ? 'maximum' : score && score.strokes < h.par ? 'under' : ''
                            }
                          >
                            {score ? score.strokes + (score.max ? '*' : '') : '·'}
                          </td>
                        )
                      })}
                      <td>
                        <b>{total(board, n)}</b>
                      </td>
                      <td>{relative(board, n)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {board.scores.some((a) => a.some((v) => v.max)) && <small>* {t.max}</small>}
          {last && showTie && <small>{t.playoffNote}</small>}
        </div>
        <footer className="score-actions">
          {last ? (
            <>
              {showTie ? (
                <>
                  <button className="primary" onClick={() => g.suddenDeath()}>
                    <Icon name="flag" />
                    {t.playoff}
                  </button>
                  <button
                    className="secondary"
                    onClick={() => {
                      g.shareWinner = true
                      g.changed()
                    }}
                  >
                    {t.shareWin}
                  </button>
                </>
              ) : (
                <>
                  <NextHole g={g} />
                  <button className="primary" onClick={() => g.rematch()}>
                    <Icon name="refresh" />
                    {t.rematch}
                  </button>
                  <button className="secondary" onClick={edit}>
                    <Icon name="studio" />
                    {t.editCopy}
                  </button>
                </>
              )}
              {reel && (
                <button className="secondary" onClick={() => void g.watchMatch(reel)}>
                  <Icon name="play" size={18} />
                  {reel.complete ? t.reels.complete : t.reels.recorded}
                </button>
              )}
              {g.best && (
                <button className="secondary" onClick={() => void g.watch(g.best!)}>
                  <Icon name="replay" />
                  {t.shotOfRound}
                </button>
              )}
              <button className="secondary" onClick={() => void g.home()}>
                <Icon name="home" />
                {t.home}
              </button>
            </>
          ) : (
            <NextHole g={g} />
          )}
        </footer>
      </section>
    </main>
  )
}
