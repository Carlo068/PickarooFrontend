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
    <fieldset className="my-4 grid gap-2" disabled={disabled}>
      <legend>{t('cart.payment.title')}</legend>
      <label className="flex items-start gap-2">
        <input type="radio" name="payment-method" className="mt-1" checked={value === 'CASH'} onChange={() => onChange('CASH')} aria-describedby="payment-cash-hint" />
        <span>{t('cart.payment.cash')}<span id="payment-cash-hint" className="block text-sm text-(--pickaroo-muted)">{t('cart.payment.cashHint')}</span></span>
      </label>
      <label className={`flex items-start gap-2 ${acceptsCard ? '' : 'opacity-70'}`}>
        <input type="radio" name="payment-method" className="mt-1" checked={value === 'CARD'} disabled={!acceptsCard} onChange={() => onChange('CARD')} aria-describedby="payment-card-hint" />
        <span>{t('cart.payment.card')}<span id="payment-card-hint" className="block text-sm text-(--pickaroo-muted)">{t(acceptsCard ? 'cart.payment.cardHint' : 'cart.payment.cardUnavailable')}</span></span>
      </label>
    </fieldset>
  )
}
