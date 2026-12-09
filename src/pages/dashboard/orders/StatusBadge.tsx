import { useTranslation } from 'react-i18next'
import type { OrderStatus } from '../../../gql/graphql'

const COLORS: Record<OrderStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-900',
  CONFIRMED: 'bg-neutral-100 text-neutral-900',
  PREPARING: 'bg-orange-100 text-orange-900',
  READY: 'bg-emerald-100 text-emerald-900',
  IN_DELIVERY: 'bg-neutral-100 text-neutral-900',
  DELIVERED: 'bg-emerald-200 text-emerald-950',
  CANCELLED: 'bg-red-100 text-red-900',
}

/** The status as a coloured, translated pill. Colour is never the only cue: the text says the status. */
function StatusBadge({ status }: { status: OrderStatus }) {
  const { t } = useTranslation()
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap ${COLORS[status]}`}>
      {t(`orders.status.${status}`)}
    </span>
  )
}

export default StatusBadge
