import { useState } from 'react'
import { expeditions, placeName } from '../course/catalog'
import { expeditionIds, tourPlaces } from '../course/model'
import { Icon } from '../ui/Icon'
import { photo, play } from './shared'
import type { Language } from '../lang/en'
import type { WelcomeText } from './content/sv'
import './expedition.css'

export function Expedition({ t, game }: { t: WelcomeText; game: Language }) {
  const [index, show] = useState(0)
  const [map, toggleMap] = useState(false)
  const id = expeditionIds[index]
  const info = expeditions[id]
  const e = game.expedition
  const location = placeName(info.place, game.studioLocations)
  return (
    <section id="expedition" className="voyage" aria-labelledby="expedition-title">
      <div className="wrap">
        <div className="voyage-copy">
          <div className="overline">
            <Icon name="peaks" size={22} />
            {t.challenge}
          </div>
          <h2 id="expedition-title">{e.name}</h2>
          <p>{t.journey}</p>
          <a className="action" href={play + '?expedition'}>
            <Icon name="play" size={18} />
            {e.start}
          </a>
          <a className="voyage-grand" href={play + '?tour=grand-tour'}>
            <Icon name="trophy" size={18} />
            <strong>{e.full}</strong>
            <span>Grand Tour · {t.par} 72</span>
          </a>
          <a
            className="voyage-file"
            href={import.meta.env.BASE_URL + 'examples/expedition.ngputt.json'}
            download
          >
            <Icon name="download" size={17} />
            {t.downloadRound}
            <span className="sr-only"> · Expedition</span>
          </a>
        </div>
        <div className="voyage-view">
          <div className={map ? 'voyage-window aerial' : 'voyage-window'}>
            <img
              loading="lazy"
              decoding="async"
              key={id + String(map)}
              src={photo(id + (map ? '-plan' : ''))}
              alt={(map ? e.courseMap : t.photo) + ' · ' + location}
              width={1536}
              height={912}
            />
            <button type="button" className="voyage-view-switch" onClick={() => toggleMap(!map)}>
              <Icon name={map ? 'play' : 'flag'} size={16} />
              {map ? e.teeView : e.courseMap}
            </button>
            <div className="voyage-pin" aria-live="polite" aria-atomic="true">
              <div>
                <small>
                  {location} · {t.par} {info.par} · ≈ {info.metres} m
                </small>
                <h3>{info.name}</h3>
              </div>
            </div>
          </div>
          <div className="voyage-tabs" role="group" aria-label={game.choose}>
            {expeditionIds.map((key, i) => (
              <button
                type="button"
                key={key}
                aria-label={expeditions[key].name}
                aria-pressed={i === index}
                onClick={() => show(i)}
                onKeyDown={(event) => {
                  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
                  event.preventDefault()
                  const n = expeditionIds.length
                  const next =
                    event.key === 'Home'
                      ? 0
                      : event.key === 'End'
                        ? n - 1
                        : (i + (event.key === 'ArrowRight' ? 1 : -1) + n) % n
                  show(next)
                  event.currentTarget.parentElement?.querySelectorAll('button')[next]?.focus()
                }}
              >
                <span>{i + tourPlaces.length + 1}</span>
                <b>{expeditions[key].name}</b>
              </button>
            ))}
          </div>
          <div className="voyage-hint">
            <p>{e.hints[id]}</p>
            <div>
              <a href={play + '?match=' + id} aria-label={t.tryOne + ' · ' + info.name}>
                {t.tryOne}
                <Icon name="arrow" size={17} />
              </a>
              <a href={play + '?studio=' + id} aria-label={t.editScene + ' · ' + info.name}>
                <Icon name="pencil" size={17} />
                {t.editScene}
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
