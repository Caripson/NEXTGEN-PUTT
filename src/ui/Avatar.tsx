import { portraits } from '../online/portraits'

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
      {portraits[id]?.map(({ tilt, ...layer }, i) => (
        <path key={i} {...layer} transform={tilt ? 'rotate(' + tilt + ' 50 32)' : undefined} />
      ))}
    </svg>
  )
}
