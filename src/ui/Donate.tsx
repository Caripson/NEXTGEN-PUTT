import { useId, useRef, useState } from 'react'
import type { Language } from '../lang/en'
import { Icon } from './Icon'
import './donate.css'

const amounts = [25, 50, 100, 0] as const
type Amount = (typeof amounts)[number]

/** This is a normal outbound link. Only PayPal handles a payment. */
function destination(value: Amount) {
  const url = new URL('https://www.paypal.com/cgi-bin/webscr')
  url.search = new URLSearchParams({
    cmd: '_donations',
    business: 'johan.caripson@gmail.com',
    item_name: 'NEXTGEN PUTT',
    currency_code: 'SEK',
    ...(value ? { amount: value.toFixed(2) } : {}),
  }).toString()
  return url.href
}

export function Donate({ t }: { t: Language }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [amount, choose] = useState<Amount>(50)
  const label = useId()
  const copy = t.support
  const money = (value: Amount) => (value ? value + ' ' + copy.unit : copy.other)
  return (
    <>
      <button
        className="support-game"
        type="button"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <Icon name="heart" size={18} />
        {copy.open}
      </button>
      <dialog className="support-panel" ref={dialog} aria-labelledby={label}>
        <div className="support-lead">
          <span>NEXTGEN PUTT</span>
          <button type="button" aria-label={t.close} onClick={() => dialog.current?.close()}>
            <Icon name="close" size={22} />
          </button>
        </div>
        <h2 id={label}>{copy.heading}</h2>
        <p>{copy.message}</p>
        <div className="support-options" role="group" aria-label={copy.amount}>
          {amounts.map((value) => (
            <button
              type="button"
              key={value}
              aria-pressed={value === amount}
              onClick={() => choose(value)}
            >
              {money(value)}
            </button>
          ))}
        </div>
        <a
          className="support-open"
          href={destination(amount)}
          rel="noopener noreferrer"
          target="_blank"
        >
          {copy.proceed}
          {amount ? ' · ' + money(amount) : ''}
          <Icon name="arrow" size={18} />
        </a>
        <small>{copy.confirm}</small>
      </dialog>
    </>
  )
}
