import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ready } from '../rules/setup'
import { classic } from '../rules/styles'
import { courseLink, LinkError } from '../storage/link'
import { exportFile } from '../storage/courses'
import type { Game } from '../game'
import { Location } from './Home'
import { Icon } from './Icon'
import { Modal } from './Modal'
import './share.css'

export function SharedLink({ g }: { g: Game }) {
  const t = g.lang,
    b = t.link,
    file = g.sharing
  const entry = useRef<HTMLInputElement>(null)
  const [address, change] = useState('')
  const [notice, setNotice] = useState('')
  const [problem, fail] = useState<LinkError['reason']>()
  const cancel = () => {
    g.sharing = undefined
    g.linkError = undefined
    g.changed()
  }
  useEffect(() => {
    if (!file) return
    let active = true
    courseLink(file, location.href)
      .then((url) => {
        if (active) change(url)
      })
      .catch((e) => {
        if (active) fail(e instanceof LinkError ? e.reason : 'invalid')
      })
    return () => {
      active = false
    }
  }, [file])
  if (g.linkError || !file)
    return (
      <Modal label={b.error} dismiss={cancel} confirm>
        <section className="panel compact shared-sheet">
          <h2>{b.error}</h2>
          <p>{b[g.linkError ?? 'invalid']}</p>
          <button type="button" className="primary" data-initial-focus onClick={cancel}>
            {t.home}
          </button>
        </section>
      </Modal>
    )
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
  const payload = { title: file.name + ' · NEXTGEN PUTT', url: address }
  let native = false
  try {
    native =
      !!address &&
      typeof navigator.share === 'function' &&
      (!navigator.canShare || navigator.canShare(payload))
  } catch {
    // Some embedded browsers expose Web Share but deny the capability.
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address)
      setNotice(b.copied)
    } catch {
      entry.current?.focus()
      entry.current?.select()
      setNotice(b.manual)
    }
  }
  const send = async () => {
    try {
      await navigator.share(payload)
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) setNotice(b.manual)
    }
  }
  const download = () => {
    try {
      exportFile(file.holes, file.name)
    } catch {
      setNotice(t.invalidFile)
    }
  }
  return (
    <Modal label={b.title} dismiss={cancel}>
      <section className="panel shared-sheet">
        <header>
          <span>
            <small>NEXTGEN PUTT</small>
            <h2>{b.title}</h2>
          </span>
          <button className="secondary round" aria-label={t.close} onClick={cancel}>
            <Icon name="close" />
          </button>
        </header>
        <div className="share-course">
          <Icon name="share" size={23} />
          <b>{file.name}</b>
        </div>
        <p>{b.intro}</p>
        <small>{b.note}</small>
        {address && (
          <>
            <input
              aria-label={b.address}
              type="text"
              readOnly
              ref={entry}
              value={address}
              onFocus={(e) => e.currentTarget.select()}
              onClick={(e) => e.currentTarget.select()}
            />
            {local ? (
              <small className="share-note">{b.local}</small>
            ) : (
              address.length > 2048 && <small className="share-note">{b.long}</small>
            )}
            <div className="share-row">
              <button type="button" className="primary" onClick={() => void copy()}>
                <Icon name="link" size={19} />
                {b.copy}
              </button>
              {native && (
                <button type="button" className="secondary" onClick={() => void send()}>
                  <Icon name="share" size={19} />
                  {b.native}
                </button>
              )}
            </div>
          </>
        )}
        {problem ? (
          <p role="alert" className="share-note">
            {b[problem]}
          </p>
        ) : (
          !address && <p role="status">{b.working}</p>
        )}
        {notice && (
          <p role="status" className="mint">
            {notice}
          </p>
        )}
        <button type="button" className="secondary" onClick={download}>
          <Icon name="download" size={19} />
          {b.file}
        </button>
      </section>
    </Modal>
  )
}

