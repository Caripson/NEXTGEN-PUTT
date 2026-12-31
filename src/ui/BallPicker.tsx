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
      data-dark={player.color === colors[7] || undefined}
      style={{ backgroundColor: player.color }}
    />
  )
}
export function BallPreview({
  style: { color, pattern, avatar },
  reduced,
  thumbnail = false,
  label = '3D',
}: {
  style: Style
  reduced: boolean
  thumbnail?: boolean
  label?: string
}) {
  const node = useRef<HTMLCanvasElement>(null)
  const viewer = useRef<ReturnType<typeof spherePreview> | undefined>(undefined)
  useEffect(() => {
    viewer.current = spherePreview(node.current!, reduced, thumbnail)
    return () => viewer.current?.dispose()
  }, [reduced, thumbnail])
  useEffect(() => {
    viewer.current?.change({ color, pattern, avatar })
  }, [color, pattern, avatar, reduced, thumbnail])
  return thumbnail ? (
    <canvas ref={node} aria-hidden="true" />
  ) : (
    <canvas tabIndex={0} aria-label={label} ref={node} className="ball-preview" />
  )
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
  const printed = player.avatar !== undefined
  return (
    <Modal label={t.pickBall} dismiss={onClose}>
      <section className={printed ? 'panel club-ball-picker' : 'panel customize'}>
        <div className="panel-heading">
          <h2>{printed ? t.pickBall : player.name}</h2>
          <button className="round secondary" data-initial-focus aria-label={t.close} onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        <BallPreview
          style={player}
          reduced={printed || g.prefs.reduced}
          label={printed ? t.online.rotateBall : undefined}
        />
        <small>{printed ? t.online.rotateBall : t.sameBall}</small>
        {printed ? (
          <h3 aria-live="polite">{t.colorNames[colors.indexOf(player.color)]}</h3>
        ) : (
          <h3>{t.color}</h3>
        )}
        <div className="ball-choices" role="group" aria-label={t.color}>
          {colors.map((color, i) => (
            <button
              key={color}
              title={t.colorNames[i]}
              aria-label={t.colorNames[i]}
              aria-pressed={player.color === color}
              onClick={() => onChange({ color })}
            >
              <MiniBall player={{ color, pattern: printed && i > 0 ? 'stripe' : 'classic' }} />
            </button>
          ))}
        </div>
        {!printed && (
          <>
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
          </>
        )}
        <button className="primary" onClick={onClose}>
          {t.done}
        </button>
      </section>
    </Modal>
  )
}
