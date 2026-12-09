import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { formatDateTime } from '../../format'
import type { PaymentMethod, PaymentStatus } from '../../gql/graphql'
import { externalUrl } from '../../payments/redirect'
import type { PaymentReturn } from '../../payments/returnState'

interface OrderPaymentNoticeProps {
  method: PaymentMethod
  status: PaymentStatus
  checkoutUrl: string | null | undefined
  expiresAt: string | null | undefined
  returned: PaymentReturn
  /** The confirmation checks ran out and the order still is not authorized. */
  gaveUp: boolean
  onCheckAgain: () => void
}

/**
 * The payment state of a card order, in the words of the customer. REQUIRES_PAYMENT is "being confirmed" right after the
 * payment page (the webhook may still be on its way), "cancelled" after leaving it, and "waiting" otherwise; while it is
 * payable and the API still hands out `checkoutUrl`, there is a link to pay (again). Cash orders show nothing.
 */
function OrderPaymentNotice({ method, status, checkoutUrl, expiresAt, returned, gaveUp, onCheckAgain }: OrderPaymentNoticeProps) {
  const { t, i18n } = useTranslation()
  if (method !== 'CARD') return null
  const payUrl = externalUrl(checkoutUrl)
  const payLink = (label: string, extraClass = '') => payUrl && <a className={`btn-brand mt-3 inline-block ${extraClass}`} href={payUrl}>{t(label)}</a>
  const box = (tone: 'info' | 'good' | 'warn', title: string, text: string, extra?: ReactNode) => (
    <section
      aria-labelledby="order-payment-title"
      className={`mt-5 rounded-xl border p-4 ${tone === 'good' ? 'border-emerald-200 bg-emerald-50 text-emerald-950' : tone === 'warn' ? 'border-amber-200 bg-amber-50 text-amber-950' : 'border-(--pickaroo-border) bg-(--pickaroo-surface)'}`}
    >
      <h2 id="order-payment-title" className="font-semibold">{t(title)}</h2>
      <p role="status" className="mt-1 text-sm">{t(text)}</p>
      {extra}
    </section>
  )

  switch (status) {
    case 'REQUIRES_PAYMENT':
      if (returned === 'completed') {
        return gaveUp
          ? box('warn', 'shopper.payment.confirmingSlow', 'shopper.payment.confirmingSlowText', <>
              <button className="btn-secondary mt-3" type="button" onClick={onCheckAgain}>{t('shopper.payment.checkAgain')}</button>
              {payLink('shopper.payment.retry', 'ml-2')}
            </>)
          : box('info', 'shopper.payment.confirming', 'shopper.payment.confirmingText')
      }
      if (returned === 'cancelled') return box('warn', 'shopper.payment.cancelled', 'shopper.payment.cancelledText', payLink('shopper.payment.retry'))
      return box('info', 'shopper.payment.awaiting', 'shopper.payment.awaitingText', <>
        {expiresAt && <p className="mt-1 text-sm text-(--pickaroo-muted)">{t('shopper.payment.payBefore', { time: formatDateTime(expiresAt, i18n.language) })}</p>}
        {payLink('shopper.payment.pay')}
      </>)
    case 'AUTHORIZED':
      return box('good', 'shopper.payment.authorized', 'shopper.payment.authorizedText')
    case 'CAPTURED':
      return box('good', 'shopper.payment.captured', 'shopper.payment.capturedText')
    case 'ABANDONED':
      return box('warn', 'shopper.payment.expired', 'shopper.payment.expiredText')
    case 'CANCELED':
      return box('info', 'shopper.payment.released', 'shopper.payment.releasedText')
    case 'REFUNDED':
      return box('info', 'shopper.payment.refunded', 'shopper.payment.refundedText')
    case 'DISPUTED':
      return box('warn', 'shopper.payment.disputed', 'shopper.payment.disputedText')
    default:
      return null
  }
}

export default OrderPaymentNotice
