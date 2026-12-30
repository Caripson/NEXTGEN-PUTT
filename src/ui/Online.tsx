import { useMemo, useRef, useState } from 'react'
import { renderSVG } from 'uqr'
import type { Game } from '../game'
import { originals, placeName } from '../course/catalog'
import { cleanCode, seatsPerRoom, validCode, type Table } from '../online/protocol'
import { invite } from '../online/client'
import { strokeCount } from '../lang/counts'
import { Icon } from './Icon'
import { Avatar } from './Avatar'
import { LanguageButton } from './LanguageButton'
import { OnlineCard, holesText, teeText } from './OnlineCard'
import { LengthOptions, ReactionSwitch, SeriesResult } from './OnlineSeries'
import './online.css'
import './series.css'

function Status({ g }: { g: Game }) {
  const n = g.online!,
    t = g.lang.online
  if (n.status === 'offline')
    return (
      <div className="club-status offline" role="alert">
        {t.offline}
        <button className="secondary" onClick={() => void n.connect()}>
          <Icon name="refresh" size={17} />
          {g.lang.retry}
        </button>
      </div>
    )
  if (n.notice)
    return (
      <p className="club-warning" role="alert">
        {t.notices[n.notice]}
      </p>
    )
  return null
}

function Presence({ g }: { g: Game }) {
  const n = g.online!,
    t = g.lang.online
  return (
    <div className={'club-presence ' + n.status} role="status">
      <i />
      {n.active ? (
        <>
          <b>
            {n.online} {t.online}
          </b>
          <span>
            {n.waiting} {t.waiting}
          </span>
        </>
      ) : n.status === 'reconnecting' ? (
        t.reconnecting
      ) : n.status === 'offline' ? (
        t.offline
      ) : (
        t.connecting
      )}
    </div>
  )
}

function PlayerSetup({ g }: { g: Game }) {
  const n = g.online!,
    t = g.lang.online
  const p = n.profile
  return (
    <section className="club-identity">
      <div className="club-label">
        <Icon name="players" size={18} />
        {t.profile}
      </div>
      <div className="club-name">
        <Avatar id={p.avatar} size={66} />
        <label>
          {t.name}
          <input
            value={p.name}
            autoCapitalize="words"
            maxLength={18}
            autoComplete="off"
            placeholder={t.placeholder}
            onChange={(e) => {
              p.name = e.target.value
              if (n.notice === 'profile') n.notice = undefined
              g.changed()
            }}
            aria-invalid={n.notice === 'profile'}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing && validCode(n.code))
                n.request({ type: 'join', profile: p, code: n.code })
            }}
          />
        </label>
      </div>
      <div className="club-label avatar-label">{t.avatar}</div>
      <div className="club-avatars" role="group" aria-label={t.avatar}>
        {t.animals.map((name, i) => (
          <button
            key={i}
            title={name}
            aria-label={name}
            aria-pressed={p.avatar === i}
            onClick={() => {
              p.avatar = i
              g.changed()
            }}
          >
            <Avatar id={i} size={52} />
            {p.avatar === i && (
              <span>
                <Icon name="tick" size={12} />
              </span>
            )}
          </button>
        ))}
      </div>
      <p className="club-privacy">
        <Icon name="lock" size={15} />
        {t.privacy}
      </p>
      <ReactionSwitch g={g} />
    </section>
  )
}

