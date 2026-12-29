import { useLayoutEffect, useRef, type CSSProperties } from 'react'
import { clamp } from '../course/model'
import type { Game } from '../game'
import { powerBands } from '../input/pull'
import { Icon } from './Icon'
import './gesture.css'
import './grip.css'

// Give each of the 20 marks one colour, sampled at its midpoint like
// the guide on the green. Keep the leading mark continuously variable.
const levels = powerBands.map(({ to, colour }, i) => ({
  colour,
  start: i ? 5 * Math.round(20 * powerBands[i - 1].to) : 0,
  end: 5 * Math.round(20 * to),
}))
const rim = { cx: 32, cy: 32, r: 28, pathLength: 100 }

/** One screen-space hit area follows the actual ball, using CSS pixels at
 * every render scale. The charge is announced on the ball itself. */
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
  const keyboard = !!input?.charge.keyboard
  const p = draw?.grip ?? input?.ballPosition
  const pct = Math.round(g.power * 1000) / 10
  const delta = draw?.delta
  const length = delta ? Math.hypot(delta.x, delta.y) : 0
  const direction = length ? delta : draw?.direction
  const heading = g.heading.toFixed(1)
  const angled = !!draw?.angle
  const active = p && (keyboard || (draw && direction))
  let x = 0,
    y = 0
  if (active && p) {
    // Keep the number next to the original lie and out from under a thumb.
    const side =
      p.x < 114
        ? 1
        : p.width - p.x < 114
          ? -1
          : Math.abs(direction?.x ?? 0) > 0.3
            ? -Math.sign(direction?.x ?? 0)
            : g.prefs.side === 'right'
              ? -1
              : 1
    x = clamp(p.x + side * (Math.max(25, p.radius) + 52), 43, p.width - 43) - p.x
    // Slide between the tether and the meter when a diagonal pull sweeps
    // either one through the text. Do not swap sides under the pointer.
    const sweep = (delta?.x ?? 0) * side
    const lift = clamp(14 + sweep * 0.94, -36, 48)
    y = clamp(p.y - ((direction?.y ?? 0) < -0.5 ? -lift : lift), 35, p.height - 35) - p.y
  }
  return (
    <div
      ref={grip}
      hidden
      role={active ? 'meter' : undefined}
      aria-hidden={!active}
      aria-label={g.lang.power}
      aria-valuenow={active ? pct : undefined}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuetext={active ? label + ' · ' + heading + '°' : undefined}
      aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Enter Space"
      data-ball-pull=""
      className={
        'ball-grip' + (active ? ' drawn charging' : '') + (g.prefs.tips && !g.challenge ? ' learn' : '')
      }
    >
      {!active && !input?.charge.active && (
        <i className="grip-hint">
          <Icon name="down" size={17} />
        </i>
      )}
      {active && p && (
        <>
          {draw && direction && (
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
          )}
          <svg className="grip-gauge" viewBox="0 0 64 64" fill="none">
            <circle
              cx="32"
              cy="32"
              r="28"
              fill={keyboard || (draw?.travel ?? 0) > Math.max(18, p.radius) ? '#05263dcc' : 'none'}
              stroke="#092438ad"
              strokeWidth="7"
            />
            <g className="grip-levels" strokeWidth="6.2">
              <circle {...rim} stroke="#fff9ec78" />
              {levels.map(({ colour, start, end }) => (
                <circle
                  {...rim}
                  key={colour}
                  stroke={colour}
                  transform={'rotate(' + (start * 3.6 - 90) + ' 32 32)'}
                  strokeDasharray={clamp(pct - start, 0, end - start) + ' 100'}
                />
              ))}
              <circle
                {...rim}
                stroke="#082638"
                strokeWidth="7"
                strokeDasharray="1.1 3.9"
                transform="rotate(-91.98 32 32)"
              />
            </g>
            {keyboard ||
              ((draw?.travel ?? 0) > Math.max(18, p.radius) && (
                <path
                  className="grip-arrow"
                  d="M32 17L43 43L32 38L21 43Z"
                  fill="#fff9ed"
                  stroke="#fff9ed"
                  strokeLinejoin="round"
                  strokeWidth="1.5"
                />
              ))}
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
            {input?.charge.source === 'keys' && pct > 0 && <kbd>Enter ↵</kbd>}
          </div>
        </>
      )}
    </div>
  )
}
