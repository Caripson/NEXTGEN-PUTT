import { useState } from 'react'
import type { Game } from '../game'
import { active, current, leaders, total, type Round } from '../rules/match'
import { copyOf } from '../editor/draft'
import { MiniBall } from './BallPicker'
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
    <div className="shade handoff">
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
    </div>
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
  const rows = [...board.order].sort((a, b) => total(board, a) - total(board, b))
  const leading = leaders(board)
  const showTie = tie && !g.shareWinner
  const single = r.players.length === 1
  const par = board.holes.slice(0, board.index + 1).reduce((s, h) => s + h.par, 0)
  const edit = () => void g.edit({ hole: copyOf(g.course!.hole, g.course!.hole.name + ' · ' + t.copy) })
  return (
    <main className="shade results">
      <section className="panel scoreboard">
        <header className="panel-heading">
          <div>
            <small>
              {r.mode === 'playoff' ? t.playoff : r.mode === 'tour' ? t.tour : t.match} · {t.hole}{' '}
              {r.index + 1}/{r.holes.length}
            </small>
            <h1>{last && !single ? (tie ? (showTie ? t.tie : t.winners) : t.winner) : t.score}</h1>
            {last && !single && <h2 className="mint">{winner}</h2>}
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
          <button className="secondary" onClick={() => setRegulation((v) => !v)}>
            {regulation ? t.playoffScore : t.regulation}
          </button>
        )}
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{t.hole}</th>
                {board.holes.map((h, i) => (
                  <th key={i} title={h.name}>
                    {i + 1}
                  </th>
                ))}
                <th>{t.total}</th>
                <th>+/−</th>
              </tr>
              <tr>
                <th>{t.par}</th>
                {board.holes.map((h, i) => (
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
                    <th>
                      <span>
                        <MiniBall player={p} />
                        {p.name}
                      </span>
                    </th>
                    {board.holes.map((h, k) => {
                      const score = board.scores[n][k]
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
            <button className="primary" onClick={() => void g.advanceHole()}>
              {t.next}
              <Icon name="arrow" />
            </button>
          )}
        </footer>
      </section>
    </main>
  )
}
