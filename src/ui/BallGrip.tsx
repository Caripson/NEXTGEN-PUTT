import { useLayoutEffect, useRef, type CSSProperties } from 'react'
import { clamp } from '../course/model'
import type { Game } from '../game'
import { powerBands, readout } from '../input/pull'
import { centre, type swingAt } from '../input/pendulum'
import { Icon } from './Icon'
import './gesture.css'
import './grip.css'

/** The needle and the actual shot read the same phase. The centre
 * zone holds a straight putt for several consecutive animation frames. */
function Timing({ swing }: { swing: ReturnType<typeof swingAt> }) {
  const x = 47 * swing.phase
  const y = 10 + 13 * swing.phase * swing.phase
  return (
    <svg
      className="timing-window"
      aria-hidden="true"
      viewBox="-55 0 110 34"
      data-phase={swing.phase}
      data-degrees={swing.degrees}
      data-centred={swing.centred}
    >
      <path
        d="M-47 23 Q0 -3 47 23"
        stroke="#90b4c8"
        opacity=".8"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d={`M-${centre * 47} 10.47 Q0 9.53 ${centre * 47} 10.47`}
        stroke="#61f7c9"
        strokeWidth="9"
        strokeLinecap="butt"
        fill="none"
      />
      <path d="M-3 23L0 19L3 23Z" fill="#68fbd4" />
      <g transform={`translate(${x},${y}) rotate(${26 * swing.phase})`}>
        <rect
          x="-3.2"
          y="-8"
          width="6.4"
          height="16"
          stroke="#051e32"
          strokeWidth="1.5"
          rx="3"
          fill={swing.centred ? '#fff' : '#ffe1a0'}
        />
      </g>
    </svg>
  )
}
// Use the same thresholds as the power marks out on the green.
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
  const heading = g.headingText
  const swing = input?.charge.swing
  const active = p && (keyboard || (draw && direction))
  const { x, y } = active && p ? readout(p, g.prefs.side, !!swing, delta) : { x: 0, y: 0 }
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
              className="grip-scale"
              style={
                {
                  '--travel': length + 'px',
                  '--orb': draw.radius + 'px',
                  '--upright': Math.atan2(direction.x, direction.y) + 'rad',
                  height: draw.reach,
                  transform: 'rotate(' + Math.atan2(-direction.x, direction.y) + 'rad)',
                } as CSSProperties
              }
            >
              {draw.travel > 0 && <em />}
            </div>
          )}
          <svg className="grip-gauge" viewBox="0 0 64 64" fill="none">
            <circle cx="32" cy="32" r="28" stroke="#09243894" strokeWidth="4.3" />
            <g className="grip-levels" strokeWidth="2.9">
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
                strokeWidth="4.5"
                strokeDasharray="0.7 24.3"
                transform="rotate(-91.98 32 32)"
              />
            </g>
            <path
              className="grip-arrow"
              d="M24 1L32 -6L40 1L32 -1Z"
              fill="#f1fff8"
              stroke="#08283f"
              strokeLinejoin="round"
              strokeWidth="1.15"
            />
          </svg>
          <div
            className="grip-label"
            style={{ left: 'calc(50% + ' + x + 'px)', top: 'calc(50% + ' + y + 'px)' }}
          >
            {swing && <Timing swing={swing} />}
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
