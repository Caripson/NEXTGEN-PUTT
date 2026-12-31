import { useLayoutEffect, useRef, useState } from 'react'
import type { Game } from '../game'
import { decimal } from '../lang/counts'
import type { Clip } from '../replay/timeline'
import { lossKey } from '../replay/immersion'
import { highlight } from '../replay/timeline'
import { HZ } from '../simulation/world'
import { originals } from '../course/catalog'
import { reels, type Reel, type Shelf } from '../replay/reels'
import { Icon } from './Icon'
import { MiniBall } from './BallPicker'
import './replay.css'

function description(g: Game, clip: Clip) {
  const t = g.lang,
    { ace, sunk, length, banks, jump, rim } = highlight(clip)
  return [
    ace
      ? t.ace
      : sunk
        ? t.sunk
        : clip.outcome === 'water'
          ? t[lossKey(clip)]
          : clip.outcome === 'fault'
            ? t.fault
            : '',
    decimal(g.prefs.language, length) + '\u00a0m',
    banks ? t.bankCount + ' ×' + banks : '',
    jump ? t.landing : '',
    rim ? t.lip : '',
  ]
    .filter(Boolean)
    .join(' · ')
}
function comment(g: Game, clip: Clip) {
  const { ace, banks, jump, rim, sunk } = highlight(clip)
  const captions = g.lang.commentsText
  return ace && banks >= 3
    ? captions[0]
    : banks > 4
      ? captions[1]
      : clip.outcome === 'water' && lossKey(clip) === 'water'
        ? captions[2]
        : rim && !sunk
          ? captions[3]
          : jump && sunk
            ? captions[4]
            : ''
}
function Star({ g, clip }: { g: Game; clip: Clip }) {
  const [full, setFull] = useState(false)
  return (
    <>
      <button
        className="round secondary star"
        aria-label={g.lang.favorite}
        aria-pressed={clip.favorite}
        onClick={() => {
          const fullClip = g.recordingFor(clip)
          if (!fullClip) return
          setFull(!g.archive.favorite(fullClip))
          g.changed()
        }}
      >
        <Icon name="star" />
      </button>
      {full && <small role="alert">{g.lang.fullArchive}</small>}
    </>
  )
}
function duration(time: number) {
  const total = Math.ceil(time)
  return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0')
}
function reelInfo(g: Game, reel: Reel) {
  const t = g.lang
  const { mode, hole } = reel.clips[0]
  const holes = reel.chapters.filter(({ clips }) => clips[0].mode !== 'playoff').length
  const title = holes > 1 ? holes + ' ' + t.reels.holes : hole.name
  const label =
    mode === 'online'
      ? t.reels.online
      : mode === 'tour'
        ? t.tour
        : mode === 'quick'
          ? t.quick
          : mode === 'local'
            ? t.match
            : undefined
  const date = new Date(reel.recorded).toLocaleString(g.prefs.language === 'sv' ? 'sv-SE' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    ...(new Date(reel.recorded).getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}),
  })
  const count = reel.clips.length
  const shots = count + ' ' + (count === 1 ? t.reels.single : t.reels.shots)
  return {
    title,
    caption: [label, date].filter(Boolean).join(' · '),
    meta: shots + ' · ' + duration(reel.seconds),
    people: reel.players.join(' · '),
  }
}
function Cover({ clip }: { clip: Clip }) {
  const id = clip.hole.id
  if (!originals.some((o) => o.id === id))
    return (
      <div className="reel-cover">
        <Icon name="flag" size={26} />
      </div>
    )
  return (
    <img
      alt=""
      className="reel-cover"
      loading="lazy"
      decoding="async"
      src={new URL(`./gallery/${id}.webp`, import.meta.url).href}
    />
  )
}

