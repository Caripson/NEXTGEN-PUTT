import { useState } from 'react'
import { places } from '../course/model'
import { placeName } from '../course/catalog'
import type { Game } from '../game'
import { Icon } from './Icon'
import { Modal } from './Modal'
import { SelectField } from './Fields'

const covers = import.meta.glob<string>('./landscapes/*.webp', {
  query: '?url&no-inline',
  import: 'default',
  eager: true,
})
export const landscapeCover = (key: string) => covers['./landscapes/' + key + '.webp']

/** The gallery uses small captures of the same lane in each setting. Only
 * choosing a location imports the corresponding 3D module and its maps. */
export function Landscapes({ g }: { g: Game }) {
  const [open, show] = useState(false)
  const t = g.lang,
    d = g.studio!.d,
    selected = d.hole.conditions.place
  const choose = (place: typeof selected) => {
    show(false)
    if (place !== selected) d.conditions({ place })
  }
  return (
    <>
      <button className="landscape-pick" aria-haspopup="dialog" onClick={() => show(true)}>
        <img alt="" src={landscapeCover(selected)} decoding="async" />
        <span>
          <Icon name="scene" size={18} />
          {t.pickLocation}
        </span>
      </button>
      <SelectField
        name={t.place}
        options={places}
        labels={places.map((key) => placeName(key, t.studioLocations))}
        value={selected}
        change={choose}
      />
      {open && (
        <Modal label={t.pickLocation} dismiss={() => show(false)}>
          <section className="panel landscapes">
            <header>
              <div>
                <small>Course Studio</small>
                <h2>{t.pickLocation}</h2>
              </div>
              <button
                className="round secondary"
                data-initial-focus
                aria-label={t.close}
                onClick={() => show(false)}
              >
                <Icon name="close" />
              </button>
            </header>
            <div className="landscape-list">
              {places.map((key) => (
                <button
                  type="button"
                  key={key}
                  onClick={() => choose(key)}
                  aria-pressed={key === selected}
                >
                  <img
                    alt=""
                    src={landscapeCover(key)}
                    width="496"
                    height="279"
                    decoding="async"
                    loading="lazy"
                  />
                  <span>
                    {placeName(key, t.studioLocations)}
                    {key === selected && <Icon name="tick" size={17} />}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </Modal>
      )}
    </>
  )
}
