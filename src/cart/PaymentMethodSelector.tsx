import { useTranslation } from 'react-i18next'

export type PaymentChoice = 'CASH' | 'CARD'

interface PaymentMethodSelectorProps {
  value: PaymentChoice
  onChange: (value: PaymentChoice) => void
  /** The store's `acceptsCardPayments`: without it Card is shown but disabled, with the reason. */
  acceptsCard: boolean
  disabled?: boolean
}

/** "Payment method" choice of the checkout: cash / pay at the store, or card (paid on Stripe's page). */
export function PaymentMethodSelector({ value, onChange, acceptsCard, disabled }: PaymentMethodSelectorProps) {
  const { t } = useTranslation()
  return (
    <fieldset className="grid gap-3 sm:grid-cols-2" disabled={disabled}>
      <legend className="sr-only">{t('cart.payment.title')}</legend>
      <label className="flex min-h-14 cursor-pointer items-start gap-3 rounded-2xl border-2 border-canvas-soft p-4 font-medium has-[:checked]:border-brand">
        <input type="radio" name="payment-method" className="mt-1 shrink-0 accent-brand" checked={value === 'CASH'} onChange={() => onChange('CASH')} aria-describedby="payment-cash-hint" />
        <span>{t('cart.payment.cash')}<span id="payment-cash-hint" className="block text-sm font-normal text-body">{t('cart.payment.cashHint')}</span></span>
      </label>
      <label className={`flex min-h-14 items-start gap-3 rounded-2xl border-2 border-canvas-soft p-4 font-medium has-[:checked]:border-brand ${acceptsCard ? 'cursor-pointer' : 'cursor-not-allowed bg-canvas-softer text-body'}`}>
        <input type="radio" name="payment-method" className="mt-1 shrink-0 accent-brand" checked={value === 'CARD'} disabled={!acceptsCard} onChange={() => onChange('CARD')} aria-describedby="payment-card-hint" />
        <span>{t('cart.payment.card')}<span id="payment-card-hint" className="block text-sm font-normal text-body">{t(acceptsCard ? 'cart.payment.cardHint' : 'cart.payment.cardUnavailable')}</span></span>
      </label>
    </fieldset>
  )
}
