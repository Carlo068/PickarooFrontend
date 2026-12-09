import { useTranslation } from 'react-i18next'
import type { PaymentMethod, PaymentStatus } from '../../../gql/graphql'

/** How an order is paid, as text: "Cash", or "Card · Authorized" for a card order. Orders from before card payments read CASH. */
function PaymentLabel({ method, status }: { method: PaymentMethod; status: PaymentStatus }) {
  const { t } = useTranslation()
  if (method === 'CASH') return <>{t('orders.payment.method.CASH')}</>
  return <>{t('orders.payment.summary', { method: t(`orders.payment.method.${method}`), status: t(`orders.payment.status.${status}`) })}</>
}

export default PaymentLabel
