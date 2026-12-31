import { useState } from 'react'
import type { Game } from '../game'
import { Avatar } from './Avatar'
import { MiniBall } from './BallPicker'
import { golfer, type Profile } from '../online/protocol'
import { colors } from '../rules/styles'
import { Icon } from './Icon'
import { Modal } from './Modal'
import { OnlineCard, teeText } from './OnlineCard'
import { strokeCount } from '../lang/counts'

/** A fixed colour cue even when the ball rolls with its print facing the turf. */
export function PlayerAvatar({ g, player, size }: { g: Game; player: Profile; size: number }) {
  const ball = golfer(player)
  return (
    <i
      className="club-player"
      role="img"
      aria-label={
        g.lang.online.animals[player.avatar] + ' · ' + g.lang.colorNames[colors.indexOf(ball.color)]
      }
    >
      <Avatar id={player.avatar} size={size} />
      <MiniBall player={ball} />
    </i>
  )
}

export function turnStatus(g: Game) {
  const net = g.online!
  if (!net.active) return net.status === 'offline' ? 'retry' : 'reconnecting'
  if (!net.table) return 'practising'
  if (net.table.players.some((p) => !p.connected && !p.left)) return 'away'
  if (g.transition || g.round!.stage === 'moving') return 'shooting'
  if (g.round!.stage === 'final') return 'complete'
  if (net.pending) return 'sending'
  return net.table.you === g.displayTurn ? 'turn' : 'waitingFor'
}

/** Only explicit confirmation ends an unfinished online match. */
export function LeaveMatch({ g, className = 'secondary' }: { g: Game; className?: string }) {
  const [confirm, ask] = useState(false)
  const net = g.online!
  const t = g.lang.online
  const duel = net.table!.players.filter((p) => !p.left).length === 2
  return (
    <>
      <button className={className} aria-haspopup="dialog" onClick={() => ask(true)}>
        {t.leaveGame}
      </button>
      {confirm && (
        <Modal label={t.leaveQuestion} dismiss={() => ask(false)} confirm>
          <section className="panel compact club-leave">
            <h1>{t.leaveQuestion}</h1>
            <p>{duel ? t.leaveDuel : t.leaveGroup}</p>
            <button className="primary" data-initial-focus onClick={() => ask(false)}>
              {g.lang.stay}
            </button>
            <button className="secondary" onClick={() => net.leave()}>
              {t.confirmLeave}
            </button>
          </section>
        </Modal>
      )}
    </>
  )
}

export function OnlineTurn({ g, open }: { g: Game; open: () => void }) {
  const net = g.online!,
    t = g.lang.online
  const table = net.table
  const p = table?.players[g.displayTurn] ?? net.profile
  const status = turnStatus(g)
  const label = (table?.series?.holes.length ?? 1) > 1 ? g.lang.score : t.score
  return (
    <button
      className="club-turn glass"
      data-status={status}
      aria-label={net.status === 'offline' ? g.lang.retry : table ? label : t.cancel}
      aria-describedby="club-turn-status"
      aria-haspopup={table ? 'dialog' : undefined}
      title={table ? label : undefined}
      onClick={() => {
        if (net.status === 'offline') void net.connect()
        else if (table) open()
        else net.leave()
      }}
    >
      <PlayerAvatar g={g} player={p} size={30} />
      <span id="club-turn-status" role="status" aria-atomic="true">
        <strong>{status === 'retry' ? g.lang.retry : t[status]}</strong>
        {table && <b>{p.name}</b>}
      </span>
      <Icon name={table ? 'list' : 'close'} size={16} />
    </button>
  )
}

export function OnlineScores({ g, close }: { g: Game; close: () => void }) {
  const net = g.online!,
    r = g.round!,
    t = g.lang.online
  const table = net.table!
  const series = table.series
  const card = series && series.holes.length > 1
  const status = turnStatus(g)
  const current = g.displayTurn
  const seats = r.seats
  return (
    <Modal label={card ? g.lang.score : t.score} dismiss={close}>
      <section className={'panel club-result' + (card ? ' club-series club-live' : '')}>
        {card && <OnlineCard g={g} close={close} />}
        <h1 className={card ? 'club-label' : undefined} aria-live="polite">
          {series && (card || series.index > 0) ? teeText(g.lang, series) : t.score}
          {status === 'waitingFor' && (
            <span>
              {t.waitingFor} <bdi>{table.players[current].name}</bdi>
            </span>
          )}
          {card && status === 'turn' && <span>{t.turn}</span>}
        </h1>
        <ol data-status={status}>
          {table.players.map((member, i) => (
            <li key={i} aria-current={i === current || undefined}>
              <PlayerAvatar g={g} player={member} size={card ? 32 : 38} />
              <b>{member.name}</b>
              {i === table.you && <em>{!card && status === 'turn' ? t.turn : t.you}</em>}
              <span>
                {member.left
                  ? t.gone
                  : !member.connected
                    ? t.away
                    : strokeCount(g.lang, seats[i].strokes)}
              </span>
            </li>
          ))}
        </ol>
        <button
          className="primary"
          onClick={() => {
            close()
            if (g.screen === 'pause') g.resume()
          }}
        >
          {g.lang.continue}
        </button>
        <LeaveMatch g={g} />
      </section>
    </Modal>
  )
}
