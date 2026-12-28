import { useEffect, useRef, useState } from 'react'
import { bonuses, bonusHole, type Bonus } from '../bonus'
import { placeName } from '../course/catalog'
import { MAX_HOLES } from '../course/format'
import { playable } from '../course/validate'
import { copyOf } from '../editor/draft'
import type { Game } from '../game'
import { classic } from '../rules/styles'
import { Icon } from './Icon'
import './examples.css'

const images = import.meta.glob<string>('../welcome/pictures/bonus-*.webp', {
  import: 'default',
  query: '?url&no-inline',
  eager: true,
})

export const bonusPhoto = (slug: string) => images['../welcome/pictures/bonus-' + slug + '.webp']
type Action = 'edit' | 'play' | 'match' | 'share'
type Props = { g: Game; order: Bonus[]; setOrder: (items: Bonus[]) => void }

/** Browsing reads only the build manifest and the visible thumbnails. Use
 * independent snapshots so even a contributor reusing a tour ID cannot
 * change a player's originals, saved drafts or automatic progression. */
export function Examples({ g, order, setOrder }: Props) {
  const t = g.lang
  const inFlight = useRef<AbortController | null>(null)
  const [pending, setPending] = useState(false)
  const [retry, setRetry] = useState(false)
  useEffect(
    () => () => {
      inFlight.current?.abort()
    },
    [],
  )
  const par = order.reduce((n, h) => n + h.par, 0)
  const count = order.length + ' ' + (order.length === 1 ? t.hole.toLowerCase() : t.sampleMany)
  function select(selection: Bonus[]) {
    setOrder(selection)
    setRetry(false)
  }

  async function accept(list: Bonus[], action: Action) {
    if (inFlight.current || !list.length || g.loading) return
    const load = new AbortController()
    inFlight.current = load
    setPending(true)
    setRetry(false)
    try {
      const courses = await Promise.all(
        list.map(async (entry) => {
          const hole = await bonusHole(entry.slug, load.signal)
          if (!hole || !playable(hole)) throw Error('Missing or incomplete example')
          return copyOf(hole, hole.name)
        }),
      )
      if (load.signal.aborted || g.screen !== 'library') return
      const first = courses[0]
      switch (action) {
        case 'edit':
          await g.edit({ hole: first })
          break
        case 'play':
          await g.start('quick', [first], [{ ...classic, name: t.player + ' 1' }])
          break
        case 'share':
          g.share(courses, courses.length === 1 ? first.name : t.sampleName)
          break
        case 'match':
          if (courses.length === 1) await g.configure(false, undefined, first)
          else await g.configure(false, courses)
      }
    } catch {
      if (!load.signal.aborted) {
        setRetry(true)
        load.abort()
      }
    } finally {
      inFlight.current = null
      setPending(false)
    }
  }

  return (
    <>
      <div className="library-grid example-grid" aria-busy={pending}>
        {bonuses.map((entry) => {
          const { name, slug, place, par } = entry
          const src = bonusPhoto(slug)
          const index = order.indexOf(entry)
          const chosen = index >= 0
          return (
            <article className={'tile example-tile' + (chosen ? ' chosen' : '')} key={slug}>
              <button
                className="sample-choice"
                disabled={pending || (!chosen && order.length >= MAX_HOLES)}
                aria-label={t.samplePick + ' ' + name}
                aria-pressed={chosen}
                aria-describedby={'sample-' + slug}
                onClick={() => select(chosen ? order.filter((h) => h !== entry) : [...order, entry])}
              >
                {src ? (
                  <img className="thumb" alt="" src={src} loading="lazy" decoding="async" />
                ) : (
                  <span className="new-thumb">
                    <Icon name="flag" size={36} />
                  </span>
                )}
                <span className="sample-index" aria-hidden="true">
                  {chosen ? index + 1 : <Icon name="plus" size={20} />}
                </span>
                <strong>{name}</strong>
                <small id={'sample-' + slug}>
                  {chosen && (
                    <span className="sr-only">
                      {t.hole} {index + 1}.{' '}
                    </span>
                  )}
                  {placeName(place, t.studioLocations)} · {t.par} {par}
                </small>
              </button>
              <div className="tile-actions">
                <button
                  disabled={pending}
                  className="secondary"
                  aria-label={t.editCopy + ' ' + name}
                  onClick={() => void accept([entry], 'edit')}
                >
                  <Icon name="studio" size={18} />
                  {t.editCopy}
                </button>
                <button
                  disabled={pending}
                  className="solid-icon"
                  aria-label={t.play + ' ' + name}
                  onClick={() => void accept([entry], 'play')}
                >
                  <Icon name="play" size={17} />
                </button>
              </div>
            </article>
          )
        })}
      </div>
      <footer className="sample-footer">
        <small role="status">
          {pending
            ? t.loading
            : retry
              ? t.sampleRetry
              : order.length
                ? count + ' · ' + t.par + ' ' + par
                : t.sampleNote}
        </small>
        {order.length > 0 ? (
          <div>
            <button
              className="secondary"
              disabled={pending}
              aria-label={t.sampleClear}
              title={t.sampleClear}
              onClick={() => select([])}
            >
              <Icon name="close" size={18} />
            </button>
            <button
              className="secondary"
              disabled={pending}
              aria-label={t.link.title}
              title={t.link.title}
              onClick={() => void accept(order, 'share')}
            >
              <Icon name="share" size={18} />
            </button>
            <button className="primary" disabled={pending} onClick={() => void accept(order, 'match')}>
              <Icon name="players" size={18} />
              {t.match}
            </button>
          </div>
        ) : (
          bonuses.length <= MAX_HOLES && (
            <button className="secondary" disabled={pending} onClick={() => select([...bonuses])}>
              {t.sampleAll}
            </button>
          )
        )}
      </footer>
    </>
  )
}
