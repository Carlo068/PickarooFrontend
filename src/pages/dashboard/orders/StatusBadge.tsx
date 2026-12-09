import { useTranslation } from 'react-i18next'
import type { OrderStatus } from '../../../gql/graphql'

const COLORS: Record<OrderStatus, string> = {
  PENDING: 'badge-warning',
  CONFIRMED: 'badge-neutral',
  PREPARING: 'badge-neutral',
  READY: 'badge-positive',
  IN_DELIVERY: 'badge-ink',
  DELIVERED: 'badge-positive',
  CANCELLED: 'badge-negative',
}

/** The status as a coloured, translated pill. Colour is never the only cue: the text says the status. */
function StatusBadge({ status }: { status: OrderStatus }) {
  const { t } = useTranslation()
  return (
    <span className={`badge ${COLORS[status]}`}>
      {t(`orders.status.${status}`)}
    </span>
  )
}

export default StatusBadge
