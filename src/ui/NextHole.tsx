import { useEffect, useState } from 'react'
import { originals, placeName } from '../course/catalog'
import { destination, ResultTimer } from '../rules/progression'
import type { Game } from '../game'
import { Icon } from './Icon'
import './next.css'

/** One timer per visible results screen. An interaction anywhere (including
 * browsing the scorecard) keeps the results open until explicitly advanced. */
export function NextHole({ g }: { g: Game }) {
  const r = g.round!,
    t = g.lang
  const next = destination(r)
  const duration = r.mode === 'quick' ? 5 : 7
  const automatic = !!next?.automatic && g.countDown && g.prefs.autoNext
  const [seconds, setSeconds] = useState(duration)
  const [held, setHeld] = useState(false)
  useEffect(() => {
    if (!automatic) return
    const index = r.index
    const timer = new ResultTimer(duration)
    let request = 0
    let visible = duration
    const hold = () => {
      cancelAnimationFrame(request)
      setHeld(true)
      g.countDown = false
      g.changed()
    }
    const tick = () => {
      if (
        !g.countDown ||
        document.hidden ||
        g.screen !== 'game' ||
        r !== g.round ||
        index !== r.index ||
        g.loading ||
        g.transition
      )
        return hold()
      const left = timer.frame(performance.now())
      if (!left) {
        void g.advanceHole()
        return
      }
      if (left !== visible) {
        visible = left
        setSeconds(left)
      }
      request = requestAnimationFrame(tick)
    }
    request = requestAnimationFrame(tick)
    const stop = new AbortController()
    for (const event of ['pointerdown', 'keydown', 'wheel', 'visibilitychange', 'pagehide'])
      window.addEventListener(event, hold, { capture: true, signal: stop.signal })
    return () => {
      cancelAnimationFrame(request)
      stop.abort()
    }
  }, [automatic, g, r, duration])
  if (!next) return null
  const number = next.kind === 'original' ? next.at + 1 : r.index + 2
  const { name: title, par } = next.kind === 'original' ? originals[next.at] : next.hole
  const name = next.kind === 'original' ? placeName(originals[next.at].place, t.studioLocations) : title
  const quick = r.mode === 'quick'
  return (
    <div className="next-hole">
      {quick && next.kind === 'original' && (
        <div className="next-photo">
          <img src={new URL(`./gallery/${next.place}.webp`, import.meta.url).href} alt="" />
          <div>
            <small>
              {String(number).padStart(2, '0')} · {name} · {t.par} {par}
            </small>
            <strong>{title}</strong>
          </div>
        </div>
      )}
      {g.advanceFailed && <small role="alert">{t.nextFailed}</small>}
      <div className="next-actions">
        <button
          className="primary"
          aria-label={t.next}
          title={title}
          onClick={() => void g.advanceHole()}
        >
          <span>
            {t.next}
            {!quick && <small>{name}</small>}
          </span>
          <Icon name="arrow" size={20} />
        </button>
        {(automatic || held) && (
          <button
            disabled={held}
            className="secondary hold-next"
            aria-label={t.stay}
            onClick={() => {
              setHeld(true)
              g.countDown = false
              g.changed()
            }}
          >
            <b aria-hidden="true">{held ? <Icon name="tick" size={16} /> : seconds}</b>
            <span>{t.stay}</span>
          </button>
        )}
      </div>
    </div>
  )
}
