import { useLayoutEffect, useRef, type CSSProperties } from 'react'
import { clamp } from '../course/model'
import type { Game } from '../game'
import { Icon } from './Icon'
import './gesture.css'
import './grip.css'

/** One screen-space hit area follows the actual ball, using CSS pixels at
 * every render scale. The regular slider exposes the same value to AT. */
export function BallGrip({ g, label }: { g: Game; label: string }) {
  const grip = useRef<HTMLDivElement>(null)
  const input = g.input
  useLayoutEffect(() => {
    if (!input) return
    input.grip = grip.current
    return () => {
      input.grip = null
    }
  }, [input])
  const draw = input?.charge.pull
  const p = draw?.grip
  const pct = Math.round(g.power * 1000) / 10
  const delta = draw?.delta
  const length = delta ? Math.hypot(delta.x, delta.y) : 0
  const direction = length ? delta : draw?.direction
  const heading = g.heading.toFixed(1)
  const angled = !!draw?.angle
  const active = draw && p && direction
  let x = 0,
    y = 0
  if (active) {
    // Keep the number next to the original lie and out from under a thumb.
    const side =
      p.x < 114
        ? 1
        : p.width - p.x < 114
          ? -1
          : Math.abs(draw.direction.x) > 0.3
            ? -Math.sign(draw.direction.x)
            : g.prefs.side === 'right'
              ? -1
              : 1
    x = clamp(p.x + side * (Math.max(25, p.radius) + 52), 43, p.width - 43) - p.x
    // Slide between the tether and the meter when a diagonal pull sweeps
    // either one through the text. Do not swap sides under the pointer.
    const sweep = (delta?.x ?? 0) * side
    const lift = clamp(14 + sweep * 0.94, -36, 48)
    y = clamp(p.y - (draw.direction.y < -0.5 ? -lift : lift), 35, p.height - 35) - p.y
  }
  return (
    <div
      ref={grip}
      hidden
      aria-hidden="true"
      data-ball-pull=""
      className={
        'ball-grip' + (active ? ' drawn' : '') + (g.prefs.tips && !g.challenge ? ' learn' : '')
      }
    >
      {!active && !input?.charge.active && (
        <i className="grip-hint">
          <Icon name="down" size={17} />
        </i>
      )}
      {active && (
        <>
          <div
            className={'grip-scale' + (angled ? ' steering' : '')}
            style={
              {
                '--travel': length + 'px',
                '--orb': Math.max(10, p.radius) * (1 + (0.11 * draw.travel) / draw.reach) + 'px',
                height: draw.reach,
                transform: 'rotate(' + Math.atan2(-direction.x, direction.y) + 'rad)',
              } as CSSProperties
            }
          >
            <i style={{ height: length }} />
            {!angled && draw.travel + Math.max(10, p.radius) + 8 < draw.reach && <b />}
            {draw.travel > 0 && <em />}
          </div>
          <svg className="grip-gauge" viewBox="0 0 64 64" fill="none">
            <circle
              cx="32"
              cy="32"
              r="28"
              fill={draw.travel > Math.max(18, p.radius) ? '#05263dcc' : 'none'}
              stroke="#092438ad"
              strokeWidth="7"
            />
            <circle cx="32" cy="32" r="28" stroke="#fff9edab" strokeWidth="2" />
            <circle
              cx="32"
              cy="32"
              r="28"
              pathLength="100"
              strokeDasharray={pct + ' 100'}
              stroke={pct ? '#ff7059' : 'transparent'}
              strokeWidth="5"
              strokeLinecap="round"
              transform="rotate(-90 32 32)"
            />
            {draw.travel > Math.max(18, p.radius) && (
              <path
                className="grip-arrow"
                d="M32 17L43 43L32 38L21 43Z"
                fill="#fff9ed"
                stroke="#fff9ed"
                strokeLinejoin="round"
                strokeWidth="1.5"
              />
            )}
          </svg>
          <div
            className="grip-label"
            style={{ left: 'calc(50% + ' + x + 'px)', top: 'calc(50% + ' + y + 'px)' }}
          >
            <b className="grip-value">{pct ? label : g.lang.cancel}</b>
            {pct > 0 && (
              <span className="grip-heading">
                {g.prefs.language === 'sv' ? heading.replace('.', ',') : heading}°
              </span>
            )}
          </div>
        </>
      )}
    </div>
  )
}
