import { useApolloClient, useMutation, useQuery } from '@apollo/client/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useAuth } from '../../../auth/useAuth'
import { StoreIcon } from '../../../components/StoreIcon'
import { availableActions } from '../../../dashboard/orders/transitions'
import type { OrderAction } from '../../../dashboard/orders/transitions'
import { RELATIVE_TICK_MS, useNow, usePolling } from '../../../dashboard/orders/usePolling'
import { formatDateTime, formatMoney, formatRelativeTime } from '../../../format'
import type { OrderStatus } from '../../../gql/graphql'
import { errorCodes, errorMessage } from '../../../graphql/errors'
import { CancelOrderMutation, OrderQuery, UpdateOrderStatusMutation } from '../../../graphql/operations'
import PaymentLabel from './PaymentLabel'
import Separator from './Separator'
import StatusBadge from './StatusBadge'

/** How often an open order is refreshed while the tab is visible. */
export const DETAIL_POLL_MS = 10_000

interface OrderDetailProps {
  id: string
  /** Query string of the list, kept in the link back to it. */
  search: string
  /** Full page (phones) instead of a side panel. */
  asPage: boolean
  /** Called after a status change, so the list reloads. */
  onChanged: () => void
}

// Where the status timeline will go once the API exposes it (PIC-78 adds `Order.statusHistory`).
function OrderStatusHistory() {
  return null
}

