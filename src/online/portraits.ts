/** The same vector originals feed SVG portraits and the printed ball texture.
 * Units are hundredths of the portrait width. A mark omits the sky and jersey. */
export interface Layer {
  d: string
  fill: string
  stroke?: string
  strokeWidth?: number
  strokeLinecap?: 'round' | 'butt'
  opacity?: number
  tilt?: number
}

const ink = '#102b41'
const snow = '#fff7df'
const fill = (color: string, d: string, opacity?: number): Layer => ({ d, fill: color, opacity })
const line = (
  stroke: string,
  strokeWidth: number,
  d: string,
  strokeLinecap: Layer['strokeLinecap'] = 'round',
): Layer => ({
  d,
  fill: 'none',
  stroke,
  strokeWidth,
  strokeLinecap,
})
function oval(color: string, x: number, y: number, rx: number, ry = rx) {
  const arc = `a${rx} ${ry} 0 1 0`
  return fill(color, `M${x - rx} ${y} ${arc} ${2 * rx} 0 ${arc} ${-2 * rx} 0Z`)
}
function eyes(x = 15, y = 49) {
  return [50 - x, 50 + x].flatMap((cx) => [
    oval(ink, cx, y, 4.3, 5.6),
    oval('white', cx - 1, y - 2, 1.55),
  ])
}
function visor(color: string, tilt = -8): Layer[] {
  return [
    fill(color, 'M22 30C23 5 77 5 78 30L67 34H35Z'),
    fill('white', 'M44 12Q30 19 32 29L24 30Q25 16 44 12', 0.24),
    fill(ink, 'M21 30Q49 22 80 29L89 36Q77 39 61 36Q37 33 21 38Z', 0.35),
    fill(color, 'M21 28Q49 20 80 27L89 34Q77 37 61 34Q37 31 21 36Z'),
    { ...fill(snow, 'M49 24V14l10 3-10 3'), stroke: snow, strokeWidth: 2 },
    { ...line('white', 2, 'M23 34Q45 28 69 33L86 34', 'butt'), opacity: 0.64 },
  ].map((layer) => ({ ...layer, tilt }))
}
function snout(color = snow) {
  return [
    oval(color, 50, 65, 19, 13),
    fill(ink, 'M43 58Q50 55 57 58Q59 62 50 66Q41 62 43 58'),
    line(ink, 2.4, 'M50 64v3m-8 1q4 5 8-1 4 6 8 1'),
  ]
}

