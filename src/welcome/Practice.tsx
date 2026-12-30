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
  const [angle, aim] = useState(0)
  const [power, charge] = useState(34)
  const [gesture, preview] = useState<PracticeDraw>()
  const draw = gesture?.power
  // The practice mat shares the direction of the gameplay camera. A drag
  // has an absolute heading, independent of the last slider adjustment.
  const direction = gesture?.power ? gesture.turn : angle
  const [animating, roll] = useState(false)
  const [outcome, set] = useState<ReturnType<typeof putt>>()
  const [index, show] = useState(0)
  const handle = useRef(0)
  useEffect(() => () => cancelAnimationFrame(handle.current), [])
  function strike(strength = power, yaw = angle) {
    if (animating) return
    aim(+yaw.toFixed(1))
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
  const mark = outcome?.frames[index]?.mark ?? { x: 0, y: 0, up: 1 }
  const amount = (draw ?? power) / 100
  const lateral = Math.abs(Math.sin((direction * Math.PI) / 180))
  const gap = Math.min(10, (94 / (lateral || 0.001) - 25) / 13)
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
      <div className="practice-body">
        <div className="practice-field">
          <svg role="img" aria-label={t.diagram} viewBox="0 0 264 560">
            <defs>
              <pattern id="dimples" width="3" height="5" patternUnits="userSpaceOnUse">
                <g fill="#4a7180" opacity=".25">
                  <circle cx=".75" cy="1" r=".72" />
                  <circle cx="2.25" cy="3.5" r=".72" />
                </g>
              </pattern>
              <pattern id="grain" width="114" height="13" patternUnits="userSpaceOnUse">
                <path
                  d="M0 2Q36 0 65 3T114 2 M0 8Q24 9 44 8T114 8"
                  stroke="#351f13"
                  strokeOpacity=".22"
                  fill="none"
                />
                <path d="M0 11Q12 10 41 11T114 11" stroke="#ffedb4" strokeOpacity=".33" fill="none" />
              </pattern>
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
            <g transform="translate(0 560) rotate(-90)">
              <rect x="4" y="13" width="552" height="246" rx="14" fill="#052135" />
              <rect x="4" y="7" width="552" height="246" rx="14" fill="url(#frame)" />
              <rect x="4" y="7" width="552" height="246" rx="14" fill="url(#grain)" />
              <rect x="16" y="20" width="528" height="220" rx="6" fill="#614023" />
              <rect x="20" y="28" width="520" height="208" rx="6" fill="url(#felt)" />
              <rect x="20" y="28" width="520" height="208" rx="6" fill="url(#light)" />
              <path
                d="M24 229V32H532"
                stroke="#09261d"
                strokeWidth="9"
                strokeOpacity=".24"
                fill="none"
              />
              {[29, 148, 280, 412, 531].map((x) => (
                <g key={x} fill="#865133">
                  {[14, 246].map((y) => (
                    <g key={y} transform={`translate(${x} ${y})`}>
                      <circle r="3.1" fill="#6c3e24" />
                      <circle r="2.4" cy="-.5" fill="#efd591" />
                      <path d="M-1.6 .5L1.6-1.6" stroke="#77482e" />
                    </g>
                  ))}
                </g>
              ))}
            </g>
            {[180, 280, 380, 480].map((y) => (
              <path
                key={y}
                d={`M30 ${y}h10 M224 ${y}h10`}
                stroke="#fff9ed"
                strokeOpacity=".62"
                strokeWidth="2.8"
              />
            ))}
            <circle cx={cup.x} cy={cup.y + 2} r={100 * CUP + 3} fill="#03243b75" />
            <circle
              cx={cup.x}
              cy={cup.y}
              r={100 * CUP}
              fill="#061e27"
              stroke="#ffeabe"
              strokeWidth="2"
            />
            <g transform={`translate(${cup.x} ${cup.y})`}>
              <path d="M0 0 18 42l22-8" stroke="#06272e" opacity=".24" strokeWidth="4" fill="none" />
              <path d="M1 0V-60" stroke="#fff4dd" strokeWidth="3" strokeLinecap="round" />
              <path d="M2-60C17-64 24-46 45-50C32-32 13-47 2-39Z" fill="#ff5c4c" />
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
              <g transform={`translate(${tee.x} ${tee.y}) rotate(${direction - 90})`}>
                {Array.from({ length: 14 }, (_, i) => {
                  const fill = clamp(amount * 14 - i, 0, 1)
                  const hue = strengthColour((i + 0.5) / 14)
                  const tip = 25 + i * gap
                  const edge = Math.min(7.5, gap * 0.83)
                  return fill ? (
                    <path
                      key={i}
                      d={`M${tip - edge * 0.45} -7 L${tip + edge * 0.32} 0 L${tip - edge * 0.45} 7`}
                      stroke={hue}
                      fill="none"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={Math.min(3.7, gap * 0.46)}
                      opacity={0.32 + 0.58 * fill}
                    />
                  ) : i % 2 === 0 ? (
                    <circle key={i} cx={tip} cy="0" r="1.7" fill="#eafff3" opacity=".39" />
                  ) : null
                })}
              </g>
            )}
            {draw !== undefined && (
              <g className="practice-lie" transform={`translate(${tee.x} ${tee.y})`}>
                <circle r={R * 152} fill="url(#shine)" />
                <circle r={R * 144} fill="url(#dimples)" />
                <circle r="16" stroke="#90ffee" strokeOpacity=".73" strokeWidth="1.5" fill="none" />
              </g>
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
            <g className="practice-draw" transform={`translate(${ball.x} ${ball.y})`}>
              <g className="practice-ball">
                {!outcome && (
                  <circle r="20" stroke="#fff8e4" opacity=".59" strokeWidth="1.5" fill="none" />
                )}
                <circle r="9" cx="1.8" cy="2.2" fill="#073b2c" opacity=".62" />
                <circle r={success ? R * 66 : R * 152} fill="url(#shine)" />
                {!success && <circle r={R * 144} fill="url(#dimples)" />}
                {!success && (
                  <circle
                    cx={7 * mark.x}
                    cy={7 * mark.y}
                    r={1.7 * Math.sqrt(Math.abs(mark.up))}
                    fill={mark.up > 0 ? '#162f46' : '#db3a2f'}
                  />
                )}
              </g>
            </g>
          </svg>
          {!animating && (
            <PracticeGrip
              x={tee.x}
              y={tee.y}
              preview={preview}
              putt={({ power, turn }) => strike(power, turn)}
              reset={adjust}
            />
          )}
          {draw !== undefined && <b className="lab-power">{draw}%</b>}
        </div>
        <div className="practice-settings">
          <div className="lab-sliders">
            <label>
              {t.aim}
              <b>
                {direction > 0 ? '+' : ''}
                {+direction.toFixed(1)}°
              </b>
              <input
                type="range"
                min={-90}
                max={90}
                step={0.1}
                aria-label={t.aim}
                value={+direction.toFixed(1)}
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
            <button
              className="action"
              disabled={animating || draw !== undefined}
              onClick={() => strike()}
            >
              <Icon name={outcome ? 'refresh' : 'play'} size={16} />
              {outcome ? t.retry : t.shot}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
