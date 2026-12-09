import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from '../components/ConfirmDialog'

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
  return (
    <ConfirmDialog
      role="dialog"
      title={t('cart.switchStore', { name })}
      text={t('cart.switchWarning', { name: newStoreName })}
      confirmLabel={t('cart.confirmNew', { name })}
      cancelLabel={t('cart.return')}
      busy={busy}
      error={failed ? t('cart.switchFailed') : undefined}
      opener={opener}
      onCancel={onCancel}
      onSafe={onReturn}
      onConfirm={onConfirm}
    />
  )
}