// Protocol order. Never reorder existing animals in saved replays.
export const portraits: readonly Layer[][] = [
  [
    // Puffin
    fill(ink, 'M15 83Q11 17 49 17T87 84Z'),
    fill(snow, 'M50 43Q66 26 76 43Q89 71 50 83Q11 71 24 43Q34 26 50 43'),
    ...eyes(14, 50),
    fill('#ff684d', 'M39 59Q50 46 65 61L51 75Z'),
    fill('#ffc346', 'M40 60Q50 49 74 64L49 66Z'),
    ...visor('#fa5549'),
  ],
  [
    // Fox
    fill(
      '#e76329',
      'M20 50Q11 30 18 9L40 25Q50 22 60 25L82 9Q89 30 80 50L90 57Q82 71 50 82Q18 71 10 57Z',
    ),
    fill(ink, 'M23 20L26 40L36 31ZM77 20L74 40L64 31Z'),
    fill(snow, 'M14 55Q36 49 50 65Q64 49 86 55Q76 74 50 82Q24 74 14 55'),
    fill('#ffba59', 'M45 31Q50 26 55 31L50 57Z'),
    ...eyes(),
    ...snout(),
    ...visor('#087e79', 7),
  ],
  [
    // Frog
    oval('#238b60', 50, 55, 37, 26),
    ...[32, 68].flatMap((x) => [oval('#319960', x, 35, 18), oval(snow, x, 34, 12)]),
    ...eyes(18, 35),
    oval('#a5da5c', 50, 60, 34, 21),
    line(ink, 3, 'M27 58Q49 78 73 58'),
    line(ink, 3.5, 'M46 51h.5m7 0h.5'),
    line('#f59d72', 6, 'M18 53h9m46 0h9'),
  ],
  [
    // Panda
    oval(ink, 23, 27, 14),
    oval(ink, 77, 27, 14),
    oval(snow, 50, 51, 35, 30),
    fill(ink, 'M38 40C23 38 16 65 32 61Q48 56 38 40M62 40C77 38 84 65 68 61Q52 56 62 40'),
    ...eyes(17),
    ...snout(),
    ...visor('#5c4db9', 5),
  ],
  [
    // Koala
    ...[19, 81].flatMap((x) => [oval('#65829a', x, 35, 18), oval('#f3bca7', x, 35, 11)]),
    oval('#9bb6ca', 50, 50, 31, 32),
    oval(snow, 50, 65, 19, 14),
    ...eyes(17, 48),
    fill(ink, 'M40 61Q42 36 50 40Q58 36 60 61Q52 67 40 61'),
    line(ink, 2.5, 'M44 69Q50 74 56 69'),
    ...visor('#ed544b'),
  ],
  [
    // Macaw
    fill('#e43f42', 'M16 77Q2 35 33 22L24 14L43 17L39 7Q81 14 80 55L65 86Z'),
    fill('#0c8b9b', 'M14 57Q17 69 43 74L28 91L14 86Z'),
    oval(snow, 53, 45, 24, 20),
    oval(ink, 51, 42, 8),
    oval('white', 48, 39, 2.3),
    fill(ink, 'M53 61L76 54Q76 70 58 76Z'),
    fill('#ffcc47', 'M56 59Q63 38 76 44Q94 50 86 72Q76 56 56 59'),
    fill('#ff8273', 'M22 17Q45 17 57 21L31 28Z'),
  ],
  [
    // Otter
    oval('#754238', 24, 38, 12),
    oval('#754238', 76, 38, 12),
    oval('#ac6740', 50, 52, 34, 30),
    oval('#f5c990', 50, 62, 28, 18),
    ...eyes(15, 46),
    ...snout('#ffe1b0'),
    line(ink, 2, 'M34 61L11 56M34 65L9 68M66 61L89 56M66 65L91 68'),
    ...visor('#125894', 10),
  ],
  [
    // Hare
    fill(snow, 'M32 45Q0 -2 29 5Q39 8 45 39M68 45Q100 -2 71 5Q61 8 55 39'),
    fill('#f4918c', 'M36 40Q18 8 28 12L42 39M64 40Q82 8 72 12L58 39'),
    oval(snow, 50, 57, 30, 25),
    fill('#dd4776', 'M25 42Q49 34 75 42L71 32Q50 24 29 32Z'),
    ...eyes(13, 52),
    ...snout(),
  ],
  [
    // Tiger
    oval(ink, 24, 26, 13),
    oval(ink, 76, 26, 13),
    oval('#fb962b', 50, 51, 35, 31),
    fill(
      ink,
      'M15 42L32 46L15 51M15 56L30 57L20 65M85 42L68 46L85 51M85 56L70 57L80 65M41 22L50 43L59 22',
    ),
    ...eyes(12, 50),
    ...snout(),
    ...visor('#ae3347'),
  ],
  [
    // Polar bear
    ...[26, 74].flatMap((x) => [oval(snow, x, 27, 13), oval('#e1a18c', x, 27, 7)]),
    oval(snow, 50, 51, 34, 30),
    fill(ink, 'M16 40H84L78 56Q65 67 53 53H47Q35 67 22 56Z'),
    line('#7ee0d6', 3, 'M30 44L25 52M40 44L31 56M66 44L60 53M75 44L69 56', 'butt'),
    ...snout('#e1e3d8'),
  ],
]
