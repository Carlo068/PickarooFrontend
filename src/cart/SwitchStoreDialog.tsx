import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

interface SwitchStoreDialogProps {
  /** The store the cart belongs to: confirming empties it. */
  cartStoreName: string
  newStoreName: string
  busy: boolean
  failed: boolean
  /** The Add button that asked for the switch; it gets the focus back. */
  opener: HTMLElement
  /** Escape or a click outside: nothing changes. */
  onCancel: () => void
  /** The safe button: back to the products of the cart's store. */
  onReturn: () => void
  onConfirm: () => void
}

/** A cart holds products of one store: buying at another one empties it, so it is confirmed first. */
export function SwitchStoreDialog({ cartStoreName, newStoreName, busy, failed, opener, onCancel, onReturn, onConfirm }: SwitchStoreDialogProps) {
  const { t } = useTranslation()
  // Kept from the opening: once the cart is emptied it has no store.
  const [name] = useState(cartStoreName)
  const dialog = useRef<HTMLDialogElement>(null)
  const safeButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const element = dialog.current
    if (element && !element.open) {
      if (element.showModal) element.showModal()
      else element.setAttribute('open', '')
    }
    safeButton.current?.focus()
    return () => opener.focus()
  }, [opener])

  const cancel = () => { if (!busy) onCancel() }
  return (
    <dialog
      ref={dialog}
      onCancel={event => { event.preventDefault(); cancel() }}
      onClick={event => { if (event.target === event.currentTarget) cancel() }}
      aria-labelledby="switch-store-heading"
      aria-describedby="switch-store-text"
      className="fixed inset-0 z-[1100] m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border-0 bg-canvas p-0 text-text shadow-l2 backdrop:bg-scrim/50"
    >
      <div className="p-6">
        <h2 id="switch-store-heading" className="text-title-small font-bold">{t('cart.switchStore', { name })}</h2>
        <p id="switch-store-text" className="mt-2 text-body">{t('cart.switchWarning', { name: newStoreName })}</p>
        {failed && <p role="alert" className="notice notice-negative mt-3">{t('cart.switchFailed')}</p>}
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button ref={safeButton} className="btn-secondary" type="button" disabled={busy} onClick={onReturn}>{t('cart.return')}</button>
          <button className="btn-danger" type="button" disabled={busy} onClick={onConfirm}>{t('cart.confirmNew', { name })}</button>
        </div>
      </div>
    </dialog>
  )
}
