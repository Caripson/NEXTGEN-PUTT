import { useEffect, useRef, useState } from 'react'
import { fetchRound } from '../course/catalog'
import { starterRounds, type StarterRound } from '../course/rounds'
import { Arranger } from '../editor/arranger'
import type { Game } from '../game'
import { Icon } from './Icon'
import { Plan } from './Plan'
import { bonusPhoto } from './Examples'
import './round-shelf.css'

export function RoundShelf({ g }: { g: Game }) {
  const t = g.lang
  const [active, setActive] = useState<StarterRound>()
  const [error, setError] = useState<StarterRound>()
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  const open = async (entry: StarterRound, edit: boolean) => {
    if (request.current || g.loading) return
    const c = new AbortController()
    request.current = c
    setActive(entry)
    setError(undefined)
    try {
      const data = await fetchRound(entry, c.signal)
      if (c.signal.aborted || g.screen !== 'library' || g.arrangement || g.loading) return
      if (edit) g.arrange(new Arranger(data.name, { ...data, id: entry.slug }))
      else await g.configure(false, data.holes, undefined, data.name)
    } catch {
      if (!c.signal.aborted) setError(entry)
    } finally {
      if (!c.signal.aborted) {
        request.current = null
        setActive(undefined)
      }
    }
  }
  const photo = bonusPhoto('norrskensbukten')
  return (
    <div className="round-shelf">
      {starterRounds.map((entry) => {
        const grand = entry.slug === 'grand-tour'
        const expedition = entry.slug === 'expedition'
        const coast = entry.slug === 'kust-till-kust'
        const { name } = entry
        return (
          <article className="round-sample" key={entry.slug} aria-busy={active === entry}>
            <div className="round-pictures" aria-hidden="true">
              <Plan
                cover={grand ? 'krabi' : expedition ? 'sun-vault' : coast ? 'tylosand' : 'stockholm'}
              />
              <Plan
                cover={grand ? 'aurora-pass' : expedition ? 'jade-hollow' : coast ? 'krabi' : 'kyoto'}
              />
              {coast && photo ? (
                <img alt="" className="thumb" src={photo} loading="lazy" />
              ) : (
                <Plan
                  cover={
                    grand ? 'sugarloaf' : expedition ? 'neon-cascade' : coast ? 'vik' : 'singapore'
                  }
                />
              )}
            </div>
            <div className="round-description">
              <strong>{name}</strong>
              <span>
                {entry.count} {t.sampleMany} · {t.par} {entry.par}
              </span>
            </div>
            <p>
              {grand
                ? t.expedition.both
                : expedition
                  ? t.expedition.intro
                  : coast
                    ? t.arrange.coast
                    : t.arrange.tour}
            </p>
            {entry === error && <small role="alert">{t.loadError}</small>}
            <div className="round-options">
              <button
                className="secondary"
                disabled={!!active}
                aria-label={t.editCopy + ' ' + name}
                onClick={() => void open(entry, true)}
              >
                <Icon name="pencil" size={17} />
                {t.editCopy}
              </button>
              <button
                className="open-round"
                disabled={!!active}
                aria-label={t.play + ' ' + name}
                onClick={() => void open(entry, false)}
              >
                <Icon name="play" size={16} />
                {entry === active ? t.loading : t.play}
              </button>
            </div>
          </article>
        )
      })}
    </div>
  )
}
