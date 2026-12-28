import { useCallback, useEffect, useRef, type PointerEvent } from 'react'
import '../ui/gesture.css'
import { gripEdges } from '../input/edges'
import { BallPull } from '../input/pull'

export interface PracticeDraw {
  power: number
  turn: number
}
type Props = {
  x: number
  y: number
  preview: (draw: PracticeDraw | undefined) => void
  putt: (draw: PracticeDraw) => void
  reset: () => void
}

/** Use the game's power curve and cancellation zone. Only the small area
 * around the tee captures touches, so the guide scrolls everywhere else. */
export function PracticeGrip({ x, y, preview, putt, reset }: Props) {
  const grip = useRef<{ id: number; draw: BallPull } | null>(null)
  const cancel = useCallback(() => {
    if (!grip.current) return
    grip.current = null
    preview(undefined)
  }, [preview])
  useEffect(() => {
    const off = new AbortController()
    const options = { signal: off.signal, capture: true }
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (!e.isPrimary || (grip.current && e.pointerId !== grip.current.id)) cancel()
      },
      options,
    )
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape') cancel()
      },
      options,
    )
    for (const event of [
      'blur',
      'pagehide',
      'orientationchange',
      'resize',
      'visibilitychange',
      'pointercancel',
    ])
      window.addEventListener(event, cancel, options)
    return () => off.abort()
  }, [cancel])
  function pull(e: PointerEvent<HTMLDivElement>) {
    if (grip.current?.id !== e.pointerId) return
    const { draw } = grip.current
    const power = draw.move(e.clientX, e.clientY)
    return { power: power < 0.01 ? 0 : Math.round(power * 100), turn: draw.angle }
  }
  return (
    <div
      data-lab-pull=""
      aria-hidden="true"
      style={{ left: x / 5.6 + '%', top: y / 2.64 + '%' }}
      onPointerDown={(e) => {
        if (e.button !== 0 || !e.isPrimary || grip.current) return
        e.preventDefault()
        const rect = e.currentTarget.getBoundingClientRect()
        const draw = new BallPull(
          {
            x: rect.x + rect.width / 2,
            y: rect.y + rect.height / 2,
            radius: 14,
            insets: gripEdges(e.currentTarget),
            back: { x: -1, y: 0 },
            width: innerWidth,
            height: innerHeight,
          },
          { x: e.clientX, y: e.clientY },
          { touch: e.pointerType === 'touch' },
        )
        try {
          e.currentTarget.setPointerCapture(e.pointerId)
        } catch {
          return
        }
        grip.current = { id: e.pointerId, draw }
        reset()
        preview({ power: 0, turn: 0 })
      }}
      onPointerMove={(e) => {
        if (grip.current?.id === e.pointerId) preview(pull(e))
      }}
      onLostPointerCapture={cancel}
      onPointerUp={(e) => {
        if (grip.current?.id !== e.pointerId) return
        const value = pull(e)
        cancel()
        if (value?.power) putt(value)
      }}
    />
  )
}
