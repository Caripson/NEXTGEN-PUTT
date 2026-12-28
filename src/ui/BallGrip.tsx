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
  const direction = draw?.direction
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
          : Math.abs(direction.x) > 0.3
            ? -Math.sign(direction.x)
            : g.prefs.side === 'right'
              ? -1
              : 1
    x = clamp(p.x + side * (Math.max(25, p.radius) + 52), 43, p.width - 43) - p.x
    y = clamp(p.y - (direction.y < -0.5 ? -21 : 18), 25, p.height - 25) - p.y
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
            className="grip-scale"
            style={
              {
                '--travel': draw.travel + 'px',
                '--orb': Math.max(10, p.radius) * (1 + (0.11 * draw.travel) / draw.reach) + 'px',
                height: draw.reach,
                transform: 'rotate(' + Math.atan2(-direction.x, direction.y) + 'rad)',
              } as CSSProperties
            }
          >
            <i style={{ height: draw.travel }} />
            {draw.travel + Math.max(10, p.radius) + 8 < draw.reach && <b />}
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
              <circle cx="32" cy="32" r="3" fill="#fff9ed" stroke="#09243880" strokeWidth="1.5" />
            )}
          </svg>
          <b
            className="grip-value"
            style={{ left: 'calc(50% + ' + x + 'px)', top: 'calc(50% + ' + y + 'px)' }}
          >
            {pct ? label : g.lang.cancel}
          </b>
        </>
      )}
    </div>
  )
}
