import { useLayoutEffect, useRef, useState } from 'react'
import { decimal } from '../lang/counts'
import type { Game } from '../game'
import { levels, type Level, type Player } from '../rules/match'
import { ready, type ListMode } from '../rules/setup'
import { isExpedition, singleFlag, type Hole } from '../course/model'
import { expeditions, placeName } from '../course/catalog'
import { MAX_HOLES } from '../course/format'
import { exportFile } from '../storage/courses'
import { Choices } from './Settings'
import { Icon } from './Icon'
import { BallPicker, MiniBall } from './BallPicker'
import { TextField } from './Fields'
import { Location } from './Home'
import './match.css'
function Preview({ g }: { g: Game }) {
  const s = g.setup!,
    t = g.lang
  const h = s.hole,
    n = singleFlag(h) - 1
  const stop = s.selected < s.originals.length && isExpedition(h.id) ? h.id : undefined
  const holes = s.selectable
  return (
    <section className="preview-box glass">
      <div className="preview-select">
        <button
          className="round"
          aria-label={t.previous}
          onClick={() => void g.chooseHole(s.selected - 1)}
        >
          <Icon name="left" />
        </button>
        <label className="select-course">
          <select
            aria-label={t.choose}
            value={s.selected}
            onChange={(e) => void g.chooseHole(+e.target.value)}
          >
            {holes.map((hole, i) => (
              <option key={i} value={s.first + i}>
                {s.first + i < s.originals.length
                  ? String(singleFlag(hole)).padStart(2, '0') + '  ·  '
                  : ''}
                {hole.name}
              </option>
            ))}
          </select>
          <span className="selected-hole" aria-hidden="true">
            {s.selected < s.originals.length ? String(n + 1).padStart(2, '0') + ' · ' : ''}
            {h.name}
          </span>
          <Icon name="down" size={18} />
        </label>
        <button
          className="round"
          aria-label={t.nextPreview}
          onClick={() => void g.chooseHole(s.selected + 1)}
        >
          <Icon name="chevron" />
        </button>
      </div>
      <div className="preview-facts">
        <Location g={g} />
        {stop && (
          <b className="leg-distance" title={t.expedition.length}>
            ≈ {expeditions[stop].metres} m
          </b>
        )}
        <b>
          {t.par} {h.par}
        </b>
        <span>
          <Icon name="wind" size={17} />
          {decimal(g.prefs.language, h.conditions.wind)} m/s
        </span>
      </div>
      <p>
        {s.selected < s.originals.length
          ? stop
            ? t.expedition.hints[stop]
            : t.hints[n]
          : placeName(h.conditions.place, t.studioLocations) +
            ' · v' +
            h.revision +
            ' · ' +
            h.parts.length +
            ' ' +
            t.parts.toLowerCase()}
      </p>
      {s.mode === 'custom' && (
        <button
          className="secondary"
          disabled={s.queue.length >= MAX_HOLES}
          onClick={() => {
            s.queue.push(s.hole)
            g.changed()
          }}
        >
          <Icon name="plus" size={17} />
          {t.addHole}
        </button>
      )}
    </section>
  )
}
function Playlist({ g }: { g: Game }) {
  const t = g.lang,
    s = g.setup!
  const [notice, setNotice] = useState('')
  const show = (hole: Hole) => {
    if (ready(hole)) void g.chooseHole(s.includeSnapshot(hole))
  }
  const apply = (holes: Hole[]) => {
    s.queue = [...holes]
    if (holes.length) show(holes[0])
    g.changed()
  }
  return (
    <div className="queue">
      <div className="queue-name">
        <TextField
          name={t.listName}
          value={s.listName}
          change={(v) => {
            s.listName = v
            g.changed()
          }}
        />
        <button
          className="secondary"
          aria-label={t.saveList}
          disabled={!s.queue.length}
          onClick={async () => {
            await g.library.saveList(s.listName, s.queue)
            setNotice(t.listSaved)
            g.changed()
          }}
        >
          <Icon name="list" size={19} />
        </button>
        <button
          className="secondary"
          aria-label={t.saveFile}
          disabled={!s.queue.length}
          onClick={() => {
            try {
              exportFile(s.queue, s.listName)
            } catch {
              setNotice(t.invalidFile)
            }
          }}
        >
          <Icon name="download" size={19} />
        </button>
      </div>
      {s.queue.length > 0 && (
        <button type="button" className="secondary" onClick={() => g.share(s.queue, s.listName)}>
          <Icon name="share" size={17} />
          {t.link.title}
        </button>
      )}
      {g.library.playlists.length > 0 && (
        <select
          aria-label={t.playlists}
          value=""
          onChange={(e) => {
            const list = g.library.playlists.find((l) => l.id === e.target.value)
            if (list) {
              s.listName = list.name
              apply(list.holes)
            }
          }}
        >
          <option disabled value="">
            {t.playlists}
          </option>
          {g.library.playlists.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name} · {l.holes.length}
            </option>
          ))}
        </select>
      )}
      {notice && (
        <p role="status" className="mint">
          {notice}
        </p>
      )}
      {!s.queue.length && <p>{t.listEmpty}</p>}
      {s.queue.some((h) => !ready(h)) && <p className="notice">{t.unsafePlaylist}</p>}
      {s.queue.map((h, i) => (
        <div className="queue-row" key={i}>
          <button className="preview-entry" disabled={!ready(h)} onClick={() => show(h)}>
            <span>
              {!ready(h) && <Icon name="warning" size={16} />}
              {i + 1}. {h.name}
            </span>
          </button>
          <button
            disabled={!i}
            aria-label={t.moveUp + ' ' + (i + 1)}
            onClick={() => {
              s.move(i, -1)
              g.changed()
            }}
          >
            <Icon name="up" size={17} />
          </button>
          <button
            disabled={i === s.queue.length - 1}
            aria-label={t.moveDown + ' ' + (i + 1)}
            onClick={() => {
              s.move(i, 1)
              g.changed()
            }}
          >
            <Icon name="down" size={17} />
          </button>
          <button
            aria-label={t.remove + ' ' + (i + 1)}
            onClick={() => apply(s.queue.filter((_, k) => k !== i))}
          >
            <Icon name="close" size={17} />
          </button>
        </div>
      ))}
    </div>
  )
}
export function Configure({ g }: { g: Game }) {
  const t = g.lang,
    s = g.setup!
  const [custom, setCustom] = useState(false)
  const seats = useRef<HTMLDivElement>(null)
  const count = useRef(s.players.length)
  useLayoutEffect(() => {
    if (s.players.length > count.current)
      seats.current?.lastElementChild?.scrollIntoView({ block: 'nearest' })
    count.current = s.players.length
  }, [s.players.length])
  const choices: [ListMode, string][] = [
    ['one', t.one],
    ['three', t.three],
    ['nine', t.nine],
    ['expedition', t.expedition.short],
    ['all', t.expedition.all],
    ['custom', t.custom],
  ]
  function change(index: number, patch: Partial<Player>) {
    s.players[index] = { ...s.players[index], ...patch }
    g.changed()
  }
  return (
    <main className="setup">
      <button className="round glass exit-setup" aria-label={t.back} onClick={() => void g.home()}>
        <Icon name="back" />
      </button>
      <Preview g={g} />
      <section className="setup-panel panel">
        <header className="panel-heading">
          <div>
            <small>NEXTGEN PUTT</small>
            <h1>
              {s.grand ? 'Grand Tour' : s.expedition ? t.expedition.name : s.tour ? t.tour : t.match}
            </h1>
          </div>
          <Icon name={s.expedition ? 'peaks' : s.tour ? 'trophy' : 'players'} size={30} />
        </header>
        <div className="configuration">
          {!s.tour && (
            <Choices<ListMode>
              name={t.round}
              values={choices}
              compact={{
                one: '1',
                three: '3',
                nine: '9',
                expedition: '9 ★',
                all: '18',
                custom: <Icon name="list" size={20} />,
              }}
              value={s.mode}
              change={(mode) => {
                s.mode = mode
                // Keep a selected tee when it also belongs to this route.
                if (s.selected !== s.wrap(s.selected)) void g.chooseHole(s.first)
                g.changed()
              }}
            />
          )}
          {s.mode === 'custom' && <Playlist g={g} />}
          <div className="players-heading">
            <h2>{t.players}</h2>
            <span>{s.players.length}/8</span>
            {s.players.length < 8 && (
              <button
                className="add-player"
                onClick={() => {
                  s.addPlayer(t.player)
                  g.changed()
                }}
              >
                <Icon name="plus" size={17} />
                {t.addPlayer}
              </button>
            )}
          </div>
          <div className="seats" ref={seats}>
            {s.players.map((p, i) => (
              <div className="seat" key={i}>
                <button
                  title={t.pickBall}
                  aria-label={t.pickBall + ' ' + (i + 1)}
                  onClick={() => {
                    s.focus = i
                    setCustom(true)
                    g.changed()
                  }}
                >
                  <MiniBall player={p} />
                </button>
                <TextField
                  name={t.name + ' ' + (i + 1)}
                  value={p.name}
                  change={(name) => change(i, { name })}
                  max={22}
                />
                <label className="seat-kind">
                  <span aria-hidden="true">
                    {p.cpu ? t.computer : t.human}
                    {p.cpu && <small>{p.cpu}</small>}
                  </span>
                  <Icon name="down" size={14} />
                  <select
                    aria-label={t.level + ' ' + (i + 1)}
                    aria-description={t.human + ' / ' + t.computer}
                    value={p.cpu ?? 'human'}
                    onChange={(e) => {
                      const cpu = e.target.value === 'human' ? undefined : (e.target.value as Level)
                      const name = /^(Player|Spelare|CPU) \d$/.test(p.name)
                        ? (cpu ? 'CPU' : t.player) + ' ' + (i + 1)
                        : p.name
                      change(i, { cpu, name })
                    }}
                  >
                    <option value="human">{t.human}</option>
                    <optgroup label={t.computer}>
                      {levels.map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </label>
                <button
                  aria-label={t.remove + ' ' + (i + 1)}
                  disabled={s.players.length === 1}
                  onClick={() => {
                    s.players.splice(i, 1)
                    s.focus = 0
                    g.changed()
                  }}
                >
                  <Icon name="close" size={17} />
                </button>
              </div>
            ))}
          </div>
          {!s.players.some((p) => !p.cpu) && <p className="notice">{t.oneHuman}</p>}
        </div>
        <footer className="setup-go">
          <span>
            {s.sequence.length} {s.sequence.length === 1 ? t.hole.toLowerCase() : t.countHoles} ·{' '}
            {t.par} {s.par}
          </span>
          <button className="primary" disabled={!s.valid || g.previewing} onClick={() => g.kickoff()}>
            <Icon name="play" size={18} />
            {s.grand
              ? t.expedition.full
              : s.expedition
                ? t.expedition.start
                : s.tour
                  ? t.startTour
                  : t.start}
          </button>
        </footer>
      </section>
      {custom && (
        <BallPicker
          g={g}
          player={s.players[s.focus]}
          onChange={(patch) => change(s.focus, patch)}
          onClose={() => setCustom(false)}
        />
      )}
    </main>
  )
}
