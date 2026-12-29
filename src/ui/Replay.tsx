import { useState } from 'react'
import type { Game } from '../game'
import type { Clip } from '../replay/timeline'
import { lossKey } from '../replay/immersion'
import { highlight } from '../replay/timeline'
import { HZ } from '../simulation/world'
import { Choices } from './Settings'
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
    length.toFixed(1) + ' m',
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
          setFull(!g.archive.favorite(clip))
          g.changed()
        }}
      >
        <Icon name="star" />
      </button>
      {full && <small role="alert">{g.lang.fullArchive}</small>}
    </>
  )
}
export function ReplayLibrary({ g }: { g: Game }) {
  const t = g.lang
  const [tab, setTab] = useState<'last' | 'saved'>('last')
  const latest = g.archive.recent
  const best = latest.length ? g.archive.best(latest[0].roundId) : undefined
  const clips =
    tab === 'saved' ? g.archive.favorites : best ? [best, ...latest.filter((c) => c !== best)] : latest
  return (
    <main className="shade">
      <section className="panel replay-library">
        <header className="panel-heading">
          <h1>{t.replays}</h1>
          <button className="round secondary" aria-label={t.close} onClick={() => void g.home()}>
            <Icon name="close" />
          </button>
        </header>
        <Choices
          name={t.replays}
          values={[
            ['last', t.highlights],
            ['saved', t.favorites],
          ]}
          value={tab}
          change={setTab}
        />
        <div className="clip-list">
          {!clips.length && <p>{tab === 'last' ? t.noClips : t.noStars}</p>}
          {clips.map((clip) => (
            <article key={clip.id} className={'clip ' + (clip === best ? 'best' : '')}>
              <div className="clip-player">
                <MiniBall player={clip.player} />
                <div>
                  {clip === best && <small className="mint">{t.shotOfRound}</small>}
                  <b>
                    {clip.player.name} · {clip.hole.name}
                  </b>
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
                  <Icon name="play" size={18} />
                </button>
                <button className="primary" onClick={() => void g.beat(clip)}>
                  {t.beat}
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  )
}
export function Watch({ g }: { g: Game }) {
  const p = g.playback!,
    clip = p.clip,
    t = g.lang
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
          {t.replays} · {clip.hole.name}
        </small>
        <b>{clip.player.name}</b>
        <span>{description(g, clip)}</span>
      </div>
      <button className="glass watch-skip" onClick={() => void g.closeWatch()}>
        <Icon name="skip" size={19} />
        {p.instant ? t.skip : t.close}
      </button>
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
          <button
            className="secondary round"
            aria-label={p.done ? t.again : p.paused ? t.play : t.pause}
            onClick={() => change(() => p.toggle())}
          >
            <Icon name={p.done ? 'refresh' : p.paused ? 'play' : 'pause'} size={18} />
          </button>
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
          <Star g={g} clip={clip} />
          {!p.instant && (
            <button className="primary" onClick={() => void g.beat(clip)}>
              {t.beat}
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
