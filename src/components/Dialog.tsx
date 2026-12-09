import { useEffect, useRef } from 'react'
import type { ReactNode, RefObject } from 'react'
import { focusMain } from './focusMain'

interface DialogProps {
  role?: 'dialog' | 'alertdialog'
  labelledBy: string
  describedBy?: string
  /** What gets the focus when it opens: the safe button. */
  initialFocus: RefObject<HTMLElement | null>
  /** What gets the focus back; by default, what had it when the dialog opened. */
  opener?: HTMLElement
  /** Escape or a click outside. */
  onCancel: () => void
  children: ReactNode
}

/** Modal window over the page. The browser keeps the focus inside; it goes back to the opener, or to the page if that is gone. */
export function Dialog({ role, labelledBy, describedBy, initialFocus, opener, onCancel, children }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  // Kept from the first run: when React repeats the effect (StrictMode) the focus is already inside the dialog.
  const trigger = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const element = dialog.current
    if (!trigger.current && document.activeElement instanceof HTMLElement) trigger.current = document.activeElement
    const returnTo = opener ?? trigger.current
    if (element && !element.open) {
      if (element.showModal) element.showModal()
      else element.setAttribute('open', '')
    }
    initialFocus.current?.focus()
    return () => {
      if (returnTo?.isConnected && returnTo !== document.body) returnTo.focus()
      else focusMain({ preventScroll: true })
    }
  }, [opener, initialFocus])

  return (
    <dialog
      ref={dialog}
      role={role}
      onCancel={event => { event.preventDefault(); onCancel() }}
      onClick={event => { if (event.target === event.currentTarget) onCancel() }}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      className="fixed inset-0 z-[1100] m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border-0 bg-canvas p-0 text-text shadow-l2 backdrop:bg-scrim/50"
    >
      <div className="p-6">{children}</div>
    </dialog>
  )
}
