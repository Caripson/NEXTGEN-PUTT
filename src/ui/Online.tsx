import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { renderSVG } from 'uqr'
import type { Game } from '../game'
import { originals, placeName } from '../course/catalog'
import {
  alphabet,
  cleanCode,
  codeLength,
  golfer,
  seatsPerRoom,
  validCode,
  type Table,
} from '../online/protocol'
import { invite } from '../online/client'
import { strokeCount } from '../lang/counts'
import { Icon } from './Icon'
import { Avatar } from './Avatar'
import { BallPicker, BallPreview } from './BallPicker'
import { colors } from '../rules/styles'
import { LanguageButton } from './LanguageButton'
import { OnlineCard, holesText, teeText } from './OnlineCard'
import { LengthOptions, ReactionSwitch, SeriesResult } from './OnlineSeries'
import { LeaveMatch, PlayerAvatar } from './OnlineTurn'
import './online.css'
import './series.css'

function roomIssue(g: Game) {
  const notice = g.online!.notice
  if (notice === 'missing' || notice === 'started' || notice === 'full') return notice
}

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
  if (n.notice && (n.table || (n.notice !== 'profile' && !roomIssue(g))))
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
  const [choosing, choose] = useState(false)
  const [choosingBall, chooseBall] = useState(false)
  const player = golfer(p)
  const edit = useRef<HTMLButtonElement>(null)
  const invalid = n.notice === 'profile'
  return (
    <section className="club-identity" data-choosing={choosing || undefined}>
      <div className="club-label">
        <Icon name="players" size={18} />
        {t.profile}
      </div>
      <div className="club-name">
        <span className="club-portrait">
          <Avatar id={p.avatar} size={66} />
        </span>
        <button
          ref={edit}
          className="club-edit-avatar"
          aria-expanded={choosing}
          aria-controls="club-avatars"
          aria-label={t.avatar}
          disabled={n.pending}
          title={t.avatar}
          onClick={() => choose(!choosing)}
        >
          <Avatar id={p.avatar} size={54} />
          <Icon name={choosing ? 'close' : 'pencil'} size={18} />
        </button>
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
            aria-invalid={invalid}
            aria-describedby={invalid ? 'club-name-issue club-privacy' : 'club-privacy'}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing && validCode(n.code))
                n.request({ type: 'join', profile: p, code: n.code })
            }}
          />
        </label>
        <button
          className="club-edit-ball"
          aria-label={g.lang.pickBall}
          aria-description={g.lang.colorNames[colors.indexOf(player.color)]}
          title={g.lang.pickBall}
          aria-haspopup="dialog"
          disabled={n.pending}
          onClick={(event) => {
            // WebKit can leave the name input focused when tapping a button.
            // Give the dialog a return target that won't reopen the keyboard.
            event.currentTarget.focus({ preventScroll: true })
            choose(false)
            chooseBall(true)
          }}
        >
          <BallPreview style={player} reduced thumbnail />
          <Icon name="pencil" size={18} />
        </button>
      </div>
      {choosingBall && (
        <BallPicker
          g={g}
          player={player}
          onChange={({ color }) => {
            if (color) g.option('onlineColor', color)
          }}
          onClose={() => chooseBall(false)}
        />
      )}
      {invalid && (
        <p className="club-input-error" role="alert" id="club-name-issue">
          {t.notices.profile}
        </p>
      )}
      <div className="club-label avatar-label">{t.avatar}</div>
      <div className="club-avatars" id="club-avatars" role="group" aria-label={t.avatar}>
        {t.animals.map((name, i) => (
          <button
            key={i}
            title={name}
            aria-label={name}
            aria-pressed={p.avatar === i}
            disabled={n.pending}
            onClick={() => {
              g.option('onlineAvatar', i)
              if (choosing) {
                edit.current?.focus({ preventScroll: true })
                choose(false)
              }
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
      <p className="club-privacy" id="club-privacy">
        <Icon name="lock" size={15} />
        {t.privacy}
      </p>
    </section>
  )
}

function Choices({ g }: { g: Game }) {
  const n = g.online!,
    t = g.lang.online
  const [invitation, invited] = useState(() => !!n.code)
  const disabled = !n.active || n.pending
  const issue = roomIssue(g)
  const badCode = n.code.length > codeLength || [...n.code].some((c) => !alphabet.includes(c))
  const codeMessage = badCode ? t.codeFormat : issue && t.notices[issue]
  const codeWarning = useRef<HTMLParagraphElement>(null)
  useLayoutEffect(() => {
    if (badCode) codeWarning.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }, [badCode])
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
        aria-invalid={!!codeMessage}
        aria-describedby={codeMessage ? 'club-code-issue' : undefined}
        placeholder={t.codeHint}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => {
          n.code = cleanCode(e.target.value)
          if (issue) n.notice = undefined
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
      {codeMessage && (
        <p ref={codeWarning} className="club-input-error" role="alert" id="club-code-issue">
          {codeMessage}
        </p>
      )}
    </form>
  )
  if (invitation)
    return (
      <section className="club-choices club-invite-first">
        <h2>
          <Icon name="link" />
          {t.invitation}
        </h2>
        {join}
        <button
          className="club-other"
          disabled={n.pending}
          onClick={() => {
            n.code = ''
            n.notice = undefined
            invited(false)
            g.changed()
          }}
        >
          {t.otherOptions}
          <Icon name="chevron" size={16} />
        </button>
      </section>
    )
  return (
    <>
      <section className="club-choices">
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
              <label className="club-course">
                <span aria-hidden="true">
                  {
                    placeName(
                      originals.find((h) => h.id === n.hole)!.place,
                      g.lang.studioLocations,
                    ).split(' · ')[0]
                  }
                </span>
                <Icon name="down" size={16} />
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
              </label>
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
        </div>
      </section>
      {join}
    </>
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
  const [manual, showLink] = useState(false)
  useLayoutEffect(() => {
    if (manual) link.current?.select()
  }, [manual])
  async function copy(code = false) {
    try {
      await navigator.clipboard.writeText(code ? table.code : url)
      showLink(false)
      set(code ? t.copiedCode : t.copied)
    } catch {
      showLink(true)
      if (manual) link.current?.select()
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
      <input
        readOnly
        data-manual={manual || undefined}
        ref={link}
        aria-label={t.url}
        value={url}
        onFocus={(e) => e.target.select()}
      />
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
              {(table.length ?? 1) > 1 && g.lang.hole + ' 1 · '}
              {placeName(h.place, g.lang.studioLocations)} · {g.lang.par} {h.par}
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
              <PlayerAvatar g={g} player={p} size={34} />
              <b>{p.name}</b>
              {i === table.you && <em>{t.you}</em>}
              {i === 0 && <span>{t.host}</span>}
              {!p.connected && <span>{t.away}</span>}
            </li>
          ))}
        </ol>
        {table.players.length > 1 && <p>{table.players.length > 2 ? t.groupRules : t.duelRules}</p>}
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
  const title = table ? t.room : t.title
  const club = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const root = club.current
    if (!root) return
    root.scrollTop = 0
  }, [table?.code, compact])
  useLayoutEffect(() => {
    const root = club.current
    if (!root || (!n.notice && n.status !== 'offline')) return
    const field = n.notice === 'profile' ? '.club-name input' : roomIssue(g) ? '#club-code' : null
    const input = field && root.querySelector<HTMLInputElement>(field)
    if (input) input.focus({ preventScroll: true })
    root
      .querySelector<HTMLElement>('[role=alert]')
      ?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }, [g, n.notice, n.status, n.invalidProfileAttempts])
  return (
    <main className="club" ref={club}>
      <div className={'club-card' + (compact ? ' compact-club' : '')}>
        <header>
          {inGame ? (
            <LeaveMatch g={g} className="club-back" />
          ) : (
            <button
              className="club-back"
              onClick={() => (table ? n.leave() : void g.home())}
              aria-label={table ? t.leave : g.lang.home}
            >
              <Icon name="back" size={19} />
              <span>{table ? t.leave : g.lang.home}</span>
            </button>
          )}
          {!compact && <h1>{title}</h1>}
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
            {table ? (
              <Room g={g} table={table} />
            ) : (
              <div className="club-grid club-setup">
                <PlayerSetup g={g} />
                <Choices g={g} />
                <div className="club-preferences">
                  <ReactionSwitch g={g} />
                </div>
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
              : table.players.length > 2
                ? t.shared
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
              <PlayerAvatar g={g} player={player ?? net.profile} size={40} />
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
