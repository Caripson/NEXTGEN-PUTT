import { useLayoutEffect, useRef, type ReactNode } from 'react'

/** Keep native tab order in the overlay. Escape belongs to the top dialog,
 * leaving the draft, player setup and current browser focus in place. */
export function Modal({
  label,
  dismiss,
  confirm = false,
  children,
}: {
  label: string
  dismiss: () => void
  confirm?: boolean
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const node = ref.current!
    node.showModal()
    node.querySelector<HTMLElement>('[data-initial-focus]')?.focus({ preventScroll: true })
    return () => node.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={label}
      aria-modal="true"
      role={confirm ? 'alertdialog' : undefined}
      className="shade"
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return
        e.preventDefault()
        e.stopPropagation()
        if (!e.repeat) dismiss()
      }}
      onCancel={(e) => {
        e.preventDefault()
        dismiss()
      }}
    >
      {children}
    </dialog>
  )
}