function Choices({ g }: { g: Game }) {
  const n = g.online!,
    t = g.lang.online
  const [invitation] = useState(() => validCode(n.code))
  const disabled = !n.active || n.pending
  const join = (
    <form
      className="club-join"
      onSubmit={(e) => {
        e.preventDefault()
        if (validCode(n.code)) n.request({ type: 'join', profile: n.profile, code: n.code })
      }}
    >
      <label htmlFor="club-code">{t.code}</label>
      <input
        id="club-code"
        value={n.code}
        autoCapitalize="characters"
        maxLength={9}
        placeholder={t.codeHint}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => {
          n.code = cleanCode(e.target.value)
          n.notice = undefined
          g.changed()
        }}
      />
      <button
        className={validCode(n.code) ? 'primary' : 'secondary'}
        disabled={disabled || !validCode(n.code)}
      >
        {t.join}
        <Icon name="arrow" size={17} />
      </button>
    </form>
  )
  return (
    <section className="club-choices">
      {invitation && (
        <div className="club-invite-first">
          <h2>
            <Icon name="link" />
            {t.invitation}
          </h2>
          {join}
        </div>
      )}
      <div className="club-random">
        <h2>
          <Icon name="shuffle" />
          {t.match}
        </h2>
        <p>{t.how}</p>
        <button
          className={validCode(n.code) ? 'secondary' : 'primary'}
          disabled={disabled}
          onClick={() => n.request({ type: 'queue', profile: n.profile })}
        >
          {t.find}
          <Icon name="arrow" size={19} />
        </button>
      </div>
      <div className="club-friends">
        <h2>
          <Icon name="players" />
          {t.friends} <small>2–{seatsPerRoom}</small>
        </h2>
        <LengthOptions
          g={g}
          value={n.length}
          choose={(length) => {
            n.length = length
            g.changed()
          }}
        />
        <div className="club-create">
          {n.length === 1 ? (
            <select
              aria-label={t.hole}
              value={n.hole}
              onChange={(e) => {
                n.hole = originals[e.target.selectedIndex].id
                g.changed()
              }}
            >
              {originals.map((h) => (
                <option key={h.id} value={h.id}>
                  {placeName(h.place, g.lang.studioLocations)} · {h.name}
                </option>
              ))}
            </select>
          ) : (
            <strong className="club-itinerary">
              {g.lang.tour}
              {n.length === 18 && ' + ' + g.lang.expedition.name}
            </strong>
          )}
          <button
            className="secondary"
            disabled={disabled}
            onClick={() =>
              n.request({ type: 'create', profile: n.profile, hole: n.hole, length: n.length })
            }
          >
            <Icon name="plus" size={16} />
            {t.create}
          </button>
        </div>
        {!invitation && join}
      </div>
    </section>
  )
}
function Queue({ g }: { g: Game }) {
  const n = g.online!,
    t = g.lang.online
  return (
    <section className="club-center">
      <div className="club-radar">
        <Avatar id={n.profile.avatar} size={82} />
      </div>
      <h1>{t.looking}</h1>
      <Presence g={g} />
      <p>{t.queueHint}</p>
      <button className="primary" disabled={!n.active || n.pending} onClick={() => g.practiceOnline()}>
        <Icon name="flag" size={19} />
        {t.practice}
      </button>
      <button className="club-back" onClick={() => n.leave()}>
        {t.cancel}
      </button>
    </section>
  )
}
function Invite({ g, table }: { g: Game; table: Table }) {
  const t = g.lang.online,
    url = invite(table.code)
  const qr = useMemo(
    () =>
      'data:image/svg+xml;charset=utf-8,' +
      encodeURIComponent(
        renderSVG(url, {
          ecc: 'M',
          border: 4,
          blackColor: '#061e2e',
          whiteColor: '#ffffff',
        }),
      ),
    [url],
  )
  const link = useRef<HTMLInputElement>(null)
  const [message, set] = useState('')
  async function copy(code = false) {
    try {
      await navigator.clipboard.writeText(code ? table.code : url)
      set(code ? t.copiedCode : t.copied)
    } catch {
      link.current?.select()
      set(t.manual)
    }
  }
  async function share() {
    try {
      await navigator.share({ title: 'NEXTGEN PUTT', text: t.shareText, url })
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) await copy()
    }
  }
  return (
    <section className="club-invite">
      <button className="club-room-code" aria-label={t.copyCode} onClick={() => void copy(true)}>
        <b>{table.code}</b>
        <Icon name="copy" size={18} />
      </button>
      <img alt={t.qr} src={qr} width={156} height={156} />
      <p>{t.invite}</p>
      <input readOnly ref={link} aria-label={t.url} value={url} onFocus={(e) => e.target.select()} />
      <div className="club-share">
        <button className="secondary" onClick={() => void copy()}>
          <Icon name="link" size={18} />
          {t.copy}
        </button>
        {typeof navigator.share === 'function' && (
          <button
            className="secondary"
            aria-label={t.share}
            title={t.share}
            onClick={() => void share()}
          >
            <Icon name="share" size={18} />
          </button>
        )}
      </div>
      <div role="status">{message}</div>
    </section>
  )
}

