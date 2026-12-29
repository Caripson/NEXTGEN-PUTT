import { useEffect, useRef, useState } from 'react'
import { bonuses, bonusHole } from '../bonus'
import { fetchHole, originals, placeName } from '../course/catalog'
import { MAX_HOLES, ImportError } from '../course/format'
import type { Hole } from '../course/model'
import { emptyHole } from '../editor/draft'
import type { Arranger } from '../editor/arranger'
import type { Game } from '../game'
import { exportFile } from '../storage/courses'
import { TextField } from './Fields'
import { Icon, type SymbolName } from './Icon'
import { Modal } from './Modal'
import { OrderRows } from './OrderRows'
import { Plan } from './Plan'
import { bonusPhoto } from './Examples'
import './round-workshop.css'

type Source = 'myHoles' | 'originals' | 'examples'
type Pick = {
  title: string
  caption: string
  photo: React.ReactNode
  read: (signal: AbortSignal) => Promise<Hole | undefined>
}

export function RoundWorkshop({ g, draft }: { g: Game; draft: Arranger }) {
  const t = g.lang,
    a = t.arrange,
    count = draft.holes.length,
    at = draft.focus
  const [source, show] = useState<Source>(g.library.holes.length ? 'myHoles' : 'originals')
  const [notice, setNotice] = useState('')
  const [fileError, setFileError] = useState('')
  const [pending, setPending] = useState(false)
  const flight = useRef<AbortController | null>(null)
  const shelf = useRef<HTMLDivElement>(null)
  useEffect(() => () => flight.current?.abort(), [])
  const replace = g.pickingHole === 'replace'
  const picking = !!g.pickingHole
  const total =
    count + ' ' + (count === 1 ? t.hole.toLowerCase() : t.sampleMany) + ' · ' + t.par + ' ' + draft.par
  const edit = () => {
    const hole = draft.beginEdit()
    if (hole) {
      flight.current?.abort()
      g.pickingHole = undefined
      void g.edit({ hole })
    }
  }
  function browse(mode?: Game['pickingHole']) {
    flight.current?.abort()
    flight.current = null
    setPending(false)
    setNotice('')
    g.pickingHole = mode
    g.changed()
  }
  function download() {
    try {
      exportFile(draft.holes, draft.name)
      setNotice('')
    } catch (e) {
      setFileError(e instanceof ImportError ? t.formatErrors[e.reason] : t.invalidFile)
    }
  }
  async function pick(item: Pick) {
    if (flight.current || (!replace && draft.full)) return
    const controller = new AbortController()
    const before = draft.selected,
      mode = g.pickingHole
    setNotice('')
    flight.current = controller
    setPending(true)
    try {
      const h = await item.read(controller.signal)
      if (!h) throw Error('Missing course')
      if (
        g.arrangement !== draft ||
        controller.signal.aborted ||
        mode !== g.pickingHole ||
        g.screen !== 'library' ||
        (replace && before !== draft.selected)
      )
        return
      draft.add(h, replace)
      if (replace) browse()
      else setNotice(a.added + ' · ' + h.name)
    } catch {
      if (!controller.signal.aborted) setNotice(t.sampleRetry)
    } finally {
      if (flight.current === controller) {
        flight.current = null
        setPending(false)
      }
    }
  }
  const sources: Source[] = ['myHoles', 'originals']
  if (bonuses.length) sources.push('examples')
  const picks: Pick[] =
    source === 'myHoles'
      ? g.library.holes.map(({ hole: h, thumbnail }) => ({
          title: h.name,
          caption: placeName(h.conditions.place, t.studioLocations) + ' · ' + t.par + ' ' + h.par,
          photo: <img className="thumb" src={thumbnail} alt="" loading="lazy" />,
          read: async () => h,
        }))
      : source === 'originals'
        ? originals.map(({ id, name, par, place }) => ({
            title: name,
            caption: placeName(place, t.studioLocations) + ' · ' + t.par + ' ' + par,
            photo: <Plan cover={id} />,
            read: () => fetchHole(id),
          }))
        : bonuses.map((item) => {
            const src = bonusPhoto(item.slug)
            return {
              title: item.name,
              caption: placeName(item.place, t.studioLocations) + ' · ' + t.par + ' ' + item.par,
              photo: src ? (
                <img className="thumb" src={src} alt="" loading="lazy" />
              ) : (
                <Icon name="flag" />
              ),
              read: (signal) => bonusHole(item.slug, signal),
            }
          })
  const tool = (name: SymbolName, label: string, action: () => void, disabled = false) => (
    <button
      className="tool-key"
      title={label}
      aria-label={label}
      onClick={action}
      disabled={disabled || pending}
    >
      <Icon name={name} size={19} />
    </button>
  )
  const noRoom = draft.full && !replace
  return (
    <main className="shade library organiser">
      <section className={'round-workshop' + (picking ? ' browsing' : '')} aria-label={a.title}>
        <header className="workshop-top">
          <button
            className="round secondary"
            aria-label={picking ? a.return : t.back}
            onClick={() => (picking ? browse() : g.closeArrangement())}
          >
            <Icon name="back" />
          </button>
          <div>
            <small>COURSE STUDIO</small>
            <h1>{a.title}</h1>
          </div>
          <div className="workshop-history">
            {tool('undo', t.undo, () => draft.undo(), !draft.canUndo)}
            {tool('redo', t.redo, () => draft.redo(), !draft.canRedo)}
          </div>
        </header>
        <section className="arrange-column">
          <div className="round-name">
            <div className="round-field">
              <Icon name="pencil" size={17} />
              <TextField name={t.listName} value={draft.name} change={(name) => draft.title(name)} />
            </div>
            <strong aria-live="polite">{total}</strong>
          </div>
          <div className="order-head">
            <span>
              {a.order}{' '}
              <b>
                {count}/{MAX_HOLES}
              </b>
            </span>
            <button
              className="order-add"
              disabled={draft.full || pending}
              onClick={() => browse('add')}
            >
              <Icon name="plus" size={17} />
              {a.pick}
            </button>
          </div>
          {count ? (
            <OrderRows g={g} draft={draft} />
          ) : (
            <div className="round-empty">
              <Icon name="route" size={48} />
              <p>{a.empty}</p>
              <button
                className="secondary draw-first"
                onClick={() => {
                  draft.add(emptyHole(t.newHole))
                  edit()
                }}
                disabled={pending}
              >
                <Icon name="pencil" size={18} />
                {a.fresh}
              </button>
            </div>
          )}
          {count > 0 && (
            <div className="position-tools">
              {tool('up', t.moveUp, () => draft.move(at, at - 1), at <= 0)}
              {tool('down', t.moveDown, () => draft.move(at, at + 1), at >= count - 1)}
              {tool('copy', t.duplicate, () => draft.duplicate(), draft.full)}
              {tool('swap', a.replace, () => browse(replace ? undefined : 'replace'))}
              {tool('trash', t.remove, () => draft.remove())}
              <button
                className="remix-row"
                title={a.copy}
                aria-label={t.editCopy + ' ' + t.hole.toLowerCase() + ' ' + (at + 1)}
                disabled={pending}
                onClick={edit}
              >
                <Icon name="pencil" size={17} />
                <span>{t.editCopy}</span>
              </button>
            </div>
          )}
          <p className="arrange-hint">
            {count ? (draft.playable ? a.hint : t.unsafePlaylist) : a.choose}
          </p>
        </section>
        <section className="round-sources" aria-label={a.source}>
          <header>
            <h2>{replace ? a.swap + ' ' + (at + 1) : a.pick}</h2>
            {picking && (
              <button className="cancel-pick" onClick={() => browse()}>
                {replace ? t.cancel : a.return}
              </button>
            )}
          </header>
          <nav className="tabs" aria-label={a.source}>
            {sources.map((tab) => (
              <button
                key={tab}
                disabled={pending}
                aria-pressed={tab === source}
                className={tab === source ? 'selected' : ''}
                onClick={() => {
                  show(tab)
                  setNotice('')
                  if (shelf.current) shelf.current.scrollTop = 0
                }}
              >
                {t[tab]}
              </button>
            ))}
          </nav>
          <div className="pick-grid" ref={shelf} aria-busy={pending}>
            {source === 'myHoles' && (
              <button
                className="pick-new"
                onClick={() => {
                  draft.add(emptyHole(t.newHole), replace)
                  edit()
                }}
                disabled={pending || noRoom}
              >
                <Icon name="pencil" />
                {a.fresh}
              </button>
            )}
            {picks.map((item, i) => (
              <button
                key={source + i}
                className="pick-hole"
                onClick={() => void pick(item)}
                disabled={pending || noRoom}
                aria-label={(replace ? a.replace : t.addHole) + ' · ' + item.title}
                aria-describedby={'pick-' + i}
              >
                {item.photo}
                <i>
                  <Icon name={replace ? 'swap' : 'plus'} size={17} />
                </i>
                <strong>{item.title}</strong>
                <small id={'pick-' + i}>{item.caption}</small>
              </button>
            ))}
          </div>
          <p role="status">
            {pending
              ? t.loading
              : noRoom
                ? a.full
                : notice || (replace ? a.swap + ' ' + (at + 1) : a.choose)}
          </p>
        </section>
        <footer className="workshop-actions">
          <div className="list-output">
            {tool('download', t.saveFile, download, !count)}
            {tool('share', t.link.title, () => g.share(draft.holes, draft.name), !count)}
          </div>
          <div className="workshop-note" role="status">
            <strong>
              {g.storageError ? t.unsaved : g.writingList ? t.saving : draft.dirty ? a.autosaved : ''}
            </strong>
            <small>{a.copy}</small>
          </div>
          <button
            disabled={!count || pending}
            className="secondary store-round"
            onClick={() => g.closeArrangement(true)}
          >
            <Icon name="save" size={18} />
            {a.finished}
          </button>
          <button
            disabled={!draft.playable || pending}
            className="primary try-round"
            aria-label={t.match}
            onClick={() => void g.configure(false, draft.holes, undefined, draft.name)}
          >
            <Icon name="play" size={17} />
            <span>{t.match}</span>
            <b>{t.play}</b>
          </button>
          <button className="primary return-round" onClick={() => browse()}>
            {a.return} · {count}
            <Icon name="arrow" size={18} />
          </button>
        </footer>
      </section>
      {fileError && (
        <Modal label={t.saveFile} dismiss={() => setFileError('')}>
          <section className="panel compact">
            <h2>{fileError}</h2>
            <p>{t.fileHint}</p>
            <button className="primary" data-initial-focus onClick={() => setFileError('')}>
              {t.close}
            </button>
          </section>
        </Modal>
      )}
    </main>
  )
}
