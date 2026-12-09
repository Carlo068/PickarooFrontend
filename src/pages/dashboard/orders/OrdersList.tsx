import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { RELATIVE_TICK_MS, useNow } from '../../../dashboard/orders/usePolling'
import type { OrderRow } from '../../../dashboard/orders/useOrderList'
import { formatDateTime, formatMoney, formatRelativeTime } from '../../../format'
import PaymentLabel from './PaymentLabel'
import Separator from './Separator'
import StatusBadge from './StatusBadge'

interface OrdersListProps {
  rows: readonly OrderRow[]
  /** Show the store column ("All stores" view). */
  showStore: boolean
  /** Table (wide screens) or cards (phones). */
  asTable: boolean
  selectedId: string | undefined
  /** Query string (`?status=...`) kept when opening an order. */
  search: string
}

const detailPath = (id: string, search: string) => ({ pathname: `/app/sucursal/pedidos/${id}`, search })

/** The orders as a table on wide screens and as cards on phones; the order number links to the detail. */
function OrdersList({ rows, showStore, asTable, selectedId, search }: OrdersListProps) {
  const { t, i18n } = useTranslation()
  const now = useNow(RELATIVE_TICK_MS)
  const language = i18n.language

  const placed = (row: OrderRow) => (
    <time dateTime={row.createdAt} title={formatDateTime(row.createdAt, language)}>
      {formatRelativeTime(row.createdAt, now, language)}
    </time>
  )

  if (!asTable) {
    return (
      <ul className="flex flex-col gap-3" aria-label={t('orders.table')}>
        {rows.map((row) => (
          <li key={row.id}>
            <Link
              className={`flex flex-col gap-1 rounded-2xl border bg-(--pickaroo-panel) p-4 shadow-sm hover:border-(--pickaroo-orange) ${
                row.id === selectedId ? 'border-(--pickaroo-orange)' : 'border-(--pickaroo-border)'
              }`}
              to={detailPath(row.id, search)}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="font-medium">{row.number}</span>
                <StatusBadge status={row.status} />
              </span>
              <span className="text-sm">{row.user.name}</span>
              <span className="text-sm text-(--pickaroo-muted)">
                {t(`orders.mode.${row.mode}`)}<Separator />{t('orders.itemCount', { count: row.items.length })}<Separator /><PaymentLabel method={row.paymentMethod} status={row.paymentStatus} />
                {showStore && (
                  <>
                    <Separator />
                    {row.store.name}
                  </>
                )}
              </span>
              <span className="flex items-center justify-between gap-2 text-sm text-(--pickaroo-muted)">
                {placed(row)}
                <span className="font-medium text-(--pickaroo-onyx)">{formatMoney(row.total, language)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel)">
      <table className="w-full min-w-160 text-left text-sm" aria-label={t('orders.table')}>
        <thead className="border-b border-(--pickaroo-border) text-xs text-(--pickaroo-muted)">
          <tr>
            <th className="px-3 py-2 font-medium" scope="col">{t('orders.columns.number')}</th>
            <th className="px-3 py-2 font-medium" scope="col">{t('orders.columns.placed')}</th>
            <th className="px-3 py-2 font-medium" scope="col">{t('orders.columns.customer')}</th>
            {showStore && <th className="px-3 py-2 font-medium" scope="col">{t('orders.columns.store')}</th>}
            <th className="px-3 py-2 font-medium" scope="col">{t('orders.columns.mode')}</th>
            <th className="px-3 py-2 font-medium" scope="col">{t('orders.columns.status')}</th>
            <th className="px-3 py-2 font-medium" scope="col">{t('orders.columns.payment')}</th>
            <th className="px-3 py-2 text-right font-medium" scope="col">{t('orders.columns.items')}</th>
            <th className="px-3 py-2 text-right font-medium" scope="col">{t('orders.columns.total')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              className={`border-b border-(--pickaroo-border) last:border-0 ${row.id === selectedId ? 'bg-(--pickaroo-surface)' : ''}`}
            >
              <td className="px-3 py-2 font-medium whitespace-nowrap">
                <Link
                  className="hover:text-(--pickaroo-coral)"
                  to={detailPath(row.id, search)}
                  aria-current={row.id === selectedId ? 'true' : undefined}
                >
                  {row.number}
                </Link>
              </td>
              <td className="px-3 py-2 whitespace-nowrap">{placed(row)}</td>
              <td className="px-3 py-2">{row.user.name}</td>
              {showStore && <td className="px-3 py-2">{row.store.name}</td>}
              <td className="px-3 py-2 whitespace-nowrap">{t(`orders.mode.${row.mode}`)}</td>
              <td className="px-3 py-2"><StatusBadge status={row.status} /></td>
              <td className="px-3 py-2 whitespace-nowrap"><PaymentLabel method={row.paymentMethod} status={row.paymentStatus} /></td>
              <td className="px-3 py-2 text-right whitespace-nowrap">{t('orders.itemCount', { count: row.items.length })}</td>
              <td className="px-3 py-2 text-right font-medium whitespace-nowrap">{formatMoney(row.total, language)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default OrdersList