export function Invitation({ g }: { g: Game }) {
  const { file, index } = g.invitation!,
    { holes } = file,
    h = holes[index]
  const t = g.lang,
    b = t.link,
    series = holes.length > 1,
    all = holes.every(ready)
  const [busy, work] = useState(false)
  const [message, setMessage] = useState('')
  const card = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const panel = card.current
    const entry = g.invitation!
    if (!panel) return
    const fit = () => {
      const r = panel.getBoundingClientRect()
      const w = innerWidth,
        h = innerHeight
      const width = h >= w ? w : r.left,
        height = h >= w ? r.top : h
      entry.area = {
        width: w,
        height: h,
        sideTop: h,
        safeX: (0.84 * width) / w,
        safeY: (0.834 * height) / h,
        shiftX: ((w - width) / w) * 0.5,
        shiftY: ((h - height) / h) * 0.5,
        header: 0,
      }
    }
    const observer = new ResizeObserver(fit)
    fit()
    observer.observe(panel)
    window.addEventListener('resize', fit)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', fit)
    }
  }, [g])
  const accept = async (action: 'keep' | 'edit' | 'quick' | 'match') => {
    if (busy || g.loading || !g.invitation || g.invitation.accepting) return
    work(true)
    const source = g.invitation
    source.accepting = true
    try {
      if (action === 'keep' || action === 'edit') await g.library.open()
      if (g.invitation !== source) return
      if (action === 'keep') {
        await g.library.importFile(new Blob([JSON.stringify(file)]))
        if (g.invitation !== source) return
        await g.openLibrary()
      } else {
        if (action === 'edit') await g.edit({ hole: h })
        else if (action === 'quick')
          await g.start('quick', [h], [{ ...classic, name: t.player + ' 1' }])
        else {
          await g.configure(false, holes)
          if (g.setup) g.setup.listName = file.name
          g.changed()
        }
      }
      if (g.invitation === source) g.invitation = undefined
    } catch {
      source.accepting = false
      if (g.invitation !== source) return
      work(false)
      setMessage(t.invalidFile)
    }
  }
  return (
    <main className="invitation">
      <button
        type="button"
        className="round glass exit-invite"
        disabled={busy}
        aria-label={t.home}
        onClick={() => void g.home()}
      >
        <Icon name="back" />
      </button>
      <section className="panel invite-card" ref={card}>
        <header>
          <small>NEXTGEN PUTT · {series ? b.series : b.shared}</small>
          <h1>{file.name}</h1>
        </header>
        {series && (
          <div className="invite-nav">
            <button
              type="button"
              className="round secondary"
              disabled={busy}
              aria-label={t.previous}
              onClick={() => void g.inspectInvitation(-1)}
            >
              <Icon name="left" />
            </button>
            <span>
              {index + 1} / {holes.length} · {h.name}
            </span>
            <button
              type="button"
              className="round secondary"
              disabled={busy}
              aria-label={t.nextPreview}
              onClick={() => void g.inspectInvitation(1)}
            >
              <Icon name="chevron" />
            </button>
          </div>
        )}
        <div className="invite-facts">
          <Location g={g} />
          <b>
            {t.par} {h.par}
          </b>
          <span>
            <Icon name="wind" size={16} /> {h.conditions.wind.toFixed(1)} m/s
          </span>
        </div>
        <p>{all ? b.temp : b.draft}</p>
        {ready(h) && g.store.hasRound('quick') && <small className="share-note">{b.warning}</small>}
        {all && g.store.hasRound('group') && <small className="share-note">{b.group}</small>}
        {ready(h) && (
          <button
            type="button"
            className={series && all ? 'secondary' : 'primary'}
            disabled={busy}
            onClick={() => void accept('quick')}
          >
            <Icon name="play" size={18} />
            {b.quick}
          </button>
        )}
        {all && (
          <button
            type="button"
            className={series ? 'primary' : 'secondary'}
            disabled={busy}
            onClick={() => void accept('match')}
          >
            <Icon name="players" size={19} />
            {b.match}
          </button>
        )}
        <div className="share-row">
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={() => void accept('edit')}
          >
            <Icon name="studio" size={17} />
            {t.editCopy}
          </button>
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={() => void accept('keep')}
          >
            <Icon name="save" size={17} />
            {series ? b.all : b.keep}
          </button>
        </div>
        {message && <p role="alert">{message}</p>}
      </section>
    </main>
  )
}
