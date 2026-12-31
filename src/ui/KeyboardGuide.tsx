import { supportsFullscreen } from '../input/display'
import type { Game } from '../game'

export function KeyboardGuide({ g, inline = false }: { g: Game; inline?: boolean }) {
  const t = g.lang.shortcuts
  const entries = [
    ['Tab · ⇧ Tab', t.tab],
    ['← →', t.aim],
    ['↑ ↓', t.power],
    ['0 – 9', t.presets],
    ['Enter', t.shoot],
    [t.space, t.charge],
    ['Esc · P', t.pause],
    ['C · R', t.camera],
    ['Q E · W S · + −', t.view],
    ['F · M · ?', t.extra],
    ...(supportsFullscreen() ? [['Alt + Enter', g.lang.fullscreen]] : []),
    ['⌘ / Ctrl K', t.studio],
    ['N · R · Enter', t.place],
  ]
  return (
    <section className="key-guide">
      {!inline && <h2>{t.title}</h2>}
      <dl>
        {entries.map(([key, text]) => (
          <div key={key}>
            <dt>
              <kbd>{key}</kbd>
            </dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
