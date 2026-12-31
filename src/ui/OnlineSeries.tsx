import { useEffect, useState, type ReactNode } from 'react'
import { originals, placeName } from '../course/catalog'
import type { Game } from '../game'
import { strokeCount } from '../lang/counts'
import { lengths, type MatchLength, type Reaction } from '../online/series'
import { Avatar } from './Avatar'
import { Icon } from './Icon'
import { OnlineCard, holesText, standings, teeText } from './OnlineCard'
import { LeaveMatch } from './OnlineTurn'

export function LengthOptions({
  g,
  value,
  choose,
}: {
  g: Game
  value: MatchLength
  choose: (length: MatchLength) => void
}) {
  return (
    <div className="club-segments" role="group" aria-label={g.lang.online.length}>
      {lengths.map((length) => (
        <button key={length} aria-pressed={value === length} onClick={() => choose(length)}>
          {holesText(g.lang, length)}
        </button>
      ))}
    </div>
  )
}

export function ReactionSwitch({ g }: { g: Game }) {
  const net = g.online!
  const t = g.lang.online
  const label = net.reactions ? t.hideReactions : t.showReactions
  return (
    <button
      className="club-reaction-switch"
      title={label}
      aria-label={label}
      onClick={() => {
        net.reactions = !net.reactions
        g.changed()
      }}
    >
      <Icon name={net.reactions ? 'eye' : 'eyeOff'} size={18} />
      <span>{label}</span>
    </button>
  )
}

const symbols = { applause: '👏', congrats: '🎉' }

