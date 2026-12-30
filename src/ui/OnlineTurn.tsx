import type { Game } from '../game'
import { Avatar } from './Avatar'
import { Icon } from './Icon'
import { Modal } from './Modal'
import { OnlineCard, teeText } from './OnlineCard'
import { strokeCount } from '../lang/counts'

function turnStatus(g: Game) {
  const net = g.online!
  if (!net.active) return net.status === 'offline' ? 'retry' : 'reconnecting'
  if (!net.table) return 'practising'
  if (net.table.players.some((p) => !p.connected && !p.left)) return 'away'
  if (g.transition || g.round!.stage === 'moving') return 'shooting'
  if (net.pending) return 'sending'
  const turn = g.screen === 'pause' ? net.table.match?.turn : g.displayTurn
  return net.table.you === turn ? 'turn' : 'waitingFor'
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
      <Avatar id={p.avatar} size={30} />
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
  const current = g.screen === 'pause' ? table.match!.turn : g.displayTurn
  const seats = g.screen === 'pause' ? table.match!.seats : r.seats
  return (
    <Modal label={card ? g.lang.score : t.score} dismiss={close}>
      <section className={'panel club-result' + (card ? ' club-series club-live' : '')}>
        {card && <OnlineCard g={g} close={close} />}
        <h1 className={card ? 'club-label' : undefined}>
          {series && (card || series.index > 0) ? teeText(g.lang, series) : t.score}
          {card && status === 'waitingFor' && (
            <span>
              {t.waitingFor} <bdi>{table.players[current].name}</bdi>
            </span>
          )}
          {card && status === 'turn' && <span>{t.turn}</span>}
        </h1>
        <ol data-status={status}>
          {table.players.map((member, i) => (
            <li key={i} aria-current={i === current || undefined}>
              <Avatar id={member.avatar} size={card ? 32 : 38} />
              <b>{member.name}</b>
              {i === table.you && <em>{status === 'turn' ? t.turn : t.you}</em>}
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
        <button className="primary" onClick={close}>
          {g.lang.continue}
        </button>
        <button className="secondary" onClick={() => net.leave()}>
          {t.leaveGame}
        </button>
      </section>
    </Modal>
  )
}