/** One order in full: items, totals, customer, address and notes, plus the buttons for its next allowed statuses. */
function OrderDetail({ id, search, asPage, onChanged }: OrderDetailProps) {
  const { t, i18n } = useTranslation()
  const { access } = useAuth()
  const language = i18n.language
  const now = useNow(RELATIVE_TICK_MS)
  const client = useApolloClient()
  const { data, error, loading, refetch } = useQuery(OrderQuery, { variables: { id }, fetchPolicy: 'cache-and-network' })
  const [updateStatus] = useMutation(UpdateOrderStatusMutation)
  const [cancelOrder] = useMutation(CancelOrderMutation)
  const [pending, setPending] = useState(false)
  // What the last successful change returned: the actions follow it at once, until the order is read again.
  const [applied, setApplied] = useState<{ from: OrderStatus; to: OrderStatus } | null>(null)
  const [confirmingCancel, setConfirmingCancel] = useState(false)
  // The failed action's error, kept as the error (not its text) so the message follows a language switch.
  const [actionError, setActionError] = useState<{ error: unknown } | null>(null)
  const order = data?.order ?? null

  // Bumped when a status change starts or ends and when this unmounts: a read that began before is out of date.
  const epoch = useRef(0)
  useEffect(
    () => () => {
      epoch.current += 1
    },
    [],
  )
  const reloadDetail = useCallback(async () => {
    const started = epoch.current
    try {
      const result = await client.query({ query: OrderQuery, variables: { id }, fetchPolicy: 'no-cache' })
      if (started === epoch.current && result.data) {
        client.writeQuery({ query: OrderQuery, variables: { id }, data: result.data })
        setApplied(null)
      }
    } catch {
      // The next poll tries again.
    }
  }, [client, id])
  usePolling(reloadDetail, DETAIL_POLL_MS, !!order && !pending)

  // The order changed on the server (another person, or the other screen): the list may show it somewhere deeper than a poll reaches.
  const status = order?.status
  const seenStatus = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (status === undefined) return
    if (seenStatus.current !== undefined && seenStatus.current !== status) onChanged()
    seenStatus.current = status
  }, [status, onChanged])

  const cancelButton = useRef<HTMLButtonElement>(null)
  const keepButton = useRef<HTMLButtonElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const returnFocus = useRef(false)
  useEffect(() => {
    if (confirmingCancel) {
      keepButton.current?.focus()
    } else if (returnFocus.current) {
      returnFocus.current = false
      cancelButton.current?.focus()
    }
  }, [confirmingCancel])
  const dismissCancel = () => {
    returnFocus.current = true
    setConfirmingCancel(false)
  }

  const back = (
    <Link
      className="text-sm text-(--pickaroo-muted) hover:text-(--pickaroo-orange)"
      to={{ pathname: '/app/sucursal/pedidos', search }}
      aria-label={asPage ? undefined : t('orders.detail.close')}
    >
      {asPage ? t('orders.detail.back') : <StoreIcon name="x" size={18} />}
    </Link>
  )

  if (!order) {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex">{back}</div>
        {error ? (
          <div role="alert" className="flex flex-col items-start gap-2">
            <p className="text-red-700">{errorMessage(error)}</p>
            <button className="btn-secondary" type="button" onClick={() => void refetch().catch(() => undefined)}>{t('orders.retry')}</button>
          </div>
        ) : loading ? (
          <p className="text-(--pickaroo-muted)">{t('orders.detail.loading')}</p>
        ) : (
          <p role="alert" className="text-red-700">{t('errors.NOT_FOUND')}</p>
        )}
      </div>
    )
  }

  const permissions = access?.permissions ?? []
  const serverStatus = order.status
  const shown = applied && applied.from === order.status ? { ...order, status: applied.to } : order
  const actions = availableActions(shown, permissions)
  const awaitsDelivery = shown.status === 'READY' && shown.mode === 'DELIVERY'
  const money = (amount: number) => formatMoney(amount, language)

  async function run(action: OrderAction) {
    epoch.current += 1
    setPending(true)
    setActionError(null)
    try {
      // The confirmation stays up while the request runs, so no stale buttons show in its place.
      const changed =
        action.kind === 'cancel'
          ? (await cancelOrder({ variables: { id } })).data?.cancelOrder.status
          : (await updateStatus({ variables: { id, status: action.to } })).data?.updateOrderStatus.status
      const next = changed ?? (action.kind === 'cancel' ? 'CANCELLED' : action.to)
      // Our own change: the list reloads below, so the status watcher must not reload it a second time.
      seenStatus.current = next
      setApplied({ from: serverStatus, to: next })
      setConfirmingCancel(false)
      onChanged()
    } catch (failure) {
      setConfirmingCancel(false)
      setActionError({ error: failure })
      // The order moved under us (another person, or the other screen): show it as it is now.
      if (errorCodes(failure).some((code) => code === 'INVALID_STATUS_TRANSITION' || code === 'ORDER_ALREADY_IN_STATUS')) {
        await reloadDetail()
        onChanged()
      }
    } finally {
      epoch.current += 1
      setPending(false)
      if (action.kind === 'cancel') heading.current?.focus()
    }
  }

  const onAction = (action: OrderAction) => (action.kind === 'cancel' ? setConfirmingCancel(true) : void run(action))

  return (
    <article className="flex flex-col gap-4" aria-labelledby="order-detail-title">
      <div className="flex items-center justify-between gap-2">
        {back}
        <StatusBadge status={shown.status} />
      </div>

      <div>
        <h2 id="order-detail-title" ref={heading} tabIndex={-1} className="text-xl font-semibold outline-none">{t('orders.detail.title', { number: order.number })}</h2>
        <p className="text-sm text-(--pickaroo-muted)">
          <time dateTime={order.createdAt} title={formatDateTime(order.createdAt, language)}>
            {formatRelativeTime(order.createdAt, now, language)}
          </time>
          <Separator />
          {formatDateTime(order.createdAt, language)}
        </p>
      </div>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-(--pickaroo-muted)">{t('orders.detail.store')}</dt>
        <dd>{order.store.name}</dd>
        <dt className="text-(--pickaroo-muted)">{t('orders.columns.mode')}</dt>
        <dd>{t(`orders.mode.${order.mode}`)}</dd>
        <dt className="text-(--pickaroo-muted)">{t('orders.detail.payment')}</dt>
        <dd><PaymentLabel method={order.paymentMethod} status={order.paymentStatus} /></dd>
        <dt className="text-(--pickaroo-muted)">{t('orders.detail.customer')}</dt>
        <dd>{order.user.name}<br /><span className="text-(--pickaroo-muted)">{order.user.email}</span></dd>
        {order.deliveryAddress && (
          <>
            <dt className="text-(--pickaroo-muted)">{t('orders.detail.address')}</dt>
            <dd>
              {order.deliveryAddress.street}<br />
              {[order.deliveryAddress.city, order.deliveryAddress.state, order.deliveryAddress.zipCode].filter(Boolean).join(', ')}
            </dd>
          </>
        )}
        {order.notes && (
          <>
            <dt className="text-(--pickaroo-muted)">{t('orders.detail.notes')}</dt>
            <dd className="whitespace-pre-line">{order.notes}</dd>
          </>
        )}
      </dl>

      <section aria-labelledby="order-items-title">
        <h3 id="order-items-title" className="mb-2 text-sm font-semibold text-(--pickaroo-muted)">{t('orders.detail.items')}</h3>
        <ul className="flex flex-col divide-y divide-(--pickaroo-border) rounded-xl border border-(--pickaroo-border)">
          {order.items.map((item, index) => (
            <li key={index} className="flex flex-col gap-1 px-3 py-2 text-sm">
              <div className="flex justify-between gap-2">
                <span className="font-medium">{item.name}</span>
                <span className="font-medium whitespace-nowrap">{money(item.lineTotal)}</span>
              </div>
              <div className="text-(--pickaroo-muted)">
                {item.quantity}
                {item.unit ? ` ${t(`orders.unit.${item.unit}`)}` : ''} × {money(item.unitPrice)}
                {item.discountPercent > 0 && (
                  <>
                    <Separator />
                    {t('orders.detail.lineDiscount', { percent: item.discountPercent, amount: money(item.lineDiscount) })}
                  </>
                )}
              </div>
              {item.contents.length > 0 && (
                <ul className="mt-1 ml-4 list-disc text-(--pickaroo-muted)" aria-label={t('orders.detail.contents')}>
                  {item.contents.map((content) => (
                    <li key={content.product.id}>{content.quantity} × {content.product.name}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </section>

      <dl className="ml-auto grid w-full max-w-xs grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
        <dt className="text-(--pickaroo-muted)">{t('orders.detail.subtotal')}</dt>
        <dd className="text-right">{money(order.subtotal)}</dd>
        <dt className="text-(--pickaroo-muted)">{t('orders.detail.discount')}</dt>
        <dd className="text-right">{order.discountTotal > 0 ? t('orders.detail.negative', { amount: money(order.discountTotal) }) : money(0)}</dd>
        <dt className="text-(--pickaroo-muted)">{t('orders.detail.deliveryFee')}</dt>
        <dd className="text-right">{money(order.deliveryFee)}</dd>
        <dt className="border-t border-(--pickaroo-border) pt-1 font-medium">{t('orders.detail.total')}</dt>
        <dd className="border-t border-(--pickaroo-border) pt-1 text-right font-medium">{money(order.total)}</dd>
      </dl>

      <OrderStatusHistory />

      {actionError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{errorMessage(actionError.error)}</p>}

      {confirmingCancel ? (
        <div
          role="alertdialog"
          aria-labelledby="cancel-title"
          aria-describedby="cancel-text"
          className="flex flex-col gap-2 rounded-xl border border-red-300 bg-red-50 p-3"
          onKeyDown={(event) => {
            if (event.key === 'Escape' && !pending) {
              event.stopPropagation()
              dismissCancel()
            }
          }}
        >
          <p id="cancel-title" className="font-medium text-red-900">{t('orders.cancel.title', { number: order.number })}</p>
          <p id="cancel-text" className="text-sm text-red-900">{t('orders.cancel.text')}</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn-danger" type="button" disabled={pending} onClick={() => void run({ kind: 'cancel' })}>{t('orders.cancel.confirm')}</button>
            <button className="btn-secondary" type="button" disabled={pending} ref={keepButton} onClick={dismissCancel}>{t('orders.cancel.keep')}</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {actions.map((action) => (
            <button
              key={action.kind === 'cancel' ? 'cancel' : action.to}
              ref={action.kind === 'cancel' ? cancelButton : undefined}
              className={action.kind === 'cancel' ? 'btn-secondary' : 'btn-primary'}
              type="button"
              disabled={pending}
              onClick={() => onAction(action)}
            >
              {t(action.kind === 'cancel' ? 'orders.actions.cancel' : `orders.actions.${action.to}`)}
            </button>
          ))}
        </div>
      )}
      {awaitsDelivery && !confirmingCancel && <p className="text-sm text-(--pickaroo-muted)">{t('orders.detail.awaitingDelivery')}</p>}
    </article>
  )
}

export default OrderDetail