function Cheers({ g }: { g: Game }) {
  const net = g.online!,
    t = g.lang.online
  const table = net.table!,
    series = table.series!
  const other = 1 - table.you
  const opponent = table.players[other]
  const received = series.replies[other].reaction
  const sent = series.replies[table.you].reaction
  if (opponent.departed && (!received || !net.reactions)) return null
  const choices: Reaction[] = ['applause']
  if (series.winner === other) choices.push('congrats')
  return (
    <section className="club-cheers" aria-label={t.reactions}>
      {net.reactions && (
        <>
          <div className="club-cheer-message" role="status">
            {received ? (
              <>
                <bdi>{opponent.name}</bdi>
                <span className="club-celebrate">
                  {received === 'applause' ? t.claps : t.congrats}{' '}
                  <i aria-hidden="true">{symbols[received]}</i>
                </span>
              </>
            ) : (
              t.reactions
            )}
          </div>
          {!opponent.departed && (
            <div className="club-cheer-choices">
              {choices.map((reaction) => (
                <button
                  key={reaction}
                  aria-pressed={reaction === sent}
                  disabled={!net.active || net.pending || !!sent || !opponent.connected}
                  onClick={() => net.request({ type: 'react', match: g.round!.id, reaction })}
                >
                  <i aria-hidden="true">{symbols[reaction]}</i> {t[reaction]}
                  {reaction === sent && <Icon name="tick" size={16} />}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {!opponent.departed && <ReactionSwitch g={g} />}
    </section>
  )
}

/** Each browser starts this countdown when its last ball has stopped. A
 * faster device can never skip a slower device's final shot or scorecard. */
function NextTee({ g }: { g: Game }) {
  const net = g.online!,
    t = g.lang
  const table = net.table!,
    series = table.series!
  const match = g.round!.id
  const hole = originals.find((h) => h.id === series.next)!
  const [seconds, setSeconds] = useState(6)
  const ready = !!series.replies[table.you].next
  const pending = net.pending || !net.active
  const waiting = table.players.findIndex((player, i) => !player.left && !series.replies[i].next)
  useEffect(() => {
    if (ready || !net.active) return
    if (seconds === 0) {
      if (!pending && net.table?.match?.id === match) net.request({ type: 'next', match })
      return
    }
    const timer = window.setTimeout(() => setSeconds(seconds - 1), 1000)
    return () => clearTimeout(timer)
  }, [net, net.active, match, seconds, ready, pending])
  return (
    <div className="club-next-tee">
      <div className="next-photo">
        <img src={new URL(`./gallery/${hole.id}.webp`, import.meta.url).href} alt="" />
        <div>
          <small>
            {teeText(t, series, series.index + 1)} · {placeName(hole.place, t.studioLocations)} ·{' '}
            {t.par} {hole.par}
          </small>
          <strong>{hole.name}</strong>
        </div>
      </div>
      {ready && waiting >= 0 ? (
        <p className="club-waiting" role="status">
          {t.online.waitingFor} <bdi>{table.players[waiting].name}</bdi>
        </p>
      ) : (
        <button
          className="primary"
          aria-label={t.next}
          disabled={ready || pending}
          onClick={() => net.request({ type: 'next', match })}
        >
          {t.online.nextIn}
          <b>{seconds} s</b>
          <Icon name="arrow" size={18} />
        </button>
      )}
    </div>
  )
}

function Rematch({ g }: { g: Game }) {
  const net = g.online!,
    t = g.lang.online
  const table = net.table!,
    series = table.series!
  const other = table.players[1 - table.you]
  const mine = series.replies[table.you].length
  const offer = series.replies[1 - table.you].length
  const [choice, setChoice] = useState<MatchLength>()
  const guest = table.kind === 'private' && table.you !== 0
  const waiting = !!mine && !offer
  const selecting = !mine && !guest
  const length = (selecting && choice) || offer || table.length || 1
  const label = holesText(g.lang, length)
  if (other.departed) return <p role="status">{t.declined}</p>
  if (!net.active || !other.connected) return <p role="status">{t.reconnecting}</p>
  return (
    <section className="club-rematch">
      <h2>{t.another}</h2>
      <div role="status">
        {waiting ? (
          <p className="club-waiting">
            {t.waitingFor} <bdi>{other.name}</bdi> · {holesText(g.lang, mine)}
          </p>
        ) : offer ? (
          <p>
            <bdi>{other.name}</bdi> {t.proposed} <b>{holesText(g.lang, offer)}</b>
          </p>
        ) : guest ? (
          <p className="club-waiting">{t.hostChoice}</p>
        ) : null}
      </div>
      {selecting && <LengthOptions g={g} value={length} choose={setChoice} />}
      {(selecting || offer) && (
        <button
          key={length}
          className="primary"
          disabled={net.pending}
          onClick={() => net.request({ type: 'rematch', match: g.round!.id, length })}
        >
          {offer && length !== offer ? t.propose : t.playAgain} {label}
          <Icon name="arrow" size={18} />
        </button>
      )}
    </section>
  )
}

export function SeriesResult({ g, children }: { g: Game; children: ReactNode }) {
  const net = g.online!,
    t = g.lang.online
  const table = net.table!,
    series = table.series!
  const duel = table.players.length === 2
  const playoff = series.index >= series.holes.length
  const tied = !!series.next && series.index + 1 >= series.holes.length
  const card = series.holes.length > 1
  const rows = standings(table, series)
  const leader = duel
    ? series.winner
    : rows[0].score === rows[1].score && !rows[1].player.left
      ? undefined
      : rows[0].i
  const otherLeft = duel && table.players[1 - table.you].departed
  const reel = !series.next && g.matchReel
  const score = g.round!
  const heading = card || playoff ? teeText(g.lang, series) : t.results
  return (
    <main className="shade">
      <section className="panel club-result club-series club-finish">
        <div className="club-result-board">
          <header className="club-summary">
            <div className="club-label">
              <Icon name={series.next ? 'flag' : 'trophy'} size={17} />
              {heading} · {g.course!.hole.name}
            </div>
            {tied ? (
              <h1>{t.tied}</h1>
            ) : (
              !series.next && (
                <h1>
                  {leader === undefined ? (
                    t.shared
                  ) : (
                    <>
                      <bdi>{table.players[leader].name}</bdi> {t.wins}
                    </>
                  )}
                </h1>
              )
            )}
          </header>
          {duel && (!card || playoff) && (
            <ol>
              {table.players.map((player, i) => (
                <li key={i} data-winner={i === leader || undefined}>
                  <Avatar id={player.avatar} size={38} />
                  <b>{player.name}</b>
                  {i === table.you && <em>{t.you}</em>}
                  <span>{strokeCount(g.lang, score.seats[i].strokes)}</span>
                </li>
              ))}
            </ol>
          )}
          {card && <OnlineCard g={g} />}
        </div>
        <div className="club-result-controls">
          {duel && <Cheers g={g} />}
          {series.next ? <NextTee g={g} /> : duel && <Rematch g={g} />}
          {children}
          <footer className="club-result-actions">
            {reel && (
              <button
                className="secondary"
                disabled={net.pending || !!series.replies[table.you].length}
                onClick={() => void g.watchMatch(reel)}
              >
                <Icon name="play" size={17} />
                {reel.complete ? t.replay : g.lang.reels.recorded}
              </button>
            )}
            {series.next ? (
              <LeaveMatch className="club-exit" g={g} />
            ) : (
              <button
                className={!duel || otherLeft ? 'primary' : 'club-exit'}
                onClick={() => net.leave()}
              >
                {duel && !otherLeft ? t.noThanks : t.lobby}
              </button>
            )}
          </footer>
        </div>
      </section>
    </main>
  )
}
