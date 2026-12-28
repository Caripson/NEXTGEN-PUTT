import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { placeName } from '../course/catalog'
import type { Arranger } from '../editor/arranger'
import type { Game } from '../game'
import { ready } from '../rules/setup'
import { Icon } from './Icon'
import { Plan } from './Plan'

type Drag = {
  source: number
  destination: number
  id: number
  element: HTMLButtonElement
  y: number
  started: number
  frame: number
}

/** Drag previews never mutate the order. The position is committed only
 * on release. The other part of the row remains a normal scroll target. */
export function OrderRows({ g, draft }: { g: Game; draft: Arranger }) {
  const view = useRef<HTMLOListElement>(null)
  const drag = useRef<Drag | null>(null)
  const [target, setTarget] = useState<number>()
  const t = g.lang
  function cancel() {
    const d = drag.current
    if (!d) return
    drag.current = null
    cancelAnimationFrame(d.frame)
    if (d.element.hasPointerCapture(d.id)) d.element.releasePointerCapture(d.id)
    setTarget(undefined)
  }
  useEffect(() => {
    // The grip owns this drag, including on browsers that suppress the
    // next button click after interpreting a short swipe as a fling.
    // Keep normal scrolling on the rest of the row.
    const list = view.current
    function ownGrip(event: TouchEvent) {
      if (event.cancelable && event.target instanceof Element && event.target.closest('.order-grip'))
        event.preventDefault()
    }
    list?.addEventListener('touchstart', ownGrip, { passive: false })
    function second(e: globalThis.PointerEvent) {
      if (drag.current && e.pointerId !== drag.current.id) cancel()
    }
    window.addEventListener('pointerdown', second, true)
    window.addEventListener('resize', cancel)
    window.addEventListener('blur', cancel)
    document.addEventListener('visibilitychange', cancel)
    return () => {
      cancel()
      list?.removeEventListener('touchstart', ownGrip)
      window.removeEventListener('pointerdown', second, true)
      window.removeEventListener('resize', cancel)
      window.removeEventListener('blur', cancel)
      document.removeEventListener('visibilitychange', cancel)
    }
  }, [])
  useLayoutEffect(() => {
    if (!drag.current) view.current?.children[draft.focus]?.scrollIntoView({ block: 'nearest' })
  }, [draft.holes, draft.focus, g.pickingHole])
  function choose(i: number) {
    draft.select(i)
    g.changed()
  }
  function preview(d: Drag) {
    const list = view.current
    if (!list || d !== drag.current) return
    const box = list.getBoundingClientRect()
    const rows = Array.from(list.children)
    if (!rows.length) return
    let at = rows.findIndex((row) => row.getBoundingClientRect().bottom >= d.y)
    if (at < 0) at = rows.length - 1
    d.destination = at
    setTarget(at)
    const dy = d.y < box.top + 26 ? -8 : d.y > box.bottom - 26 ? 8 : 0
    const scroll = list.scrollTop
    if (dy) list.scrollTop += dy
    if (list.scrollTop !== scroll) d.frame = requestAnimationFrame(() => preview(d))
  }
  function start(e: PointerEvent<HTMLButtonElement>, i: number) {
    if (!e.isPrimary || e.button !== 0 || drag.current) return
    const element = e.currentTarget
    // A touch on this handle selects on press. Retire compatibility mouse
    // events so they cannot move focus after the rows have swapped places.
    if (e.pointerType === 'touch') e.preventDefault()
    element.setPointerCapture(e.pointerId)
    drag.current = {
      id: e.pointerId,
      element,
      source: i,
      destination: i,
      y: e.clientY,
      started: e.clientY,
      frame: 0,
    }
    choose(i)
  }
  function update(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    cancelAnimationFrame(d.frame)
    d.y = e.clientY
    if (Math.abs(d.started - d.y) > 4 || d.destination !== d.source) preview(d)
  }
  function release(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    update(e)
    cancel()
    draft.move(d.source, d.destination)
  }
  return (
    <ol className="order-rows" aria-label={t.arrange.order} ref={view}>
      {draft.holes.map((h, i) => {
        const selected = i === draft.focus
        const valid = ready(h)
        const location = placeName(h.conditions.place, t.studioLocations)
        return (
          <li key={i} className={(selected ? 'current ' : '') + (target === i ? 'drop' : '')}>
            <button
              className="order-grip"
              title={t.arrange.drag}
              aria-label={t.arrange.drag + ' ' + (i + 1)}
              onPointerDown={(e) => start(e, i)}
              onPointerMove={update}
              onPointerUp={release}
              onLostPointerCapture={cancel}
              onPointerCancel={cancel}
              onClick={(e) => {
                if (!e.detail) choose(i)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && drag.current) {
                  e.stopPropagation()
                  cancel()
                }
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                  e.preventDefault()
                  const dest = i + (e.key === 'ArrowDown' ? 1 : -1)
                  if (!draft.holes[dest]) return
                  draft.move(i, dest)
                  view.current?.children[dest]?.querySelector('button')?.focus()
                }
              }}
            >
              <b>{String(i + 1).padStart(2, '0')}</b>
              <i />
            </button>
            <button
              className="order-select"
              aria-pressed={selected}
              aria-label={i + 1 + '. ' + h.name}
              aria-describedby={'order-meta-' + i}
              onClick={() => choose(i)}
            >
              <Plan h={h} />
              <span>
                <strong>{h.name}</strong>
                <small id={'order-meta-' + i} className={valid ? '' : 'needs-work'}>
                  {valid ? location : t.arrange.needsWork} · {t.par} {h.par}
                </small>
              </span>
              {selected && <Icon name="tick" size={18} />}
            </button>
          </li>
        )
      })}
    </ol>
  )
}
