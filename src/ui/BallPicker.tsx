import { useEffect, useRef } from 'react'
import { type Game } from '../game'
import { colors, patterns, type Style } from '../rules/styles'
import { spherePreview } from '../render/preview'
import { Icon } from './Icon'
import { Modal } from './Modal'
import type { Player } from '../rules/match'
export function MiniBall({ player }: { player: Style }) {
  return (
    <i
      aria-hidden="true"
      className={'mini-ball ' + player.pattern}
      style={{ backgroundColor: player.color }}
    />
  )
}
function Spin({ style, reduced }: { style: Style; reduced: boolean }) {
  const node = useRef<HTMLCanvasElement>(null)
  const viewer = useRef<ReturnType<typeof spherePreview> | undefined>(undefined)
  useEffect(() => {
    viewer.current = spherePreview(node.current!, reduced)
    return () => viewer.current?.dispose()
  }, [reduced])
  useEffect(() => {
    viewer.current?.change(style)
  }, [style, reduced])
  return <canvas tabIndex={0} aria-label="3D" ref={node} className="ball-preview" />
}
export function BallPicker({
  g,
  player,
  onChange,
  onClose,
}: {
  g: Game
  player: Player
  onChange: (style: Partial<Style>) => void
  onClose: () => void
}) {
  const t = g.lang
  return (
    <Modal label={t.pickBall} dismiss={onClose}>
      <section className="panel customize">
        <header className="panel-heading">
          <h2>{player.name}</h2>
          <button className="round secondary" data-initial-focus aria-label={t.close} onClick={onClose}>
            <Icon name="close" />
          </button>
        </header>
        <Spin style={player} reduced={g.prefs.reduced} />
        <small>{t.sameBall}</small>
        <h3>{t.color}</h3>
        <div className="ball-choices">
          {colors.map((color, i) => (
            <button
              key={color}
              title={t.colorNames[i]}
              aria-label={t.colorNames[i]}
              aria-pressed={player.color === color}
              onClick={() => onChange({ color })}
            >
              <MiniBall player={{ color, pattern: 'classic' }} />
            </button>
          ))}
        </div>
        <h3>{t.pattern}</h3>
        <div className="ball-choices">
          {patterns.map((pattern, i) => (
            <button
              key={pattern}
              title={t.patterns[i]}
              aria-label={t.patterns[i]}
              aria-pressed={player.pattern === pattern}
              onClick={() => onChange({ pattern })}
            >
              <MiniBall player={{ pattern, color: player.color }} />
            </button>
          ))}
        </div>
        <button className="primary" onClick={onClose}>
          {t.done}
        </button>
      </section>
    </Modal>
  )
}