function Room({ g, table }: { g: Game; table: Table }) {
  const n = g.online!,
    t = g.lang.online
  const h = originals.find((o) => o.id === table.hole)!
  return (
    <div className="club-grid room-view">
      <Invite g={g} table={table} />
      <section className="club-roster">
        <div className="club-round">
          <Icon name="flag" />
          <div>
            <h2>
              {holesText(g.lang, table.length ?? 1)} ·{' '}
              {table.length === 1 || !table.length
                ? h.name
                : g.lang.tour + (table.length === 18 ? ' + ' + g.lang.expedition.name : '')}
            </h2>
            <p>
              {placeName(h.place, g.lang.studioLocations)} · Par {h.par}
            </p>
          </div>
        </div>
        <div className="club-label">
          {t.people}{' '}
          <b>
            {table.players.length}/{seatsPerRoom}
          </b>
        </div>
        <ol>
          {table.players.map((p, i) => (
            <li key={i}>
              <Avatar id={p.avatar} size={34} />
              <b>{p.name}</b>
              {i === table.you && <em>{t.you}</em>}
              {i === 0 && <span>{t.host}</span>}
              {!p.connected && <span>{t.away}</span>}
            </li>
          ))}
        </ol>
        <p>{table.players.length > 2 ? t.groupRules : t.duelRules}</p>
        {table.you === 0 ? (
          <>
            {table.players.length < 2 && <p>{t.inviteWait}</p>}
            <button
              className="primary"
              disabled={
                !n.active ||
                n.pending ||
                table.players.length < 2 ||
                table.players.some((p) => !p.connected)
              }
              onClick={() => n.request({ type: 'start' })}
            >
              {t.start}
              <Icon name="arrow" size={18} />
            </button>
          </>
        ) : (
          <p>{t.hostWait}</p>
        )}
      </section>
    </div>
  )
}

function Starting({ g, table }: { g: Game; table: Table }) {
  const t = g.lang.online
  return (
    <section className="club-center" role="alert">
      <div className="club-label">
        <Icon name="flag" size={17} />
        {originals.find((h) => h.id === table.hole)?.name}
      </div>
      <h1>
        {table.series && (table.series.index || table.series.game > 1 || table.series.holes.length > 1)
          ? teeText(g.lang, table.series)
          : table.kind === 'random'
            ? t.found
            : t.starting}
      </h1>
      {table.series?.index === 0 && table.series.holes.length > 1 ? (
        <OnlineCard g={g} />
      ) : (
        <div className="club-duel">
          {table.players.map(
            (p, i) =>
              !p.left && (
                <div key={i}>
                  <Avatar id={p.avatar} size={table.players.length > 3 ? 48 : 78} />
                  <b>{p.name}</b>
                  <small>{!p.connected ? t.away : p.ready ? '✓' : i === table.you ? t.you : '…'}</small>
                </div>
              ),
          )}
        </div>
      )}
      {g.onlineStarting ? (
        <>
          <progress aria-label={g.lang.loading} value={g.progress} max={1} />
          <p>
            {g.progress >= 0.9 ? g.lang.firstFrame : t.preparing} · {Math.round(g.progress * 100)}%
          </p>
        </>
      ) : (
        <p>{t.others}</p>
      )}
      <p>{t.scoreHint}</p>
    </section>
  )
}