function MatchCard({ g, reel, open }: { g: Game; reel: Reel; open: () => void }) {
  const { caption, title, meta, people } = reelInfo(g, reel)
  return (
    <button className="reel-card" onClick={open}>
      <Cover clip={reel.clips[0]} />
      <span>
        <small>{caption}</small>
        <b>{title}</b>
        <span>{people}</span>
        <small>
          {meta}
          {!reel.complete && ' · ' + g.lang.reels.partial}
        </small>
      </span>
      <Icon name="chevron" size={19} />
    </button>
  )
}
function Shot({ g, clip, best }: { g: Game; clip: Clip; best: boolean }) {
  const t = g.lang
  return (
    <article className={'clip' + (best ? ' best' : '')}>
      <div className="clip-player">
        <MiniBall player={clip.player} />
        <div>
          {best && <small className="mint">{t.shotOfRound}</small>}
          <b>{clip.player.name}</b>
          <small>
            {t.stroke} {clip.stroke} · {description(g, clip)}
          </small>
        </div>
      </div>
      <div className="clip-buttons">
        <Star g={g} clip={clip} />
        <button
          className="secondary round"
          aria-label={t.watch}
          title={t.watch}
          onClick={() => void g.watch(clip)}
        >
          <Icon name="play" size={17} />
        </button>
        <button
          className="secondary beat-shot"
          aria-label={t.beat}
          title={t.beat}
          onClick={() => void g.beat(clip)}
        >
          <Icon name="target" size={18} />
          <span>{t.beat}</span>
        </button>
      </div>
    </article>
  )
}
function MatchDetail({ g, reel, saved = false }: { g: Game; reel: Reel; saved?: boolean }) {
  const t = g.lang
  const best = g.archive.best(reel.id)
  const { caption, title, meta, people } = reelInfo(g, reel)
  return (
    <>
      {saved ? (
        <h2 className="star-caption">{caption}</h2>
      ) : (
        <div className="reel-feature">
          <Cover clip={reel.clips[0]} />
          <div className="reel-caption">
            <small>{caption}</small>
            <h2>{title}</h2>
            <span>{people}</span>
            <small>
              <Icon name="clock" size={14} />
              {meta}
              {!reel.complete && ' · ' + t.reels.partial}
            </small>
          </div>
          <button className="primary" onClick={() => void g.watchMatch(reel)}>
            <Icon name="play" size={17} />
            {reel.complete ? t.reels.complete : t.reels.recorded}
          </button>
        </div>
      )}
      {reel.chapters.map(({ clips, start }) => {
        const first = clips[0]
        const title =
          (first.mode === 'playoff'
            ? t.reels.playoff
            : t.hole + ' ' + ((first.holeIndex ?? first.flag - 1) + 1)) +
          ' · ' +
          first.hole.name
        const grouped = !saved && reel.chapters.length > 1
        // A long tour can contain over a thousand shots. Mount controls
        // only for open holes and retain the selection during playback.
        const expanded = g.replayShelf.expanded
        const open = !grouped || (expanded.get(first.id) ?? (start === 0 || reel.chapters.length <= 3))
        return (
          <section className="reel-chapter" key={first.id}>
            {grouped ? (
              <div className="reel-heading">
                <h3>
                  <button
                    aria-expanded={open}
                    onClick={() => {
                      expanded.set(first.id, !open)
                      g.changed()
                    }}
                  >
                    <Icon name={open ? 'down' : 'chevron'} size={18} />
                    <span>{title}</span>
                    <small>
                      {clips.length} {clips.length === 1 ? t.reels.single : t.reels.shots}
                    </small>
                  </button>
                </h3>
                <button
                  className="round secondary"
                  aria-label={t.reels.fromHole + ' · ' + title}
                  title={t.reels.fromHole}
                  onClick={() => void g.watchMatch(reel, start)}
                >
                  <Icon name="play" size={15} />
                </button>
              </div>
            ) : (
              saved && (
                <h3>
                  <Icon name="flag" size={16} />
                  {title}
                </h3>
              )
            )}
            {open && clips.map((clip) => <Shot key={clip.id} g={g} clip={clip} best={clip === best} />)}
          </section>
        )
      })}
    </>
  )
}
export function ReplayLibrary({ g }: { g: Game }) {
  const t = g.lang
  const shelf = g.replayShelf
  const { tab, selected } = shelf
  const matches = tab === 'saved' ? reels(g.archive.favorites) : g.archive.matches
  const reel = tab === 'last' ? matches[0] : matches.find((item) => item.id === selected)
  const list = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = shelf.scroll
  }, [shelf, tab, selected])
  function show(next: Shelf['tab'], id?: string) {
    if (tab === next && !id && !selected && list.current) list.current.scrollTop = 0
    const back = next === 'matches' && !id && !!selected
    if (id) shelf.listScroll = shelf.scroll
    shelf.scroll = back ? shelf.listScroll : 0
    shelf.tab = next
    shelf.selected = id
    g.changed()
  }
  return (
    <main className="shade archive-shade">
      <section className="panel replay-library">
        <header className="panel-heading">
          {selected && (
            <button className="round secondary" aria-label={t.back} onClick={() => show('matches')}>
              <Icon name="back" />
            </button>
          )}
          <h1>{t.replays}</h1>
          <button className="round secondary" aria-label={t.close} onClick={() => void g.home()}>
            <Icon name="close" />
          </button>
        </header>
        <div className="choices" role="group" aria-label={t.replays}>
          <button aria-pressed={tab === 'last'} aria-label={t.highlights} onClick={() => show('last')}>
            <Icon name="clock" size={16} />
            {t.reels.latest}
          </button>
          <button aria-pressed={tab === 'matches'} onClick={() => show('matches')}>
            <Icon name="list" size={17} />
            {t.reels.matches}
          </button>
          <button aria-pressed={tab === 'saved'} onClick={() => show('saved')}>
            <Icon name="star" size={16} />
            {t.favorites}
          </button>
        </div>
        <div
          key={tab + selected}
          className="clip-list"
          ref={list}
          onScroll={(e) => {
            shelf.scroll = e.currentTarget.scrollTop
          }}
        >
          {matches.length === 0 ? (
            <div className="archive-empty">
              <Icon name={tab === 'saved' ? 'star' : 'replay'} size={34} />
              <p>{tab === 'saved' ? t.noStars : tab === 'last' ? t.noClips : t.reels.empty}</p>
            </div>
          ) : tab === 'saved' ? (
            matches.map((item) => <MatchDetail key={item.id} g={g} reel={item} saved />)
          ) : reel ? (
            <MatchDetail g={g} reel={reel} />
          ) : (
            matches.map((item) => (
              <MatchCard g={g} key={item.id} reel={item} open={() => show('matches', item.id)} />
            ))
          )}
        </div>
      </section>
    </main>
  )
}
export function Watch({ g }: { g: Game }) {
  const p = g.playback!,
    clip = p.clip,
    t = g.lang
  const sequence = p.sequence
  const finished = p.done && p.next === undefined
  const caption = g.prefs.comments && comment(g, clip)
  const change = (fn: () => void) => {
    fn()
    g.changed()
  }
  return (
    <main className="cinema">
      <div className="watch-title glass">
        <small>
          <Icon name="replay" size={15} />
          {sequence
            ? t.reels.shot + ' ' + (sequence.index + 1) + ' / ' + sequence.reel.clips.length
            : t.replays}{' '}
          · {clip.hole.name}
        </small>
        <b>{clip.player.name}</b>
        <span>{description(g, clip)}</span>
      </div>
      <div className="watch-actions">
        <Star g={g} clip={clip} key={clip.id} />
        <button
          className="glass watch-skip"
          aria-label={p.instant ? t.skip : t.close}
          onClick={() => void g.closeWatch()}
        >
          <Icon name={p.instant ? 'skip' : 'close'} size={19} />
          <span>{p.instant ? t.skip : t.close}</span>
        </button>
      </div>
      {caption && <div className="comment glass">{caption}</div>}
      <div className="watch-controls glass">
        <div className="seek">
          <input
            aria-label={t.scrub}
            type="range"
            min={0}
            max={clip.length}
            step={1}
            value={Math.round(p.cursor)}
            onChange={(e) => change(() => p.seek(Number(e.target.value)))}
          />
          <small>
            {(p.cursor / HZ).toFixed(1)} / {(clip.length / HZ).toFixed(1)} s
          </small>
        </div>
        <div className="clip-buttons">
          {sequence && (
            <button
              className="secondary round"
              aria-label={t.reels.previous}
              title={t.reels.previous}
              disabled={sequence.index === 0}
              onClick={() => void g.skipTo(sequence.index - 1)}
            >
              <Icon name="left" size={19} />
            </button>
          )}
          <button
            className="secondary round"
            aria-label={finished ? t.again : p.paused ? t.play : t.pause}
            onClick={() => {
              if (finished && sequence) void g.skipTo(0, true)
              else if (p.done && p.next !== undefined)
                change(() => {
                  p.paused = !p.paused
                })
              else change(() => p.toggle())
            }}
          >
            <Icon name={finished ? 'refresh' : p.paused ? 'play' : 'pause'} size={18} />
          </button>
          {sequence && (
            <button
              className="secondary round"
              aria-label={t.reels.next}
              title={t.reels.next}
              disabled={p.next === undefined}
              onClick={() => void g.skipTo(sequence.index + 1)}
            >
              <Icon name="chevron" size={19} />
            </button>
          )}
          <button
            className="secondary"
            aria-label={t.slow}
            aria-pressed={p.slow}
            onClick={() =>
              change(() => {
                p.slow = !p.slow
              })
            }
          >
            {p.slow ? '⅓×' : '1×'}
          </button>
          <button
            className="secondary"
            aria-label={t.camera}
            title={p.camera === 'cup' ? t.followCam : t.cupCam}
            onClick={() =>
              change(() => {
                p.camera = p.camera === 'cup' ? 'shot' : 'cup'
                g.world?.rig.reset()
              })
            }
          >
            <Icon name="camera" size={18} />
            <span>{p.camera === 'cup' ? t.cupCam : t.followCam}</span>
          </button>
          {!p.instant && !g.online && (
            <button
              className="primary"
              aria-label={t.beat}
              title={t.beat}
              onClick={() => void g.beat(clip)}
            >
              <Icon name="target" size={18} />
              <span>{t.beat}</span>
            </button>
          )}
        </div>
      </div>
    </main>
  )
}
export function Practice({ g }: { g: Game }) {
  const t = g.lang
  return (
    <div className="practice glass">
      <small>
        {t.beat} · {t.attempt} {g.attempts.length + 1}
      </small>
      <span>
        {t.sameShot} {t.practiceHint}
      </span>
    </div>
  )
}
export function ChallengeResult({ g }: { g: Game }) {
  const t = g.lang,
    clip = g.challenge!,
    last = g.attempts.at(-1)!
  const sunk = last.outcome === 'sunk',
    missed = ['water', 'fault'].includes(last.outcome)
  const better =
    !missed &&
    ((sunk && clip.outcome !== 'sunk') ||
      (clip.outcome !== 'sunk' && (clip.outcome !== 'stopped' || last.remaining < clip.remaining)))
  const result = (v: Clip | (typeof g.attempts)[number]) =>
    v.outcome === 'water'
      ? t[lossKey(v)]
      : v.outcome === 'sunk'
        ? t.sunk
        : v.outcome === 'fault'
          ? t.fault
          : v.remaining.toFixed(2) + ' m ' + t.remainingToCup
  return (
    <main className="practice-summary glass">
      <small className="mint">
        {t.beat} · {t.attempt} {g.attempts.length}
      </small>
      <h2>{better ? t.closer : sunk ? t.matched : result(last)}</h2>
      <p>
        {t.originalShot} · {result(clip)}
      </p>
      <div className="attempts">
        {g.attempts.slice(-5).map((a) => (
          <div key={a.name}>
            <b>{a.name}</b>
            <span>{result(a)}</span>
          </div>
        ))}
      </div>
      <button className="primary" onClick={() => g.retryChallenge()}>
        {t.startNext}
        <Icon name="arrow" size={16} />
      </button>
      <button className="secondary" onClick={() => g.exitChallenge()}>
        {t.endChallenge}
      </button>
    </main>
  )
}
