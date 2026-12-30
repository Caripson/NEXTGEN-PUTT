import { useState } from 'react'
import type { Game } from '../game'
import { Avatar } from './Avatar'
import { Icon } from './Icon'
import { Modal } from './Modal'
import { strokeCount } from '../lang/counts'

export function OnlineTurn({ g }: { g: Game }) {
  const net = g.online!,
    r = g.round!,
    t = g.lang.online
  const table = net.table
  const [scores, show] = useState(false)
  const me = table?.you === g.displayTurn
  const p = table?.players[g.displayTurn] ?? net.profile
  const away = table?.players.some((p) => !p.connected && !p.left)
  const turn = !net.active
    ? net.status === 'offline'
      ? g.lang.retry
      : t.reconnecting
    : away
      ? t.away
      : !table
        ? t.practising
        : g.transition || r.stage === 'moving'
          ? t.shooting
          : net.pending
            ? t.sending
            : me
              ? t.turn
              : t.theirTurn
  return (
    <>
      <button
        className={'club-turn glass' + (me ? ' mine' : '')}
        aria-label={net.status === 'offline' ? g.lang.retry : table ? t.score : t.cancel}
        aria-haspopup={table ? 'dialog' : undefined}
        onClick={() => {
          if (net.status === 'offline') void net.connect()
          else if (table) show(true)
          else net.leave()
        }}
      >
        <Avatar id={p.avatar} size={30} />
        <span role="status">
          <strong>{turn}</strong>
          {table && <b>{p.name}</b>}
        </span>
        <Icon name={table ? 'list' : 'close'} size={16} />
      </button>
      {scores && table && (
        <Modal label={t.score} dismiss={() => show(false)}>
          <section className="panel club-result">
            <h1>{t.score}</h1>
            <ol>
              {table.players.map((member, i) => (
                <li key={i}>
                  <Avatar id={member.avatar} size={38} />
                  <b>{member.name}</b>
                  {i === table.you && <em>{t.you}</em>}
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