export function Lobby({ g }: { g: Game }) {
  const n = g.online!,
    t = g.lang.online,
    table = n.table
  const inGame = !!table?.match
  const compact = inGame || n.queued
  return (
    <main className="club">
      <div className={'club-card' + (compact ? ' compact-club' : '')}>
        <header>
          <button
            className="club-back"
            onClick={() => (table ? n.leave() : void g.home())}
            aria-label={table ? (inGame ? t.leaveGame : t.leave) : g.lang.home}
          >
            <Icon name="back" size={19} />
            {table ? (inGame ? t.leaveGame : t.leave) : g.lang.home}
          </button>
          {!compact && !table && n.status !== 'offline' && <Presence g={g} />}
          <LanguageButton
            home
            code={g.prefs.language}
            change={() => g.option('language', g.prefs.language === 'en' ? 'sv' : 'en')}
          />
        </header>
        <Status g={g} />
        {table?.match ? (
          <Starting g={g} table={table} />
        ) : n.queued ? (
          g.onlineStarting ? (
            <section className="club-center">
              <h1>{t.practising}</h1>
              <progress aria-label={g.lang.loading} max={1} value={g.progress} />
              <p>
                {g.lang.loading} · {Math.round(g.progress * 100)}%
              </p>
              <button className="secondary" onClick={() => n.leave()}>
                {t.cancel}
              </button>
            </section>
          ) : (
            <Queue g={g} />
          )
        ) : (
          <>
            <h1>{table ? t.room : t.title}</h1>
            {table ? (
              <Room g={g} table={table} />
            ) : (
              <div className="club-grid">
                <PlayerSetup g={g} />
                <Choices g={g} />
              </div>
            )}
          </>
        )}
      </div>
    </main>
  )
}

export function OnlineResult({ g }: { g: Game }) {
  const t = g.lang.online,
    r = g.round!,
    net = g.online!,
    table = net.table
  if (table?.series)
    return (
      <SeriesResult key={r.id} g={g}>
        <Status g={g} />
      </SeriesResult>
    )
  const reel = table && g.matchReel
  const rows = r.seats
    .map((seat, i) => ({ i, seat, player: table?.players[i] }))
    .sort(
      (a, b) => Number(!!a.player?.left) - Number(!!b.player?.left) || a.seat.strokes - b.seat.strokes,
    )
  const winners = rows.filter((row) => !row.player?.left && row.seat.strokes === rows[0].seat.strokes)
  return (
    <main className="shade">
      <section className="panel club-result">
        <div className="club-label">
          <Icon name="flag" size={18} />
          {table ? t.results : t.practising} · {g.course!.hole.name}
        </div>
        <h1>
          {table
            ? winners.length === 1
              ? rows[0].player?.name + ' ' + t.wins
              : t.tied
            : rows[0].seat.max
              ? g.lang.limit
              : rows[0].seat.strokes === 1
                ? g.lang.ace
                : g.lang.sunk}
        </h1>
        <ol>
          {rows.map(({ i, seat, player }) => (
            <li key={i}>
              <Avatar id={player?.avatar ?? net.profile.avatar} size={40} />
              <b>{r.players[i].name}</b>
              {i === table?.you && <em>{t.you}</em>}
              <span>{player?.left ? t.gone : strokeCount(g.lang, seat.strokes)}</span>
            </li>
          ))}
        </ol>
        {reel && (
          <button className="secondary" onClick={() => void g.watchMatch(reel)}>
            <Icon name="play" size={18} />
            {reel.complete ? g.lang.reels.complete : g.lang.reels.recorded}
          </button>
        )}
        {!table && (
          <button className="primary" onClick={() => g.practiceOnline()}>
            <Icon name="refresh" />
            {t.again}
          </button>
        )}
        <button className={table ? 'primary' : 'secondary'} onClick={() => net.leave()}>
          {table ? t.lobby : t.cancel}
        </button>
        <Status g={g} />
      </section>
    </main>
  )
}
