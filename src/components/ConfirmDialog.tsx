import { useId, useRef } from 'react'
import { Dialog } from './Dialog'

interface ConfirmDialogProps {
  role?: 'dialog' | 'alertdialog'
  /** Names what is about to be lost: "Delete the list Dinner?". */
  title: string
  text: string
  confirmLabel: string
  /** The action destroys or takes something away (the red button). */
  danger?: boolean
  cancelLabel: string
  busy?: boolean
  /** Why the last try failed. */
  error?: string
  opener?: HTMLElement
  /** Escape or a click outside: nothing changes. */
  onCancel: () => void
  /** The safe button, when it does more than cancel. */
  onSafe?: () => void
  onConfirm: () => void
}

/** Confirmation of an action with consequences. The safe button has the focus; Escape and the backdrop cancel. */
export function ConfirmDialog({ role = 'alertdialog', title, text, confirmLabel, danger = true, cancelLabel, busy = false, error, opener, onCancel, onSafe = onCancel, onConfirm }: ConfirmDialogProps) {
  const id = useId()
  const safeButton = useRef<HTMLButtonElement>(null)
  return (
    <Dialog role={role} labelledBy={`${id}-title`} describedBy={`${id}-text`} initialFocus={safeButton} opener={opener} onCancel={() => { if (!busy) onCancel() }}>
      <h2 id={`${id}-title`} className="text-title-small font-bold">{title}</h2>
      <p id={`${id}-text`} className="mt-2 text-body">{text}</p>
      {error && <p role="alert" className="notice notice-negative mt-3">{error}</p>}
      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button ref={safeButton} className="btn-secondary" type="button" disabled={busy} onClick={onSafe}>{cancelLabel}</button>
        <button className={danger ? 'btn-danger' : 'btn-primary'} type="button" disabled={busy} onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </Dialog>
  )
}
