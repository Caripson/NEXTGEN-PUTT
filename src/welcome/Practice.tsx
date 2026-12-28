import { useEffect, useRef, useState } from 'react'
import { CUP, R } from '../course/geometry'
import { clamp, offset } from '../course/model'
import { strengthColour } from '../input/pull'
import { HZ } from '../simulation/world'
import { Icon } from '../ui/Icon'
import { PracticeGrip, type PracticeDraw } from './PracticeGrip'
import { putt, position, lane } from './green'
import type { WelcomeText } from './content/sv'

const tee = position(lane.tee),
  cup = position(lane.cup)

export function Practice({ t, reduced }: { t: WelcomeText; reduced: boolean }) {
  const [angle, aim] = useState(4)
  const [power, charge] = useState(34)
  const [gesture, preview] = useState<PracticeDraw>()
  const draw = gesture?.power
  const heading = (turn: number) => clamp(Math.round(angle + turn), -28, 28)
  const direction = gesture ? heading(gesture.turn) : angle
  const [animating, roll] = useState(false)
  const [outcome, set] = useState<ReturnType<typeof putt>>()
  const [index, show] = useState(0)
  const handle = useRef(0)
  useEffect(() => () => cancelAnimationFrame(handle.current), [])
  function strike(strength = power, yaw = angle) {
    if (animating) return
    aim(yaw)
    charge(strength)
    const result = putt(yaw, strength)
    set(result)
    const end = result.frames.length - 1
    if (reduced) {
      show(end)
      return
    }
    const start = performance.now()
    roll(true)
    show(0)
    const play = (now: number) => {
      const elapsed = Math.max(0, now - start)
      const n = Math.min(end, Math.floor((elapsed * HZ) / 1000))
      show(n)
      if (n < end) handle.current = requestAnimationFrame(play)
      else roll(false)
    }
    handle.current = requestAnimationFrame(play)
  }
  function adjust() {
    if (animating) {
      cancelAnimationFrame(handle.current)
      roll(false)
    }
    set(undefined)
    show(0)
  }
  const ball =
    outcome?.frames[index] ??
    position(offset(lane.tee, direction, -0.47 * (draw ? (draw / 100) ** 0.72 : 0)))
  const amount = (draw ?? power) / 100
  const success = !!outcome && !animating && outcome.message === 'ace'
  return (
    <div className="lab" data-result={!animating ? outcome?.message : undefined}>
      <header>
        <span>
          <i />
          {t.practice}
        </span>
        <b>{t.distance}</b>
      </header>
      <div className="practice-field">
        <svg role="img" aria-label={t.diagram} viewBox="0 0 560 264">
          <defs>
            <linearGradient id="frame" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop stopColor="#f4cb82" />
              <stop offset=".31" stopColor="#ac6c36" />
              <stop offset=".94" stopColor="#ae693b" />
              <stop offset="1" stopColor="#683f2b" />
            </linearGradient>
            <pattern
              id="felt"
              width="110"
              height="100"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(22)"
            >
              <path d="M0 0H110V100H0Z" fill="#278766" />
              <path d="M0 0H55V100H0Z" fill="#2d926d" />
            </pattern>
            <radialGradient id="shine" cx=".28" cy=".2" r=".82">
              <stop stopColor="white" />
              <stop offset=".65" stopColor="#f5f4e8" />
              <stop offset="1" stopColor="#c3cfd5" />
            </radialGradient>
            <linearGradient id="light" x1="0" x2="1" y1="1" y2="0">
              <stop stopColor="#073846" stopOpacity=".54" />
              <stop offset="1" stopColor="#fce57b" stopOpacity=".16" />
            </linearGradient>
          </defs>
          <rect x="4" y="13" width="552" height="246" rx="14" fill="#052135" />
          <rect x="4" y="7" width="552" height="246" rx="14" fill="url(#frame)" />
          <rect x="16" y="20" width="528" height="220" rx="6" fill="#614023" />
          <rect x="20" y="28" width="520" height="208" rx="6" fill="url(#felt)" />
          <rect x="20" y="28" width="520" height="208" rx="6" fill="url(#light)" />
          <path d="M24 229V32H532" stroke="#09261d" strokeWidth="9" strokeOpacity=".24" fill="none" />
          {[29, 148, 280, 412, 531].map((x) => (
            <g key={x} fill="#865133">
              <circle cx={x} cy="14" r="2" />
              <circle cx={x} cy="246" r="2" />
            </g>
          ))}
          <circle cx={cup.x} cy={cup.y} r={100 * CUP} fill="#061e27" stroke="#ffeabe" strokeWidth="2" />
          <g transform={`translate(${cup.x} ${cup.y})`}>
            <path d="M0 0 18 42l22-8" stroke="#06272e" opacity=".24" strokeWidth="4" fill="none" />
            <path d="M1 0V-78" stroke="#fff4dd" strokeWidth="3" strokeLinecap="round" />
            <path d="M2-78C17-82 24-64 45-68C32-50 13-65 2-57Z" fill="#ff5c4c" />
          </g>
          {outcome ? (
            <polyline
              points={outcome.frames
                .slice(0, index + 1)
                .map(({ x, y }) => x + ',' + y)
                .join(' ')}
              fill="none"
              stroke="#fff8d8"
              strokeOpacity=".57"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray="1 9"
            />
          ) : (
            <g transform={`translate(${tee.x} ${tee.y}) rotate(${direction})`}>
              {Array.from({ length: 14 }, (_, i) => {
                const fill = clamp(amount * 14 - i, 0, 1)
                const hue = strengthColour((i + 0.5) / 14)
                const w = 5 + fill * 2.7
                const h = 5 + fill * (5 + i * 0.35)
                return (
                  <rect
                    key={i}
                    x={25 + i * 10 - w / 2}
                    y={-h / 2}
                    rx="3"
                    width={w}
                    height={h}
                    fill={fill ? hue : '#fffbea'}
                    stroke="#07263c"
                    strokeWidth="1.25"
                    opacity={0.55 + 0.45 * fill}
                  />
                )
              })}
            </g>
          )}
          {draw !== undefined && (
            <>
              <circle
                cx={tee.x}
                cy={tee.y}
                r="14"
                fill="#072436b5"
                stroke="#fff9ed"
                strokeWidth="1.5"
              />
              <line stroke="#ff7059" strokeWidth="5" x1={tee.x} y1={tee.y} x2={ball.x} y2={ball.y} />
            </>
          )}
          {!animating && outcome && (
            <circle
              cx={tee.x}
              cy={tee.y}
              r="17"
              fill="#fff9ed40"
              stroke="#fff9ed"
              strokeWidth="2"
              strokeDasharray="4 5"
            />
          )}
          <g transform={`translate(${ball.x} ${ball.y})`}>
            {!outcome && <circle r="20" stroke="#fff8e4" opacity=".59" strokeWidth="1.5" fill="none" />}
            <ellipse rx="9" ry="8" cx="4" cy="5" fill="#073b2c" opacity=".59" />
            <circle r={success ? R * 66 : R * 152} fill="url(#shine)" />
          </g>
        </svg>
        {!animating && (
          <PracticeGrip
            x={tee.x}
            y={tee.y}
            preview={preview}
            putt={({ power, turn }) => strike(power, heading(turn))}
            reset={adjust}
          />
        )}
        {draw !== undefined && <b className="lab-power">{draw}%</b>}
      </div>
      <div className="lab-sliders">
        <label>
          {t.aim}
          <b>
            {direction > 0 ? '+' : ''}
            {direction}°
          </b>
          <input
            type="range"
            min={-28}
            max={28}
            aria-label={t.aim}
            value={direction}
            onChange={(e) => {
              adjust()
              aim(e.currentTarget.valueAsNumber)
            }}
          />
        </label>
        <label>
          {t.power}
          <b>{draw ?? power}%</b>
          <input
            type="range"
            min={1}
            max={100}
            aria-label={t.power}
            value={draw === undefined ? power : Math.max(1, draw)}
            onChange={(e) => {
              adjust()
              charge(e.currentTarget.valueAsNumber)
            }}
          />
        </label>
      </div>
      <div className="lab-response">
        <p role="status">{animating ? t.rolling : outcome ? t[outcome.message] : t.practiceHint}</p>
        <button className="action" disabled={animating || draw !== undefined} onClick={() => strike()}>
          <Icon name={outcome ? 'refresh' : 'play'} size={16} />
          {outcome ? t.retry : t.shot}
        </button>
      </div>
    </div>
  )
}
