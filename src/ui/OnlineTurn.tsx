import { useState } from 'react'
import type { Game } from '../game'
import { Avatar } from './Avatar'
import { Icon } from './Icon'
import { Modal } from './Modal'
import { strokeCount } from '../lang/counts'

function turnStatus(g: Game) {
  const net = g.online!
  if (!net.active) return net.status === 'offline' ? 'retry' : 'reconnecting'
  if (!net.table) return 'practising'
  if (net.table.players.some((p) => !p.connected && !p.left)) return 'away'
  if (g.transition || g.round!.stage === 'moving') return 'shooting'
  if (net.pending) return 'sending'
  return net.table.you === g.displayTurn ? 'turn' : 'waitingFor'
}

export function OnlineTurn({ g }: { g: Game }) {
  const net = g.online!,
    r = g.round!,
    t = g.lang.online
  const table = net.table
  const [scores, show] = useState(false)
  const p = table?.players[g.displayTurn] ?? net.profile
  const status = turnStatus(g)
  return (
    <>
      <button
        className="club-turn glass"
        data-status={status}
        aria-label={net.status === 'offline' ? g.lang.retry : table ? t.score : t.cancel}
        aria-describedby="club-turn-status"
        aria-haspopup={table ? 'dialog' : undefined}
        onClick={() => {
          if (net.status === 'offline') void net.connect()
          else if (table) show(true)
          else net.leave()
        }}
      >
        <Avatar id={p.avatar} size={30} />
        <span id="club-turn-status" role="status" aria-atomic="true">
          <strong>{status === 'retry' ? g.lang.retry : t[status]}</strong>
          {table && <b>{p.name}</b>}
        </span>
        <Icon name={table ? 'list' : 'close'} size={16} />
      </button>
      {scores && table && (
        <Modal label={t.score} dismiss={() => show(false)}>
          <section className="panel club-result">
            <h1>{t.score}</h1>
            <ol data-status={status}>
              {table.players.map((member, i) => (
                <li key={i} aria-current={i === g.displayTurn || undefined}>
                  <Avatar id={member.avatar} size={38} />
                  <b>{member.name}</b>
                  {i === table.you && <em>{status === 'turn' ? t.turn : t.you}</em>}
                  <span>
                    {member.left
                      ? t.gone
                      : !member.connected
                        ? t.away
                        : strokeCount(g.lang, r.seats[i].strokes)}
                  </span>
                </li>
              ))}
            </ol>
            <button className="primary" onClick={() => show(false)}>
              {g.lang.continue}
            </button>
            <button className="secondary" onClick={() => net.leave()}>
              {t.leaveGame}
            </button>
          </section>
        </Modal>
      )}
    </>
  )
}
