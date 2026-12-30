/** Original course mascots, drawn in the same 100-unit circle so the
 * portraits also work at the size of the on-course turn marker. */
const ink = '#102b41'
const snow = '#fff7df'
const skies = [
  '#7fe4d2',
  '#ffcf69',
  '#98e4fa',
  '#f89c8d',
  '#bdaafa',
  '#ffbb77',
  '#77cbe3',
  '#a6df9e',
  '#f997ae',
  '#85dce7',
]
function Eyes({ x = 15, y = 49 }: { x?: number; y?: number }) {
  return (
    <>
      {[-x, x].map((dx) => (
        <g key={dx} transform={`translate(${50 + dx} ${y})`}>
          <ellipse rx="4.3" ry="5.6" fill={ink} />
          <circle cx="-1" cy="-2" r="1.55" fill="white" />
        </g>
      ))}
    </>
  )
}
function Visor({ color, tilt = -8 }: { color: string; tilt?: number }) {
  return (
    <g transform={`rotate(${tilt} 50 32)`}>
      <path d="M22 30C23 5 77 5 78 30L67 34H35Z" fill={color} />
      <path d="M44 12Q30 19 32 29L24 30Q25 16 44 12" fill="white" opacity=".24" />
      <path d="M21 30Q49 22 80 29L89 36Q77 39 61 36Q37 33 21 38Z" fill={ink} opacity=".35" />
      <path d="M21 28Q49 20 80 27L89 34Q77 37 61 34Q37 31 21 36Z" fill={color} />
      <path d="M49 24V14l10 3-10 3" stroke={snow} fill={snow} strokeWidth="2" />
      <path d="M23 34Q45 28 69 33L86 34" stroke="white" opacity=".64" fill="none" strokeWidth="2" />
    </g>
  )
}
function Snout({ color = snow }: { color?: string }) {
  return (
    <>
      <ellipse cx="50" cy="65" rx="19" ry="13" fill={color} />
      <path d="M43 58Q50 55 57 58Q59 62 50 66Q41 62 43 58" fill={ink} />
      <path
        d="M50 64v3m-8 1q4 5 8-1 4 6 8 1"
        stroke={ink}
        fill="none"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </>
  )
}
function Portrait({ id }: { id: number }) {
  switch (id) {
    case 0:
      return (
        <>
          <path d="M15 83Q11 17 49 17T87 84Z" fill={ink} />
          <path d="M50 43Q66 26 76 43Q89 71 50 83Q11 71 24 43Q34 26 50 43" fill={snow} />
          <Eyes x={14} y={50} />
          <path d="M39 59Q50 46 65 61L51 75Z" fill="#ff684d" />
          <path d="M40 60Q50 49 74 64L49 66Z" fill="#ffc346" />
          <Visor color="#fa5549" />
        </>
      )
    case 1:
      return (
        <>
          <path
            d="M20 50Q11 30 18 9L40 25Q50 22 60 25L82 9Q89 30 80 50L90 57Q82 71 50 82Q18 71 10 57Z"
            fill="#e76329"
          />
          <path d="M23 20L26 40L36 31ZM77 20L74 40L64 31Z" fill={ink} />
          <path d="M14 55Q36 49 50 65Q64 49 86 55Q76 74 50 82Q24 74 14 55" fill={snow} />
          <path d="M45 31Q50 26 55 31L50 57Z" fill="#ffba59" />
          <Eyes />
          <Snout />
          <Visor color="#087e79" tilt={7} />
        </>
      )
    case 2:
      return (
        <>
          <ellipse cx="50" cy="55" rx="37" ry="26" fill="#238b60" />
          {[32, 68].map((x) => (
            <g key={x}>
              <circle cx={x} cy="35" r="18" fill="#319960" />
              <circle cx={x} cy="34" r="12" fill={snow} />
            </g>
          ))}
          <Eyes x={18} y={35} />
          <ellipse cx="50" cy="60" rx="34" ry="21" fill="#a5da5c" />
          <path d="M27 58Q49 78 73 58" stroke={ink} strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M46 51h.5m7 0h.5" stroke={ink} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M18 53h9m46 0h9" stroke="#f59d72" strokeWidth="6" strokeLinecap="round" />
        </>
      )
    case 3:
      return (
        <>
          <circle cx="23" cy="27" r="14" fill={ink} />
          <circle cx="77" cy="27" r="14" fill={ink} />
          <ellipse cx="50" cy="51" rx="35" ry="30" fill={snow} />
          <path
            d="M38 40C23 38 16 65 32 61Q48 56 38 40M62 40C77 38 84 65 68 61Q52 56 62 40"
            fill={ink}
          />
          <Eyes x={17} />
          <Snout />
          <Visor color="#5c4db9" tilt={5} />
        </>
      )
    case 4:
      return (
        <>
          {[19, 81].map((x) => (
            <g key={x}>
              <circle cx={x} cy="35" r="18" fill="#65829a" />
              <circle cx={x} cy="35" r="11" fill="#f3bca7" />
            </g>
          ))}
          <ellipse cx="50" cy="50" rx="31" ry="32" fill="#9bb6ca" />
          <ellipse cx="50" cy="65" rx="19" ry="14" fill={snow} />
          <Eyes x={17} y={48} />
          <path d="M40 61Q42 36 50 40Q58 36 60 61Q52 67 40 61" fill={ink} />
          <path
            d="M44 69Q50 74 56 69"
            fill="none"
            stroke={ink}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <Visor color="#ed544b" />
        </>
      )
    case 5:
      return (
        <>
          <path d="M16 77Q2 35 33 22L24 14L43 17L39 7Q81 14 80 55L65 86Z" fill="#e43f42" />
          <path d="M14 57Q17 69 43 74L28 91L14 86Z" fill="#0c8b9b" />
          <ellipse cx="53" cy="45" rx="24" ry="20" fill={snow} />
          <circle cx="51" cy="42" r="8" fill={ink} />
          <circle cx="48" cy="39" r="2.3" fill="white" />
          <path d="M53 61L76 54Q76 70 58 76Z" fill={ink} />
          <path d="M56 59Q63 38 76 44Q94 50 86 72Q76 56 56 59" fill="#ffcc47" />
          <path d="M22 17Q45 17 57 21L31 28Z" fill="#ff8273" />
        </>
      )
    case 6:
      return (
        <>
          <circle cx="24" cy="38" r="12" fill="#754238" />
          <circle cx="76" cy="38" r="12" fill="#754238" />
          <ellipse cx="50" cy="52" rx="34" ry="30" fill="#ac6740" />
          <ellipse cx="50" cy="62" rx="28" ry="18" fill="#f5c990" />
          <Eyes y={46} />
          <Snout color="#ffe1b0" />
          <path
            d="M34 61L11 56M34 65L9 68M66 61L89 56M66 65L91 68"
            stroke={ink}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <Visor color="#125894" tilt={10} />
        </>
      )
    case 7:
      return (
        <>
          <path d="M32 45Q0 -2 29 5Q39 8 45 39M68 45Q100 -2 71 5Q61 8 55 39" fill={snow} />
          <path d="M36 40Q18 8 28 12L42 39M64 40Q82 8 72 12L58 39" fill="#f4918c" />
          <ellipse cx="50" cy="57" rx="30" ry="25" fill={snow} />
          <path d="M25 42Q49 34 75 42L71 32Q50 24 29 32Z" fill="#dd4776" />
          <Eyes x={13} y={52} />
          <Snout />
        </>
      )
    case 8:
      return (
        <>
          <circle cx="24" cy="26" r="13" fill={ink} />
          <circle cx="76" cy="26" r="13" fill={ink} />
          <ellipse cx="50" cy="51" rx="35" ry="31" fill="#fb962b" />
          <path
            d="M15 42L32 46L15 51M15 56L30 57L20 65M85 42L68 46L85 51M85 56L70 57L80 65M41 22L50 43L59 22"
            fill={ink}
          />
          <Eyes x={12} y={50} />
          <Snout />
          <Visor color="#ae3347" />
        </>
      )
    default:
      return (
        <>
          {[26, 74].map((x) => (
            <g key={x}>
              <circle cx={x} cy="27" r="13" fill={snow} />
              <circle cx={x} cy="27" r="7" fill="#e1a18c" />
            </g>
          ))}
          <ellipse cx="50" cy="51" rx="34" ry="30" fill={snow} />
          <path d="M16 40H84L78 56Q65 67 53 53H47Q35 67 22 56Z" fill={ink} />
          <path d="M30 44L25 52M40 44L31 56M66 44L60 53M75 44L69 56" stroke="#7ee0d6" strokeWidth="3" />
          <Snout color="#e1e3d8" />
        </>
      )
  }
}

export function Avatar({ id, size = 48 }: { id: number; size?: number }) {
  const shirt = [
    '#f54e42',
    '#097878',
    '#185f8c',
    '#594da4',
    '#da4640',
    '#0b8295',
    '#14477c',
    '#d32d65',
    '#ac344e',
    '#0f6f7a',
  ][id]
  return (
    <svg
      className="putt-avatar"
      width={size}
      height={size}
      viewBox="0 0 100 100"
      style={{ borderRadius: '50%', flex: 'none', display: 'block' }}
      aria-hidden="true"
    >
      <path fill={skies[id]} d="M0 0h100v100H0z" />
      <circle cx="84" cy="16" r="25" fill="white" opacity=".2" />
      <path d="M0 72Q19 50 50 66T100 62V100H0Z" fill={ink} opacity=".12" />
      <path d="M4 101Q16 66 50 68T96 101" fill={shirt} />
      <path d="M25 73L38 94L50 83L62 94L75 73" fill={snow} />
      <circle cx="50" cy="95" r="2" fill={snow} />
      <Portrait id={id} />
    </svg>
  )
}
