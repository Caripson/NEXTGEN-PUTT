import { bonuses } from '../bonus'
import { Icon } from '../ui/Icon'
import { play, photo } from './shared'
import type { WelcomeText } from './content/sv'

/** One regular Studio export is sufficient. The optional card can be
 * rendered later from the same file with npm run postcards. */
export function BonusHoles({ t }: { t: WelcomeText }) {
  if (!bonuses.length) return null
  return (
    <section className="bonus" id="bonus" aria-labelledby="bonus-heading">
      <h3 id="bonus-heading">{t.bonus}</h3>
      <p>{t.bonusInfo}</p>
      <div className="bonus-grid">
        {bonuses.map(({ slug, name, par, count, url }) => {
          const image = photo('bonus-' + slug)
          return (
            <article key={slug}>
              <a className="extra-play" href={play + '?match=' + slug}>
                <span className="sr-only">{t.bonusPlay} · </span>
                <span className="extra-photo">
                  {image ? (
                    <img alt="" loading="lazy" src={image} width="496" height="279" />
                  ) : (
                    <Icon name="flag" size={40} />
                  )}
                  <i>
                    <Icon name="play" size={18} />
                  </i>
                </span>
                <b>{name}</b>
                <span>
                  {t.par} {par} · {count} {t.available}
                </span>
              </a>
              <div>
                <a aria-label={t.editScene + ' · ' + name} href={play + '?studio=' + slug}>
                  <Icon name="pencil" size={16} />
                  {t.editScene}
                </a>
                <a aria-label={t.getFile + ' · ' + name} title={t.getFile} href={url} download>
                  <Icon name="download" size={19} />
                </a>
              </div>
            </article>
          )
        })}
        {bonuses.length > 1 && (
          <a className="bonus-round" href={play + '?studio=examples'}>
            <Icon name="list" size={27} />
            <b>{t.bonusRound}</b>
            <Icon name="arrow" size={19} />
          </a>
        )}
      </div>
    </section>
  )
}
