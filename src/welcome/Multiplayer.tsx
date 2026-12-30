import { Avatar } from '../ui/Avatar'
import { Icon } from '../ui/Icon'
import type { Language } from '../lang/en'
import { photo, play } from './shared'
import type { WelcomeText } from './content/sv'

export function Multiplayer({ t, game }: { t: WelcomeText; game: Language }) {
  return (
    <section className="multiplayer-guide" id="multiplayer" aria-labelledby="multiplayer-title">
      <div className="wrap">
        <div className="online-photo" aria-hidden="true">
          <img
            src={photo('madeira')}
            alt=""
            loading="lazy"
            decoding="async"
            width="1280"
            height="854"
          />
          <div>
            <Avatar id={0} size={90} />
            <b>VS</b>
            <Avatar id={1} size={90} />
          </div>
        </div>
        <div className="copy">
          <div className="overline">
            <Icon name="globe" size={20} />
            {game.online.heading}
          </div>
          <h2 id="multiplayer-title">{t.onlineTitle}</h2>
          <p>{t.onlineIntro}</p>
          <h3>
            <Icon name="players" size={22} />
            {game.online.room} · 2–8
          </h3>
          <p>{t.onlineFriends}</p>
          <h3>
            <Icon name="shuffle" size={22} />
            {game.online.match}
          </h3>
          <p>{t.onlineDuel}</p>
          <a className="action" href={play + '?online'}>
            {game.online.title}
            <Icon name="arrow" />
          </a>
        </div>
      </div>
    </section>
  )
}
