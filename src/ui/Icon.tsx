const paths = {
  expand: 'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6',
  contract: 'M9 3v6H3 M21 9h-6V3 M15 21v-6h6 M3 15h6v6',
  heart: 'M12 21C9 18 2 13.4 2 8a5.5 5.5 0 0 1 10-3.1A5.5 5.5 0 0 1 22 8c0 5.4-7 10-10 13Z',
  island:
    'M4 17q8-10 16 0M2 19q2-2 5 0t5 0t5 0t5 0M13 13Q14 8 11 6M6 4q4-3 5 2q4-5 8-2M5 10q0-5 6-4q5-1 6 4',
  share:
    'M21 5a3 3 0 1 1 0-.01M21 19a3 3 0 1 1 0-.01M9 12a3 3 0 1 1 0-.01M8.6 10.5l6.8-4M8.6 13.5l6.8 4',
  sunshine:
    'M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0M12 2v2.5m0 15V22M2 12h2.5m15 0H22M5 5l1.77 1.77m10.46 10.46L19 19M5 19l1.77-1.77M17.23 6.77 19 5',
  ask: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4.5 2.598c-1.11.642-1.5 1.08-1.5 2.402M12 17v.01',
  erase: 'M3 14 14 3l7 7-10 11H8zM7 10l7 7m-3 4h11',
  shuffle: 'M3 6h2q3 0 7 6t7 6h2m-3-3 3 3-3 3M3 18h2q2 0 4-3m6-7q2-2 4-2h2m-3-3 3 3-3 3',

  section: 'M2 4v16h20 M3 15l4-7 6 6 4-5 5 4M7 12v4m5 1v1m5-5v3',
  picture:
    'M3 5h4l2-2h6l2 2h4a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6z M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M18 8h1',
  swap: 'M3 8h18l-5-5M21 16H3l5 5',
  ruler: 'M2 16 16 2l6 6L8 22zM6 12l3 3m0-6 2 2m1-5 3 3m0-6 2 2',
  link: 'M8 16l8-8M9 6l2-2a6 6 0 0 1 8 9l-2 2M7 9l-2 2a6 6 0 1 0 8 9l2-2',
  unlink: 'M2 2l20 20M10 5l1-1a6 6 0 0 1 8 9M6 10l-1 1a6 6 0 1 0 8 9l1-1M8 16l4-4',

  trajectory: 'M3 19C7 1 11 2 15 18Q18 7 22 17M2 20h20M12 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  multi: 'M3 8V3h5m8 0h5v5M3 16v5h5m13-5v5h-5M10 3h4m-4 18h4M3 10v4m18-4v4M7.5 12l3 3 6-6',
  stacks: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  save: 'M5 3h14v18l-7-5-7 5zM9 8h6m-3-3v6',
  spread: 'M3 4v16M21 4v16M7 12h10M9 9l-3 3 3 3M15 9l3 3-3 3',
  line: 'M3 12h18M7 7h3v10H7zM14 4h3v16h-3z',
  brush:
    'M8 15 18.5 3.2C20.8 1.1 23.2 3.4 21 5.7L10 17m-4-3c-3.1 1-1 5-4 7 6.4 1.6 10-1.6 8.3-5.3A4 4 0 0 0 6 14Z',
  eye: 'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  eyeOff: 'M3 3l18 18M10 5q7-1 12 7l-3 4M6 7l-4 5q7 9 14 6M10 10a3 3 0 0 0 4 4',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5.5 5.5',
  upload: 'M4 15v5h16v-5M12 16V3m-6 6 6-6 6 6',
  download: 'M4 15v5h16v-5M12 3v13m-6-6 6 6 6-6',
  trash: 'M3 6h18M6 6l1 15h10l1-15m-9 0V3h6v3m-5 4v7m4-7v7',
  copy: 'M9 8h12v13H9zM5 16H3V3h12v2',
  undo: 'M3 10h11q7 0 7 6t-7 5M9 4l-6 6 6 6',
  redo: 'M21 10H10q-7 0-7 6t7 5M15 4l6 6-6 6',
  mirror: 'M12 2v20M8 5 2 17h6zm8 0 6 12h-6z',
  grid: 'M3 3h18v18H3zM9 3v18m6-18v18M3 9h18M3 15h18',
  snap: 'M3 4v10a9 8 0 0 0 18 0V4h-5v10a4 3.5 0 0 1-8 0V4zM3 9h5m8 0h5',
  focus: 'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6M9 9h6v6H9z',
  lock: 'M6 10h12a2 2 0 0 1 2 2v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8a2 2 0 0 1 2-2ZM7 10V7a5 5 0 0 1 10 0v3M12 14v3',
  unlock:
    'M6 10h12a2 2 0 0 1 2 2v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8a2 2 0 0 1 2-2ZM7 10V7a5 5 0 0 1 9.91-.91M12 14v3',
  layers: 'M12 2 2 7l10 5 10-5zM2 12l10 5 10-5M2 17l10 5 10-5',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 6v6l4 2',
  cpu: 'M5 5h14v14H5zM9 9h6v6H9zM9 1v4m6-4v4M9 19v4m6-4v4M1 9h4m-4 6h4m14-6h4m-4 6h4',
  pan: 'M12 2v20M2 12h20M9 5l3-3 3 3M5 9l-3 3 3 3M19 9l3 3-3 3M9 19l3 3 3-3',
  cursor: 'M4 3l16 9-7 2-3 7z',
  sliders: 'M3 5h4m5 0h9M3 12h10m5 0h3M3 19h2m5 0h11M7 3h5v4H7zm6 7h5v4h-5zm-8 7h5v4H5z',
  scene: 'M2 20 10 6l8 14zM14 13l3-5 5 12h-4M7 11l3 2 3-2M6 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  cube: 'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10',
  contour: 'M8 3Q1 3 2 10t9 11c5 1 11-2 11-7s-4-4-7-7S12 3 8 3Zm1 5c-5 0-3 6 1 8s9-1 6-4-4-4-7-4Z',
  route: 'M5 20q11-3 6-8C5 6 16 6 18 6m-2-3 3 3-3 3M6 19a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  list: 'M8 5h13M8 12h13M8 19h13M3 5h.1M3 12h.1M3 19h.1',
  warning: 'M12 2 1 21h22zM12 9v5m0 3h.01',
  star: 'm12 2 3 6.5 7 .9-5.1 5 .9 7-5.8-3.3L6 21l1-6.8-5-4.9 7-1z',
  pencil: 'M4 20l1-5L17 3l4 4L9 19zM14 6l4 4',

  play: 'M7 4v16l13-8z',
  pause: 'M7.5 5v14m9-14v14',
  peaks: 'M1.8 19 9 5l4.3 8L16 8l6 11ZM5.8 11.3l2.25 1.5 2-1.6 2 1.1M9 5V2l5 1-5 1.4',
  trophy: 'M6 3h12v5c0 4-2.7 7-6 7s-6-3-6-7zM6 5H2c0 4 1 7 6 7m10-7h4c0 4-1 7-6 7m-4 3v5m-5 1h10',
  players:
    'M11 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM1.5 20v-1a6 5.5 0 0 1 12 0v1Zm13-16a3.5 3.5 0 0 1 0 7m2 3a5.8 5.8 0 0 1 5.5 6h-5.5',
  studio:
    'M4 20l1.2-5L17 3.2a1.6 1.6 0 0 1 2.2 0L21 5a1.6 1.6 0 0 1 0 2.2L9.1 19 4 20ZM14.5 5.8l4 4M5.2 15 9 19M4 3h6M4 3v6m4-6v2M14 21h7v-7m-3 7v-2',
  replay: 'M4 10a8.6 8.6 0 1 1 1 7M4 4v6h6m.5-.5v6l5-3z',
  settings:
    'M9 3l.7-1h4.6L15 5l2 .9 2.6-.9 2.2 3.9-2 2.1v2l2 2.1-2.2 3.9-2.6-.9-2 .9-.7 3H9.7L9 19l-2-.9-2.6.9-2.2-3.9 2-2.1v-2l-2-2.1L4.4 5l2.6.9L9 5zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z',
  flag: 'M5 22V2l14 5-14 5M2 22h7',
  chevron: 'M9 5l7 7-7 7',
  left: 'M15 5l-7 7 7 7',
  down: 'M5 9l7 7 7-7',
  up: 'M5 15l7-7 7 7',
  close: 'M5 5l14 14M5 19 19 5',
  plus: 'M4 12h16M12 4v16',
  minus: 'M4 12h16',
  tick: 'm4 12 5 5 11-11',
  arrow: 'M3 12h17m-6-6 6 6-6 6',
  back: 'M21 12H4m6-6-6 6 6 6',
  sound: 'M3 9h4l5-4v14l-5-4H3zm12-1c2 2 2 6 0 8m3-11c4 4 4 10 0 14',
  mute: 'M3 9h4l5-4v14l-5-4H3zm13 0 6 6m-6 0 6-6',
  globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20Z',
  location: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  camera:
    'M3 6h4l2-3h6l2 3h4q1 0 1 1v12q0 1-1 1H3q-1 0-1-1V7q0-1 1-1ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  target: 'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM12 1v5m0 12v5M1 12h5m12 0h5M12 12h.01',
  wind: 'M3 8h9a3 3 0 1 0-3-3m-7 7h17a3 3 0 1 0-3-3M5 16h9a3 3 0 1 1-3 3',
  compass: 'M12 2 4 21l8-5 8 5z',
  home: 'M2 11l10-9 10 9M5 9v12h5v-6h4v6h5V9',
  refresh: 'M4 10a8.3 8.3 0 1 1 1 7M4 4v6h6',
  drag: 'M2 12h20M6 8l-4 4 4 4M18 8l4 4-4 4',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  skip: 'M5 5v14l11-7zM19 5v14',
  fast: 'M3 5v14l9-7zM12 5v14l9-7z',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v6M12 7h.01',
}
export type SymbolName = keyof typeof paths
export function Icon({
  name,
  size = 22,
  className = '',
}: {
  name: SymbolName
  size?: number
  className?: string
}) {
  return (
    <svg
      className={'icon ' + className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={['play', 'compass'].includes(name) ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={name === 'pause' || name === 'more' ? 3.8 : 1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  )
}
