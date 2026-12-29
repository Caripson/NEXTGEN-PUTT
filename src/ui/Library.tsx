import './studio.css'
import { useEffect, useRef, useState } from 'react'
import { bonuses, type Bonus } from '../bonus'
import { Examples } from './Examples'
import { fetchHole, placeName } from '../course/catalog'
import { ImportError } from '../course/format'
import { originalIds, type Hole } from '../course/model'
import { playable } from '../course/validate'
import { copyOf, emptyHole } from '../editor/draft'
import { example, scenes } from '../editor/scenes'
import { starterShapes, template } from '../editor/templates'
import { Arranger } from '../editor/arranger'
import { RoundShelf } from './RoundShelf'
import { RoundWorkshop } from './RoundWorkshop'
import { Plan } from './Plan'
import type { Game } from '../game'
import { classic } from '../rules/styles'
import { exportFile } from '../storage/courses'
import { Icon } from './Icon'
import { Modal } from './Modal'

export function fileMessage(g: Game, e: unknown) {
  if (e instanceof ImportError)
    return g.lang.formatErrors[e.reason] + (e.field ? ' (' + e.field + ')' : '')
  return g.lang.invalidFile
}
const covers = [undefined, ...starterShapes, ...scenes]
const tabs = ['templates', 'myHoles', 'originals', 'examples', 'playlists'] as const
export function Gallery({ g }: { g: Game }) {
  const [tab, setTab] = useState<(typeof tabs)[number]>(
    g.showLists
      ? 'playlists'
      : g.showExamples && bonuses.length
        ? 'examples'
        : g.library.holes.length
          ? 'myHoles'
          : 'templates',
  )
  const [order, setOrder] = useState<Bonus[]>([])
  const [originals, setOriginals] = useState<Hole[]>([])
  const [notice, setNotice] = useState('')
  const [remove, setRemove] = useState('')
  const pick = useRef<HTMLInputElement>(null)
  const t = g.lang
  const [templates] = useState(() => [
    emptyHole(t.newHole),
    ...starterShapes.map((type) =>
      template({ line: t.starter, bend: t.bend, jump: t.leap, u: t.uTurn }[type], type),
    ),
    ...scenes.map((scene) => copyOf(example(scene), t.scenes[scene])),
  ])
  useEffect(() => {
    if (tab === 'originals' && !originals.length)
      Promise.all(originalIds.map(fetchHole))
        .then(setOriginals)
        .catch(() => setNotice(t.loadError))
  }, [tab, originals.length, t])
  const open = (h: Hole) => void g.edit({ hole: h })
  const copy = (h: Hole) => open(copyOf(h, h.name + ' · ' + t.copy))
  const play = (holes: Hole[]) =>
    holes.length === 1
      ? void g.start('quick', holes, [{ ...classic, name: t.player + ' 1' }])
      : void g.configure(false, holes)
  const download = (holes: Hole[], name?: string) => {
    try {
      exportFile(holes, name)
      setNotice('')
    } catch (e) {
      setNotice(fileMessage(g, e))
    }
  }
  async function importFile(file?: File) {
    if (!file) return
    try {
      const data = await g.library.importFile(file)
      setNotice(t.imported + ' · ' + data.holes.length)
      setTab(data.list ? 'playlists' : 'myHoles')
      g.changed()
    } catch (error) {
      setNotice(t.invalidFile + ' · ' + fileMessage(g, error))
    }
  }
  if (g.arrangement) return <RoundWorkshop g={g} draft={g.arrangement} />
  return (
    <main className="shade library">
      <section className="panel library-panel">
        <header className="panel-heading">
          <button className="round secondary" aria-label={t.back} onClick={() => void g.home()}>
            <Icon name="back" />
          </button>
          <div>
            <small>NEXTGEN PUTT</small>
            <h1>Course Studio</h1>
          </div>
          <button className="secondary file-btn" onClick={() => pick.current?.click()}>
            <Icon name="upload" />
            {t.openFile}
          </button>
          <input
            hidden
            ref={pick}
            type="file"
            accept=".json,.ngputt.json,application/json"
            onChange={(e) => {
              void importFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </header>
        <nav className="tabs library-tabs">
          {tabs
            .filter((item) => item !== 'examples' || bonuses.length > 0)
            .map((item) => (
              <button
                key={item}
                aria-label={t[item]}
                onClick={() => {
                  setNotice('')
                  setTab(item)
                }}
                aria-pressed={tab === item}
                className={tab === item ? 'selected' : ''}
              >
                <span className="full-tab">{t[item]}</span>
                <span className="short-tab">{t.shortTabs[item]}</span>
              </button>
            ))}
        </nav>
        {notice && (
          <p className="notice" role="status">
            {notice}
          </p>
        )}
        {tab === 'examples' ? (
          <Examples g={g} order={order} setOrder={setOrder} />
        ) : (
          <>
            <div className="library-grid" key={tab}>
              {tab === 'templates' && (
                <div className="start-building">
                  <button className="guided-build-link" onClick={() => void g.learn()}>
                    <span className="guide-emblem">
                      <Icon name="pencil" size={25} />
                    </span>
                    <span>
                      <strong>{t.lesson.title}</strong>
                      <small>{t.lesson.intro}</small>
                    </span>
                    <Icon name="arrow" size={22} />
                  </button>
                  <button className="quick-build-link" onClick={() => void g.quickBuild()}>
                    <span className="guide-emblem">
                      <Icon name="route" size={25} />
                    </span>
                    <span>
                      <strong>{t.forge.title}</strong>
                      <small>{t.forge.subtitle}</small>
                    </span>
                    <Icon name="arrow" size={22} />
                  </button>
                </div>
              )}
              {tab === 'templates' &&
                templates.map((h, i) => (
                  <button key={i} className="tile" onClick={() => open(h)}>
                    {i ? (
                      <Plan h={h} cover={covers[i]} />
                    ) : (
                      <div className="new-thumb">
                        <Icon name="plus" size={40} />
                      </div>
                    )}
                    <span className="tile-title">
                      {i ? h.name : t.empty}
                      <Icon name="arrow" size={18} />
                    </span>
                    <small>
                      {i
                        ? t.par +
                          ' ' +
                          h.par +
                          ' · ' +
                          h.parts.length +
                          ' ' +
                          t.parts.toLocaleLowerCase()
                        : t.blankDesc}
                    </small>
                  </button>
                ))}
              {tab === 'originals' &&
                originals.map((h) => (
                  <article className="tile" key={h.id}>
                    <Plan h={h} cover={h.id} />
                    <strong>{h.name}</strong>
                    <small>
                      {placeName(h.conditions.place, t.studioLocations)} · {t.par} {h.par}
                    </small>
                    <div className="tile-actions">
                      <button className="secondary" onClick={() => copy(h)}>
                        <Icon name="studio" size={18} />
                        {t.editCopy}
                      </button>
                      <button
                        className="solid-icon"
                        aria-label={t.play + ' ' + h.name}
                        onClick={() => play([h])}
                      >
                        <Icon name="play" size={18} />
                      </button>
                    </div>
                  </article>
                ))}
              {tab === 'myHoles' &&
                g.library.holes.map(({ hole: h, thumbnail: img, proof, selected }) => (
                  <article key={h.id} className="tile">
                    <button
                      className="tile-open"
                      aria-describedby={'summary-' + h.id}
                      onClick={() => void g.edit({ hole: h, proof, selected })}
                    >
                      <img className="thumb" src={img} alt="" />
                      <span className="tile-title">
                        {h.name}
                        <Icon name="pencil" size={18} />
                      </span>
                    </button>
                    <div className="tile-summary">
                      <small id={'summary-' + h.id} className={proof ? 'mint' : ''}>
                        {proof ? t.verified : t.draft} · v{h.revision} · {t.par} {h.par}
                      </small>
                      <button
                        type="button"
                        aria-label={t.link.title + ' ' + h.name}
                        title={t.link.title}
                        onClick={() => g.share([h])}
                      >
                        <Icon name="share" size={18} />
                      </button>
                    </div>
                    <div className="tile-actions">
                      <button
                        aria-label={t.duel + ' ' + h.name}
                        title={t.duel}
                        disabled={!playable(h)}
                        onClick={() => void g.duel(h)}
                      >
                        <Icon name="players" size={19} />
                      </button>
                      <button aria-label={t.saveFile + ' ' + h.name} onClick={() => download([h])}>
                        <Icon name="download" size={19} />
                      </button>
                      <button aria-label={t.duplicate + ' ' + h.name} onClick={() => copy(h)}>
                        <Icon name="copy" size={19} />
                      </button>
                      <button aria-label={t.remove + ' ' + h.name} onClick={() => setRemove(h.id)}>
                        <Icon name="trash" size={19} />
                      </button>
                      <button
                        className="solid-icon"
                        aria-label={t.play + ' ' + h.name}
                        disabled={!playable(h)}
                        onClick={() => play([h])}
                      >
                        <Icon name="play" size={18} />
                      </button>
                    </div>
                  </article>
                ))}
              {tab === 'playlists' && (
                <div className="start-building">
                  <button
                    className="quick-build-link"
                    onClick={() => g.arrange(new Arranger(t.arrange.first))}
                  >
                    <span className="guide-emblem">
                      <Icon name="list" size={25} />
                    </span>
                    <span>
                      <strong>{t.arrange.title}</strong>
                      <small>{t.arrange.intro}</small>
                    </span>
                    <Icon name="arrow" size={22} />
                  </button>
                </div>
              )}
              {tab === 'playlists' &&
                g.library.playlists.map((list) => (
                  <article className="tile list-card" key={list.id}>
                    <button
                      className="open-list"
                      aria-label={
                        (list.draft ? t.arrange.resume : t.arrange.complete) + ' ' + list.name
                      }
                      aria-describedby={'list-info-' + list.id}
                      onClick={() =>
                        g.arrange(
                          new Arranger(list.draft ? list.name : t.copy + ' · ' + list.name, list),
                        )
                      }
                    >
                      <Plan h={list.holes[0]} />
                      <span className="tile-title" id={'list-title-' + list.id}>
                        {list.name}
                        <Icon name="pencil" size={18} />
                      </span>
                      <small id={'list-info-' + list.id}>
                        {list.draft && <b>{t.draft} · </b>}
                        {list.holes.length}{' '}
                        {list.holes.length === 1 ? t.hole.toLowerCase() : t.sampleMany} · {t.par}{' '}
                        {list.holes.reduce((total, h) => total + h.par, 0)}
                      </small>
                    </button>
                    <div className="tile-actions">
                      <button
                        aria-label={t.saveFile + ' ' + list.name}
                        onClick={() => download(list.holes, list.name)}
                      >
                        <Icon name="download" />
                      </button>
                      <button
                        aria-label={t.link.title + ' ' + list.name}
                        title={t.link.title}
                        onClick={() => g.share(list.holes, list.name)}
                      >
                        <Icon name="share" size={19} />
                      </button>
                      <button
                        aria-label={t.remove + ' ' + list.name}
                        onClick={() => setRemove(list.id)}
                      >
                        <Icon name="trash" />
                      </button>
                      <button
                        className="solid-icon list-play"
                        aria-describedby={'list-title-' + list.id}
                        disabled={!list.holes.every(playable)}
                        onClick={() => void g.configure(false, list.holes, undefined, list.name)}
                      >
                        <Icon name="play" size={18} />
                        {t.play}
                      </button>
                    </div>
                  </article>
                ))}
              {tab === 'playlists' && <RoundShelf g={g} />}
              {tab === 'myHoles' && !g.library.holes.length && (
                <p className="empty-note">{t.noSaved}</p>
              )}
            </div>
            <footer>
              <small>{t.fileHint}</small>
            </footer>
          </>
        )}
      </section>
      {remove && (
        <Modal label={t.confirmDelete} dismiss={() => setRemove('')} confirm>
          <section className="panel compact">
            <h2>{t.confirmDelete}</h2>
            <button
              className="primary"
              onClick={() => {
                if (tab === 'myHoles') void g.library.remove(remove)
                else void g.library.removeList(remove)
                setRemove('')
                g.changed()
              }}
            >
              {t.remove}
            </button>
            <button className="secondary" data-initial-focus onClick={() => setRemove('')}>
              {t.cancel}
            </button>
          </section>
        </Modal>
      )}
    </main>
  )
}
