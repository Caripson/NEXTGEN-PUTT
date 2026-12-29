import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import {
  allStorage,
  chooseStorage,
  consent,
  necessary,
  observeChoice,
  type StorageChoice,
} from '../storage/consent'
import type { Language } from '../lang/en'
import { Icon } from './Icon'
import './privacy.css'

type Position = 'welcome' | 'home' | 'footer' | 'settings' | 'small'
function Shield() {
  return (
    <svg
      width="20"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 2 3.8 5.2v5.3c0 6 3.3 9.1 8.2 11.6 4.9-2.5 8.2-5.6 8.2-11.6V5.2L12 2Z" />
      <path d="m8.2 11.8 2.4 2.5 5.4-5.6" />
    </svg>
  )
}

/** The welcome page and game share a single local decision. The prompt
 * never captures an initial keystroke or appears on a playing surface. */
export function Privacy({ t, place }: { t: Language; place: Position }) {
  const copy = t.privacy
  const saved = useSyncExternalStore(observeChoice, consent)
  const [values, set] = useState<StorageChoice>()
  const [later, defer] = useState(false)
  const [failed, report] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const origin = useRef<HTMLButtonElement>(null)
  const title = useId()
  const opened = !!values
  useEffect(() => {
    const el = dialog.current
    if (opened && el && !el.open) el.showModal()
  }, [opened])
  const open = () => set({ ...(saved ?? necessary) })
  function close() {
    dialog.current?.close()
    set(undefined)
    origin.current?.focus({ preventScroll: true })
  }
  async function save(next: StorageChoice) {
    if (opened) close()
    report(!(await chooseStorage(next)))
  }
  const quick = (key: string) => (
    <div className="privacy-actions" key={key}>
      <button type="button" onClick={() => void save(necessary)}>
        {copy.decline}
      </button>
      <button type="button" onClick={() => void save(allStorage)}>
        {copy.accept}
      </button>
    </div>
  )
  const full = place === 'settings' || place === 'footer'
  const prompt = !full && !saved && !later && !opened
  return (
    <>
      {place !== 'small' && (
        <button
          type="button"
          ref={origin}
          className={'privacy-entry at-' + place}
          aria-haspopup="dialog"
          aria-label={copy.manage}
          title={copy.manage}
          data-pending={!saved || undefined}
          onClick={open}
        >
          <Shield />
          <span>{full ? copy.manage : copy.short}</span>
        </button>
      )}
      {prompt && (
        <aside aria-label={copy.title} className={'privacy-prompt at-' + place}>
          <div className="privacy-heading">
            <b>{copy.title}</b>
            <button type="button" aria-label={copy.later} onClick={() => defer(true)}>
              <Icon name="close" size={18} />
            </button>
          </div>
          <p>{copy.ask}</p>
          {quick('summary')}
          <button type="button" className="privacy-more" onClick={open}>
            {copy.details}
          </button>
        </aside>
      )}
      {failed &&
        createPortal(
          <div role="status" className="privacy-error">
            {copy.failure}
            <button type="button" aria-label={t.close} onClick={() => report(false)}>
              <Icon name="close" />
            </button>
          </div>,
          document.body,
        )}
      {values &&
        createPortal(
          <dialog
            className="storage-dialog"
            ref={dialog}
            aria-labelledby={title}
            onCancel={(e) => {
              e.preventDefault()
              close()
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') e.stopPropagation()
            }}
          >
            <div className="privacy-heading">
              <h2 id={title}>{copy.title}</h2>
              <button type="button" aria-label={t.close} onClick={close}>
                <Icon name="close" />
              </button>
            </div>
            <p>{copy.intro}</p>
            {quick('details')}
            <section>
              <h3>
                <Shield />
                {copy.required}
              </h3>
              <p>{copy.essentials}</p>
            </section>
            {(['preferences', 'history'] as const).map((key) => (
              <label key={key}>
                <input
                  type="checkbox"
                  checked={values[key]}
                  aria-label={copy[key]}
                  onChange={(e) => set({ ...values, [key]: e.currentTarget.checked })}
                />
                <span>
                  <b>{copy[key]}</b>
                  {key === 'history' ? copy.historyInfo : copy.preferenceInfo}
                </span>
              </label>
            ))}
            <p>{copy.duration}</p>
            <button type="button" className="privacy-save" onClick={() => void save(values)}>
              {copy.save}
            </button>
          </dialog>,
          document.body,
        )}
    </>
  )
}
