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
    <time dateTime={row.createdAt}>
      {formatRelativeTime(row.createdAt, now, language)}
      <span className="block text-xs text-body">{formatDateTime(row.createdAt, language)}</span>
    </time>
  )

  if (!asTable) {
    return (
      <ul className="flex flex-col gap-3" aria-label={t('orders.table')}>
        {rows.map((row) => (
          <li key={row.id}>
            <Link
              className={`flex flex-col gap-1 rounded-2xl border bg-canvas p-4 hover:bg-canvas-soft ${
                row.id === selectedId ? 'border-brand' : 'border-control'
              }`}
              to={detailPath(row.id, search)}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="font-medium">{row.number}</span>
                <StatusBadge status={row.status} />
              </span>
              <span className="text-sm">{row.user.name}</span>
              <span className="text-sm text-body">
                {t(`orders.mode.${row.mode}`)}<Separator />{t('orders.itemCount', { count: row.items.length })}<Separator /><PaymentLabel method={row.paymentMethod} status={row.paymentStatus} />
                {showStore && (
                  <>
                    <Separator />
                    {row.store.name}
                  </>
                )}
              </span>
              <span className="flex items-center justify-between gap-2 text-sm text-body">
                {placed(row)}
                <span className="font-medium text-text tabular-nums">{formatMoney(row.total, language)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <div className="table-frame">
      <table className="data-table min-w-160" aria-label={t('orders.table')}>
        <thead>
          <tr>
            <th scope="col">{t('orders.columns.number')}</th>
            <th scope="col">{t('orders.columns.placed')}</th>
            <th scope="col">{t('orders.columns.customer')}</th>
            {showStore && <th scope="col">{t('orders.columns.store')}</th>}
            <th scope="col">{t('orders.columns.mode')}</th>
            <th scope="col">{t('orders.columns.status')}</th>
            <th scope="col">{t('orders.columns.payment')}</th>
            <th className="num" scope="col">{t('orders.columns.items')}</th>
            <th className="num" scope="col">{t('orders.columns.total')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              className={row.id === selectedId ? 'is-selected' : undefined}
            >
              <td className="whitespace-nowrap">
                <Link
                  className="btn-text"
                  to={detailPath(row.id, search)}
                  aria-current={row.id === selectedId ? 'true' : undefined}
                >
                  {row.number}
                </Link>
              </td>
              <td className="whitespace-nowrap">{placed(row)}</td>
              <td>{row.user.name}</td>
              {showStore && <td>{row.store.name}</td>}
              <td className="whitespace-nowrap">{t(`orders.mode.${row.mode}`)}</td>
              <td><StatusBadge status={row.status} /></td>
              <td className="whitespace-nowrap"><PaymentLabel method={row.paymentMethod} status={row.paymentStatus} /></td>
              <td className="num">{t('orders.itemCount', { count: row.items.length })}</td>
              <td className="num font-medium">{formatMoney(row.total, language)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default OrdersList
