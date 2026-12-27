import type { Kind } from '../course/model'
/** Small original diagram for each palette tool. */
export function PartArt({ kind: k }: { kind: Kind }) {
  let path = 'M8 23h50'
  if (k === 'curve' || k === 'bank') path = 'M13 38V28Q13 10 32 10H54'
  if (k === 'cross' || k === 'fork') path = 'M6 22H58M32 39V' + (k === 'cross' ? '5' : '22')
  if (k === 'hill') path = 'M5 31c14 0 12-17 27-17s14 17 27 17'
  if (k === 'bridge') path = 'M4 20L60 13'
  if (k === 'ramp') path = 'M6 32Q39 32 49 12'
  if (k === 'landing') path = 'M18 22h39'
  const flag = k === 'cup',
    sand = k === 'sand',
    water = k === 'water',
    rail = k === 'rail'
  return (
    <svg viewBox="0 0 64 44" className="part-art" aria-hidden="true">
      {k === 'bridge' && <path d="M12 19v13m36-16v14" stroke="#be7c49" strokeWidth="5" />}
      {k !== 'decor' && (
        <g fill="none" strokeLinecap="butt" strokeLinejoin="round">
          {k === 'green' ? (
            <>
              <path d="M31 38a17 17 0 1 1 8 0" fill="#309675" stroke="#ffce87" strokeWidth="3" />
              <path d="M30 37v-9h9v9" fill="#309675" />
            </>
          ) : (
            <>
              <path d={path} transform="translate(0 3)" stroke="#071d2a" strokeWidth={rail ? 8 : 23} />
              <path d={path} stroke={water ? '#4ee6e3' : '#d99f60'} strokeWidth={rail ? 7 : 22} />
              <path
                d={path}
                stroke={
                  sand
                    ? '#efc465'
                    : water
                      ? '#147ca2'
                      : rail
                        ? '#875039'
                        : k === 'bridge'
                          ? '#9c674b'
                          : '#319773'
                }
                strokeWidth={rail ? 3 : 18}
              />
            </>
          )}
        </g>
      )}
      {k === 'tee' && (
        <>
          <circle cx="23" cy="24" r="7" fill="#155f4c" />
          <circle cx="23" cy="20" r="7" fill="#fffae7" />
          <path d="M36 21h16m-5-5 5 5-5 5" fill="none" stroke="#fff" strokeWidth="2" />
        </>
      )}
      {flag && (
        <>
          <ellipse cx="32" cy="26" rx="8" ry="5" fill="#0c2532" stroke="#fff" />
          <path d="M32 26V3" stroke="#fff" strokeWidth="2" />
          <path d="M33 3l16 5-16 5Z" fill="#ff5c4d" />
        </>
      )}
      {k === 'bank' && <path d="M3 32C2 4 17 1 43 1" stroke="#ff805f" fill="none" strokeWidth="4" />}
      {k === 'bridge' &&
        Array.from({ length: 7 }, (_, i) => (
          <path key={i} d={`M${10 + i * 7} ${10 - i}l2 18`} stroke="#ffc98c" strokeWidth="2" />
        ))}
      {k === 'gate' && <path d="M20 31V6h24v25" fill="none" stroke="#ff9560" strokeWidth="5" />}
      {k === 'rotor' && (
        <>
          <path d="M18 36 45 7" stroke="#ff6456" strokeWidth="8" />
          <circle cx="32" cy="21" r="5" fill="#fffdd5" />
        </>
      )}
      {k === 'tunnel' && (
        <>
          <path d="M12 31V17Q12 4 25 4h16q12 0 12 13v14h-9V20q0-9-11-9T22 20v11" fill="#ecbb89" />
          <path d="M22 30V20q0-9 11-9T44 20v10" fill="#092739" />
        </>
      )}
      {k === 'landing' && (
        <circle
          cx="39"
          cy="23"
          r="7"
          stroke="#fffdca"
          fill="none"
          strokeWidth="2"
          strokeDasharray="3,2"
        />
      )}
      {k === 'ramp' && (
        <path d="M45 6q14-7 16 15" stroke="#ffebae" fill="none" strokeDasharray="3,3" strokeWidth="2" />
      )}
      {water && (
        <path d="M12 22q4-6 10 0t10 0 10 0 10 0" fill="none" strokeWidth="2" stroke="#cef5f4" />
      )}
      {sand &&
        Array.from({ length: 9 }, (_, i) => (
          <circle key={i} cx={14 + i * 4.5} cy={i % 2 ? 20 : 25} r="1.5" fill="#c9894c" />
        ))}
      {k === 'decor' && (
        <>
          <path d="M29 40q0-14 3-23" stroke="#d08948" strokeWidth="5" fill="none" />
          <path
            d="M31 14Q13-1 6 22l20-5Q11 19 14 31l17-14 18 14q-1-12-14-14l22 4Q51 2 34 14Q53 0 34 2Z"
            fill="#65c78a"
          />
        </>
      )}
    </svg>
  )
}
